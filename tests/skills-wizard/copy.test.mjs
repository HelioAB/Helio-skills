import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { source } from '../../cli/catalog.mjs'
import { fixture, commit, git, read } from './fixture.mjs'

test('独立副本、来源、二次确认与双向切换', async t => {
  const { repo, project, skill, a, b, run } = fixture(t)
  const name = 'skill-craft'
  const dir = join(a,name)
  const src = skill(name)
  mkdirSync(join(src,'nested'))
  writeFileSync(join(src,'nested','.hidden'),'original')
  git(repo,'init','-q')
  const sha = commit(repo)
  const args = ['--category','meta-skill','--yes']
  run(...args)
  run(...args,'--mode','copy')
  const marker = '.helio-origin.json'
  const m = JSON.parse(read(join(dir,marker)))
  assert.deepEqual(m,{ managedBy:'helio-skills', sourceRepo:repo, skill:name, sourceCommit:sha, copiedAt:m.copiedAt })
  assert.ok(Number.isFinite(Date.parse(m.copiedAt)))
  assert.ok(!existsSync(join(src,marker)))
  const file = join(dir,'nested','.hidden')
  assert.equal(read(file),'original')
  writeFileSync(file,'local')
  assert.equal(read(join(src,'nested','.hidden')),'original')
  assert.throws(() => run('uninstall',...args), /保留副本/)
  assert.equal(read(file),'local')
  const { prepare, execute } = await import(pathToFileURL(join(repo,'cli/sync.mjs')))
  const apply = (host,mode) => execute(prepare({root:project,hosts:[host]}, [{host,name,mode}]))
  await apply(a,'link')
  assert.equal(realpathSync(dir),src)
  await apply(b,'remove')
  assert.ok(!existsSync(join(b,name)))
  assert.equal(read(join(src,'nested','.hidden')),'original')
  mkdirSync(join(b,name))
  writeFileSync(join(b,name,marker),'{}')
  assert.throws(() => run(...args,'--mode','copy'), /保留非托管项/)
  assert.equal(read(join(b,name,marker)),'{}')
})

test('copy 计划末项在预览后被同类替换、切分支、移走来源、撤销清单或替换入口时首项不落盘，且 refresh 仅允许原来源可更新副本', async t => {
  const cases = ['same-kind-replace', 'switch-branch', 'remove-source', 'revoke-catalog', 'replace-entry']
  for (const kind of cases) {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'wizard-copy-guard-')))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const mainRepo = join(dir, 'main-repo')
    const devWt = join(dir, 'dev-wt')
    const project = join(dir, 'project')
    for (const p of [mainRepo, project]) mkdirSync(p)
    for (const name of ['cli', 'catalog.json', 'node_modules']) {
      cpSync(join(source, name), join(mainRepo, name), { recursive: true })
    }
    const cat = JSON.parse(read(join(mainRepo, 'catalog.json')))
    for (const name of Object.keys(cat.skills)) {
      mkdirSync(join(mainRepo, 'skills', name), { recursive: true })
      writeFileSync(join(mainRepo, 'skills', name, 'SKILL.md'), 'main:' + name)
    }
    git(mainRepo, 'init', '-q', '-b', 'main')
    git(mainRepo, 'add', 'cli', 'catalog.json', 'skills')
    git(mainRepo, 'commit', '-qm', 'init')
    git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/copy-guard', devWt, 'main')
    cpSync(join(source, 'node_modules'), join(devWt, 'node_modules'), { recursive: true })

    const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
    const { requireMainWorktree, worktrees } = await load('git')
    const { loadCatalog } = await load('catalog')
    const { target } = await load('state')
    const { prepare, execute } = await load('sync')

    const sources = worktrees()
    const mainSource = requireMainWorktree(sources)
    const devSource = sources.find(w => w.branch === 'feat/copy-guard')
    const mainCat = loadCatalog(mainSource.path)
    const devCat = loadCatalog(devSource.path)
    const env = target({ target: project, host: ['.agents/skills'] })
    const [a] = env.hosts

    if (kind === 'same-kind-replace') {
      execute(prepare(env, [
        { host: a, name: 'to-spec', installed: true, mode: 'copy', source: mainSource, catalog: mainCat }
      ]), () => {})
    }

    const plan = prepare(env, [
      { host: a, name: 'research', installed: true, mode: 'copy', source: mainSource, catalog: mainCat },
      { host: a, name: 'to-spec', installed: true, mode: 'copy', source: devSource, catalog: devCat }
    ])
    if (kind === 'same-kind-replace') {
      assert.equal(plan.copies, 1)
      const existingDir = join(a, 'to-spec')
      const originJson = read(join(existingDir, '.helio-origin.json'))
      rmSync(existingDir, { recursive: true })
      mkdirSync(existingDir)
      writeFileSync(join(existingDir, 'SKILL.md'), 'replaced-copy')
      writeFileSync(join(existingDir, '.helio-origin.json'), originJson)
    } else if (kind === 'switch-branch') {
      git(devWt, 'checkout', '-q', '-b', 'feat/other-copy')
    } else if (kind === 'remove-source') {
      git(mainRepo, 'worktree', 'remove', '--force', devWt)
    } else if (kind === 'revoke-catalog') {
      rmSync(join(devWt, 'catalog.json'))
    } else if (kind === 'replace-entry') {
      const md = join(devWt, 'skills/to-spec/SKILL.md')
      rmSync(md)
      writeFileSync(md, 'replaced-entry')
    }

    assert.throws(() => execute(plan, () => {}), /重新预览|重新选择/, kind)
    assert.equal(existsSync(join(a, 'research')), false, kind)
  }

  // Explicit refresh: rejected when up-to-date or different source; succeeds when outdated on same source
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'wizard-copy-refresh-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const mainRepo = join(dir, 'main-repo')
  const devWt = join(dir, 'dev-wt')
  const project = join(dir, 'project')
  for (const p of [mainRepo, project]) mkdirSync(p)
  for (const name of ['cli', 'catalog.json', 'node_modules']) {
    cpSync(join(source, name), join(mainRepo, name), { recursive: true })
  }
  const cat = JSON.parse(read(join(mainRepo, 'catalog.json')))
  for (const name of Object.keys(cat.skills)) {
    mkdirSync(join(mainRepo, 'skills', name), { recursive: true })
    writeFileSync(join(mainRepo, 'skills', name, 'SKILL.md'), 'v1:' + name)
  }
  git(mainRepo, 'init', '-q', '-b', 'main')
  git(mainRepo, 'add', 'cli', 'catalog.json', 'skills')
  git(mainRepo, 'commit', '-qm', 'v1')
  git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/ref', devWt, 'main')
  cpSync(join(source, 'node_modules'), join(devWt, 'node_modules'), { recursive: true })

  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { requireMainWorktree, worktrees } = await load('git')
  const { loadCatalog } = await load('catalog')
  const { target } = await load('state')
  const { prepare, execute } = await load('sync')
  const sources = worktrees()
  const mainSource = requireMainWorktree(sources)
  const devSource = sources.find(w => w.branch === 'feat/ref')
  const mainCat = loadCatalog(mainSource.path)
  const devCat = loadCatalog(devSource.path)
  const env = target({ target: project, host: ['.agents/skills'] })
  const [a] = env.hosts

  execute(prepare(env, [
    { host: a, name: 'to-spec', installed: true, mode: 'copy', source: devSource, catalog: devCat }
  ]), () => {})
  // Up-to-date copy cannot be refreshed
  assert.throws(() => prepare(env, [
    { host: a, name: 'to-spec', installed: true, mode: 'copy', source: devSource, refresh: true, catalog: devCat }
  ]), /副本已变化/)
  // Commit change in devWt -> now outdated
  writeFileSync(join(devWt, 'skills/to-spec/SKILL.md'), 'v2:to-spec')
  git(devWt, 'add', 'skills/to-spec')
  git(devWt, 'commit', '-qm', 'v2')
  // Wrong source cannot refresh
  assert.throws(() => prepare(env, [
    { host: a, name: 'to-spec', installed: true, mode: 'copy', source: mainSource, refresh: true, catalog: mainCat }
  ]), /副本已变化/)
  // Same source outdated copy refreshes cleanly and counts as 1 copy loss
  const refPlan = prepare(env, [
    { host: a, name: 'to-spec', installed: true, mode: 'copy', source: devSource, refresh: true, catalog: devCat }
  ])
  assert.equal(refPlan.changes.length, 1)
  assert.equal(refPlan.changes[0].op, 'update')
  assert.equal(refPlan.copies, 1)
  execute(refPlan, () => {})
  assert.equal(read(join(a, 'to-spec/SKILL.md')), 'v2:to-spec')
  assert.ok(lstatSync(join(a, 'to-spec')).isDirectory())
})
