import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { source } from '../../cli/catalog.mjs'
import { fixture, git, commit, read, link } from './fixture.mjs'

async function setup(t) {
  const { project, repo, a, b, run } = fixture(t)
  git(repo,'init','-q')
  commit(repo)
  git(project,'init','-q')
  run('--category','meta-skill','--yes')
  const { prepare, execute, batch } = await import(pathToFileURL(join(repo,'cli/sync.mjs')))
  const env = { root:project, hosts:[a,b] }
  const plan = () => prepare(env,batch(env,['skill-craft'],'copy'))
  return { a, b, project, plan, execute }
}

test('确认期间仅改忽略规则不影响执行，目标变动时整批停止', async t => {
  const { a, b, project, plan, execute } = await setup(t)
  const gitignore = join(project,'.gitignore')
  const exclude = join(project,'.git/info/exclude')
  const first = plan()
  fs.writeFileSync(gitignore,'keep\n')
  fs.writeFileSync(exclude,'local-exclude\n')
  const path = join(b,'skill-craft')
  fs.unlinkSync(path)
  fs.writeFileSync(path,'new')
  assert.throws(() => execute(first),/目标已变化/)
  assert.equal(read(path),'new')
  assert.equal(read(gitignore),'keep\n')
  assert.equal(read(exclude),'local-exclude\n')
  assert.ok(fs.lstatSync(join(a,'skill-craft')).isSymbolicLink())

  // Modifying only .gitignore and .git/info/exclude between prepare and execute succeeds
  const envA = { root: project, hosts: [a] }
  const { prepare, batch } = await import(pathToFileURL(join(project, '..', 'repo', 'cli/sync.mjs')))
  const onlyA = prepare(envA, batch(envA, ['skill-craft'], 'copy'))
  fs.writeFileSync(gitignore, 'changed-after-prepare\n')
  fs.writeFileSync(exclude, 'changed-exclude\n')
  execute(onlyA, () => {})
  assert.ok(!fs.lstatSync(join(a, 'skill-craft')).isSymbolicLink())
  assert.equal(read(gitignore), 'changed-after-prepare\n')
  assert.equal(read(exclude), 'changed-exclude\n')
})

test('替换时重命名失败恢复原链接和源文件', async t => {
  const { a, plan, execute } = await setup(t)
  const dest = join(a,'skill-craft')
  const before = fs.realpathSync(dest)
  const rename = fs.renameSync
  try {
    fs.renameSync = (from,to) => {
      if (to === dest && from.endsWith('new')) throw Error('模拟写入失败')
      rename(from,to)
    }
    syncBuiltinESMExports()
    assert.throws(() => execute(plan()),/模拟写入失败/)
  } finally {
    fs.renameSync = rename
    syncBuiltinESMExports()
  }
  assert.deepEqual(fs.readdirSync(a),['skill-craft'])
  assert.equal(fs.realpathSync(dest),before)
  assert.equal(read(join(before,'SKILL.md')),'skill-craft')
})

test('跨工作树操作拦截直接或间接落入受保护源目录的宿主，正常宿主可用', async t => {
  const dir = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'wizard-protect-')))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const mainRepo = join(dir, 'main-repo')
  const devWt = join(dir, 'dev-wt')
  fs.mkdirSync(mainRepo)
  for (const name of ['cli', 'catalog.json', 'node_modules']) {
    fs.cpSync(join(source, name), join(mainRepo, name), { recursive: true })
  }
  for (const name of Object.keys(JSON.parse(read(join(mainRepo, 'catalog.json'))).skills)) {
    fs.mkdirSync(join(mainRepo, 'skills', name), { recursive: true })
    fs.writeFileSync(join(mainRepo, 'skills', name, 'SKILL.md'), 'main:' + name)
  }
  git(mainRepo, 'init', '-q', '-b', 'main')
  git(mainRepo, 'add', 'cli', 'catalog.json', 'skills')
  git(mainRepo, 'commit', '-qm', 'init')
  git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/demo', devWt, 'main')
  fs.cpSync(join(source, 'node_modules'), join(devWt, 'node_modules'), { recursive: true })

  const load = (wt, file) => import(pathToFileURL(join(wt, 'cli', file + '.mjs')))
  const { worktrees } = await load(mainRepo, 'git')
  const { target } = await load(mainRepo, 'state')
  const { prepare, execute, batch } = await load(mainRepo, 'sync')
  const sources = worktrees()
  const mainSource = sources.find(w => w.branch === 'main')
  const devSource = sources.find(w => w.branch === 'feat/demo')

  // 1. Target = mainRepo, custom host = skills/to-tickets, source = devWt -> blocked for link, copy, remove
  const badMainEnv = target({ target: mainRepo, host: ['skills/to-tickets'] })
  for (const mode of ['link', 'copy', 'remove']) {
    assert.throws(
      () => prepare(badMainEnv, batch(badMainEnv, ['to-spec'], mode, mode === 'remove' ? undefined : devSource)),
      /宿主与源或其他宿主重叠/
    )
  }
  assert.ok(!fs.existsSync(join(mainRepo, 'skills/to-tickets/to-spec')))

  // 2. Mixed valid + invalid host stops whole batch before any write
  const mixedEnv = target({ target: mainRepo, host: ['.agents/skills', 'skills/to-tickets'] })
  assert.throws(
    () => prepare(mixedEnv, batch(mixedEnv, ['to-spec'], 'link', devSource)),
    /宿主与源或其他宿主重叠/
  )
  assert.ok(!fs.existsSync(join(mainRepo, '.agents/skills')))

  // 3. Swap main and devWt: target = devWt, host = skills/to-tickets, source = mainSource -> blocked
  const badDevEnv = target({ target: devWt, host: ['skills/to-tickets'] })
  assert.throws(
    () => prepare(badDevEnv, batch(badDevEnv, ['to-spec'], 'link', mainSource)),
    /宿主与源或其他宿主重叠/
  )

  // 4. Symlinked directory entering skills/ -> blocked
  link(join(mainRepo, 'skills'), join(mainRepo, 'alias-skills'))
  const aliasEnv = target({ target: mainRepo, host: ['alias-skills/to-tickets'] })
  assert.throws(
    () => prepare(aliasEnv, batch(aliasEnv, ['to-spec'], 'link', devSource)),
    /宿主与源或其他宿主重叠/
  )

  // 5. Normal .agents/skills inside mainRepo still works
  const okEnv = target({ target: mainRepo, host: ['.agents/skills'] })
  const okPlan = prepare(okEnv, batch(okEnv, ['to-spec'], 'link', devSource))
  execute(okPlan, () => {})
  assert.equal(fs.realpathSync(join(mainRepo, '.agents/skills/to-spec')), join(devWt, 'skills/to-spec'))
})

function setupDualWorktree(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'wizard-t02-')))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const mainRepo = join(dir, 'main-repo')
  const devWt = join(dir, 'dev-wt')
  const project = join(dir, 'project')
  for (const p of [mainRepo, project]) fs.mkdirSync(p)

  for (const name of ['cli', 'catalog.json', 'node_modules']) {
    fs.cpSync(join(source, name), join(mainRepo, name), { recursive: true })
  }
  const cat = JSON.parse(read(join(mainRepo, 'catalog.json')))
  for (const name of Object.keys(cat.skills)) {
    fs.mkdirSync(join(mainRepo, 'skills', name), { recursive: true })
    fs.writeFileSync(join(mainRepo, 'skills', name, 'SKILL.md'), 'main:' + name)
  }
  git(mainRepo, 'init', '-q', '-b', 'main')
  git(mainRepo, 'add', 'cli', 'catalog.json', 'skills')
  git(mainRepo, 'commit', '-qm', 'init-main')

  git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/dev', devWt, 'main')
  fs.cpSync(join(source, 'node_modules'), join(devWt, 'node_modules'), { recursive: true })
  fs.writeFileSync(join(devWt, 'skills', 'to-spec', 'SKILL.md'), 'dev:to-spec-committed')
  fs.writeFileSync(join(devWt, 'skills', 'to-tickets', 'SKILL.md'), 'dev:to-tickets-committed')
  git(devWt, 'add', 'skills')
  git(devWt, 'commit', '-qm', 'dev-changes')
  const devHead = git(devWt, 'rev-parse', 'HEAD')
  // Add uncommitted edit on dev to verify copy captures actual working tree content
  fs.writeFileSync(join(devWt, 'skills', 'to-spec', 'SKILL.md'), 'dev:to-spec-working-tree')

  git(project, 'init', '-q')
  return { dir, mainRepo, devWt, project, devHead }
}

test('从 dev 加载代码按宿主与 skill 执行混合目标计划，不补缺失项并保留本地修改副本', async t => {
  const { mainRepo, devWt, project, devHead } = setupDualWorktree(t)
  // Load code strictly from devWt to prove main is resolved by branch, never defaultSource()
  const loadFromDev = file => import(pathToFileURL(join(devWt, 'cli', file + '.mjs')))
  const { defaultSource, requireMainWorktree, worktrees } = await loadFromDev('git')
  const { loadCatalog } = await loadFromDev('catalog')
  const { inspect, scanBaseline, target } = await loadFromDev('state')
  const { prepare, execute } = await loadFromDev('sync')

  const sources = worktrees()
  const mainSource = requireMainWorktree(sources)
  const devSource = sources.find(w => w.branch === 'feat/dev')
  assert.equal(defaultSource().path, devWt)
  assert.equal(mainSource.path, mainRepo)
  assert.equal(mainSource.branch, 'main')
  assert.equal(devSource.path, devWt)

  const mainCat = loadCatalog(mainSource.path)
  const devCat = loadCatalog(devSource.path)
  const env = target({ target: project })
  const [a, b] = env.hosts

  // Initial state: A has main link X (to-spec) and main copy Z (research) with local edit; B lacks X
  execute(prepare(env, [
    { host: a, name: 'to-spec', installed: true, mode: 'link', source: mainSource, catalog: mainCat },
    { host: a, name: 'research', installed: true, mode: 'copy', source: mainSource, catalog: mainCat }
  ]), () => {})
  const zFile = join(a, 'research', 'SKILL.md')
  fs.writeFileSync(zFile, 'local-edited-research')
  const zInoBefore = fs.lstatSync(join(a, 'research')).ino

  const baseline = scanBaseline(env, sources)
  const baseFor = (host, name) => baseline.get(host).get(name) ?? inspect(host, name, sources)

  // Desired plan:
  // - A/to-spec: main link -> dev copy (single convert-switch)
  // - B/to-spec: OMITTED (must stay missing)
  // - A/to-tickets, B/to-tickets: add main link
  // - A/research: keep main copy (unchanged, must not reinstall)
  const desiredItems = [
    { host: a, name: 'to-spec', installed: true, mode: 'copy', source: devSource, catalog: devCat, baseline: baseFor(a, 'to-spec') },
    { host: a, name: 'to-tickets', installed: true, mode: 'link', source: mainSource, catalog: mainCat, baseline: baseFor(a, 'to-tickets') },
    { host: b, name: 'to-tickets', installed: true, mode: 'link', source: mainSource, catalog: mainCat, baseline: baseFor(b, 'to-tickets') },
    { host: a, name: 'research', installed: true, mode: 'copy', source: mainSource, catalog: mainCat, baseline: baseFor(a, 'research') }
  ]
  const plan = prepare(env, desiredItems)
  assert.equal(plan.changes.length, 3)
  assert.equal(plan.copies, 0)
  const xChange = plan.changes.find(c => c.host === a && c.name === 'to-spec')
  assert.equal(xChange.op, 'convert-switch')
  assert.equal(xChange.fromMode, 'link')
  assert.equal(xChange.toMode, 'copy')
  assert.equal(xChange.fromSource.branch, 'main')
  assert.equal(xChange.toSource.branch, 'feat/dev')
  assert.equal(plan.byHost.length, 2)
  assert.equal(plan.byHost[0].changes.length, 2)
  assert.equal(plan.byHost[1].changes.length, 1)

  execute(plan, () => {})

  // Verify B/to-spec was NOT filled
  assert.equal(fs.existsSync(join(b, 'to-spec')), false)
  // Verify A/Y and B/Y are real links to mainRepo
  assert.equal(fs.realpathSync(join(a, 'to-tickets')), join(mainRepo, 'skills/to-tickets'))
  assert.equal(fs.realpathSync(join(b, 'to-tickets')), join(mainRepo, 'skills/to-tickets'))
  assert.equal(read(join(a, 'to-tickets/SKILL.md')), 'main:to-tickets')
  // Verify A/X is a dev copy with actual working tree content and accurate origin marker
  assert.equal(fs.lstatSync(join(a, 'to-spec')).isDirectory(), true)
  assert.equal(fs.lstatSync(join(a, 'to-spec')).isSymbolicLink(), false)
  assert.equal(read(join(a, 'to-spec/SKILL.md')), 'dev:to-spec-working-tree')
  const marker = JSON.parse(read(join(a, 'to-spec/.helio-origin.json')))
  assert.equal(marker.sourceRepo, devWt)
  assert.equal(marker.sourceCommit, devHead)
  assert.equal(marker.skill, 'to-spec')
  // Verify A/research preserved local edit & inode
  assert.equal(fs.lstatSync(join(a, 'research')).ino, zInoBefore)
  assert.equal(read(zFile), 'local-edited-research')

  // Recompute with fresh baseline -> zero changes
  const afterBase = scanBaseline(env, sources)
  const afterFor = (host, name) => afterBase.get(host).get(name) ?? inspect(host, name, sources)
  const replan = prepare(env, [
    { host: a, name: 'to-spec', installed: true, mode: 'copy', source: devSource, catalog: devCat, baseline: afterFor(a, 'to-spec') },
    { host: a, name: 'to-tickets', installed: true, mode: 'link', source: mainSource, catalog: mainCat, baseline: afterFor(a, 'to-tickets') },
    { host: b, name: 'to-tickets', installed: true, mode: 'link', source: mainSource, catalog: mainCat, baseline: afterFor(b, 'to-tickets') },
    { host: a, name: 'research', installed: true, mode: 'copy', source: mainSource, catalog: mainCat, baseline: afterFor(a, 'research') }
  ])
  assert.equal(replan.changes.length, 0)

  // Post-scan newly appeared managed entry must be rejected by baseline instead of silently replaced
  const bToSpecBaseline = afterFor(b, 'to-spec')
  assert.equal(bToSpecBaseline.kind, 'missing')
  link(join(mainRepo, 'skills/to-spec'), join(b, 'to-spec'))
  assert.throws(() => prepare(env, [
    { host: b, name: 'to-spec', installed: true, mode: 'copy', source: devSource, catalog: devCat, baseline: bToSpecBaseline }
  ]), /目标已变化/)
})

test('宿主别名、越界、重叠与冲突并存保护', async t => {
  const { mainRepo, project } = setupDualWorktree(t)
  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { requireMainWorktree, worktrees } = await load('git')
  const { loadCatalog } = await load('catalog')
  const { target } = await load('state')
  const { prepare, execute } = await load('sync')

  const mainSource = requireMainWorktree(worktrees())
  const mainCat = loadCatalog(mainSource.path)
  const realA = join(project, '.agents/skills')
  fs.mkdirSync(realA, { recursive: true })

  // 1. Host alias pointing to same physical dir -> rejected
  link(realA, join(project, 'alias-a'))
  assert.throws(() => target({ target: project, host: ['.agents/skills', 'alias-a'] }), /同一目录/)

  // 2. Host escaping project logically or via symlink -> rejected
  const outside = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'wizard-out-')))
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }))
  link(outside, join(project, 'escape-host'))
  assert.throws(() => target({ target: project, host: ['../outside'] }), /越出目标项目/)
  assert.throws(() => target({ target: project, host: ['escape-host'] }), /越出目标项目/)

  // 3. Nested host overlap -> rejected before any write
  const overlapEnv = target({ target: project, host: ['.agents/skills', '.agents/skills/nested'] })
  assert.throws(() => prepare(overlapEnv, [
    { host: overlapEnv.hosts[0], name: 'to-spec', installed: true, mode: 'link', source: mainSource, catalog: mainCat }
  ]), /重叠/)

  // 4. All 4 unmanaged conflict types reported with path+reason and skipped while valid item executes
  const env = target({ target: project, host: ['.agents/skills'] })
  const [a] = env.hosts
  fs.mkdirSync(join(a, 'grill-x'))
  link(outside, join(a, 'research'))
  const gone = join(outside, 'gone')
  fs.mkdirSync(gone)
  link(gone, join(a, 'session-log'))
  fs.rmdirSync(gone)
  fs.writeFileSync(join(a, 'to-tickets'), 'regular-file')

  const plan = prepare(env, [
    { host: a, name: 'grill-x', installed: true, mode: 'link', source: mainSource, catalog: mainCat },
    { host: a, name: 'research', installed: true, mode: 'link', source: mainSource, catalog: mainCat },
    { host: a, name: 'session-log', installed: true, mode: 'link', source: mainSource, catalog: mainCat },
    { host: a, name: 'to-tickets', installed: true, mode: 'link', source: mainSource, catalog: mainCat },
    { host: a, name: 'to-spec', installed: true, mode: 'link', source: mainSource, catalog: mainCat }
  ])
  assert.equal(plan.conflicts.length, 4)
  for (const c of plan.conflicts) {
    assert.ok(c.path && typeof c.reason === 'string' && c.reason.length > 0)
  }
  assert.equal(plan.changes.length, 1)
  assert.equal(plan.changes[0].name, 'to-spec')
  execute(plan, () => {})
  assert.equal(fs.realpathSync(join(a, 'to-spec')), join(mainRepo, 'skills/to-spec'))
  assert.equal(read(join(a, 'to-tickets')), 'regular-file')
})

test('第二项改名失败停止后续、保留首项、恢复第二项与源文件，且恢复失败时保留备份', async t => {
  const { mainRepo, devWt, project } = setupDualWorktree(t)
  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { requireMainWorktree, worktrees } = await load('git')
  const { loadCatalog } = await load('catalog')
  const { target } = await load('state')
  const { prepare, execute } = await load('sync')

  const sources = worktrees()
  const mainSource = requireMainWorktree(sources)
  const devSource = sources.find(w => w.branch === 'feat/dev')
  const mainCat = loadCatalog(mainSource.path)
  const devCat = loadCatalog(devSource.path)
  const env = target({ target: project, host: ['.agents/skills'] })
  const [a] = env.hosts

  // Pre-install 2nd item (to-spec) as main link
  execute(prepare(env, [
    { host: a, name: 'to-spec', installed: true, mode: 'link', source: mainSource, catalog: mainCat }
  ]), () => {})
  const secondDest = join(a, 'to-spec')
  const secondTargetBefore = fs.realpathSync(secondDest)

  const plan = prepare(env, [
    { host: a, name: 'research', installed: true, mode: 'link', source: mainSource, catalog: mainCat },
    { host: a, name: 'to-spec', installed: true, mode: 'copy', source: devSource, catalog: devCat },
    { host: a, name: 'to-tickets', installed: true, mode: 'link', source: mainSource, catalog: mainCat }
  ])
  assert.equal(plan.changes.length, 3)

  const origRename = fs.renameSync
  let caught
  try {
    fs.renameSync = (from, to) => {
      if (to === secondDest && from.endsWith('new')) throw Error('模拟第二项改名失败')
      origRename(from, to)
    }
    syncBuiltinESMExports()
    try {
      execute(plan, () => {})
    } catch (err) {
      caught = err
    }
  } finally {
    fs.renameSync = origRename
    syncBuiltinESMExports()
  }

  assert.ok(caught)
  assert.match(caught.message, /模拟第二项改名失败/)
  assert.equal(caught.completed.length, 1)
  assert.equal(caught.completed[0].name, 'research')
  // 1st item persisted
  assert.equal(fs.realpathSync(join(a, 'research')), join(mainRepo, 'skills/research'))
  // 2nd item restored and source untouched
  assert.equal(fs.realpathSync(secondDest), secondTargetBefore)
  assert.equal(read(join(mainRepo, 'skills/to-spec/SKILL.md')), 'main:to-spec')
  // 3rd item untouched
  assert.equal(fs.existsSync(join(a, 'to-tickets')), false)

  // Restore failure keeps backup directory intact
  const plan2 = prepare(env, [
    { host: a, name: 'to-spec', installed: true, mode: 'copy', source: devSource, catalog: devCat }
  ])
  let restoreCaught
  try {
    fs.renameSync = (from, to) => {
      if (to === secondDest && from.endsWith('new')) throw Error('模拟写入失败')
      if (to === secondDest && from.endsWith('old')) throw Error('模拟恢复失败')
      origRename(from, to)
    }
    syncBuiltinESMExports()
    try {
      execute(plan2, () => {})
    } catch (err) {
      restoreCaught = err
    }
  } finally {
    fs.renameSync = origRename
    syncBuiltinESMExports()
  }
  assert.ok(restoreCaught?.backupPath)
  assert.ok(fs.lstatSync(restoreCaught.backupPath).isSymbolicLink())
})

test('预览后末项同类替换、切分支、移走来源、撤销清单或替换入口均在首项写入前整批停止', async t => {
  const cases = ['same-kind-replace', 'switch-branch', 'remove-source', 'revoke-catalog', 'replace-entry']
  for (const kind of cases) {
    const { mainRepo, devWt, project } = setupDualWorktree(t)
    const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
    const { requireMainWorktree, worktrees } = await load('git')
    const { loadCatalog } = await load('catalog')
    const { target } = await load('state')
    const { prepare, execute } = await load('sync')

    const sources = worktrees()
    const mainSource = requireMainWorktree(sources)
    const devSource = sources.find(w => w.branch === 'feat/dev')
    const mainCat = loadCatalog(mainSource.path)
    const devCat = loadCatalog(devSource.path)
    const env = target({ target: project, host: ['.agents/skills'] })
    const [a] = env.hosts

    if (kind === 'same-kind-replace') {
      execute(prepare(env, [
        { host: a, name: 'to-spec', installed: true, mode: 'link', source: devSource, catalog: devCat }
      ]), () => {})
    }

    const plan = prepare(env, [
      { host: a, name: 'research', installed: true, mode: 'link', source: mainSource, catalog: mainCat },
      { host: a, name: 'to-spec', installed: true, mode: 'link', source: devSource, catalog: devCat }
    ])

    if (kind === 'same-kind-replace') {
      fs.unlinkSync(join(a, 'to-spec'))
      link(join(devWt, 'skills/to-spec'), join(a, 'to-spec'))
    } else if (kind === 'switch-branch') {
      git(devWt, 'checkout', '-q', '-b', 'feat/other')
    } else if (kind === 'remove-source') {
      git(mainRepo, 'worktree', 'remove', '--force', devWt)
    } else if (kind === 'revoke-catalog') {
      fs.rmSync(join(devWt, 'catalog.json'))
    } else if (kind === 'replace-entry') {
      const md = join(devWt, 'skills/to-spec/SKILL.md')
      fs.rmSync(md)
      fs.writeFileSync(md, 'replaced-file-new-inode')
    }

    assert.throws(() => execute(plan, () => {}), /重新预览|重新选择/, kind)
    // First item must NEVER be written to disk
    assert.equal(fs.existsSync(join(a, 'research')), false, kind)
  }
})
