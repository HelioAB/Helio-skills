import test from 'node:test'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readlinkSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { source } from '../../cli/catalog.mjs'
import { fixture, commit, git, read, link } from './fixture.mjs'

test('按提交中的 skill 子树刷新，隔离主目录与其他内容', t => {
  const { repo, project, home, a, b, skill, run } = fixture(t)
  git(repo,'init','-q')
  commit(repo)
  const args = ['--category','general','--mode','copy','--yes']
  run(...args)
  const other = join(home,'other')
  run(...args,'--target',other)
  run('--category','meta-skill','--yes')
  const local = join(a,'local')
  mkdirSync(local)
  writeFileSync(join(local,'file'),'kept')
  const broken = join(b,'broken')
  const tmp = join(home,'temp')
  mkdirSync(tmp)
  link(tmp,broken)
  rmSync(tmp,{recursive:true})
  const brokenTarget = readlinkSync(broken)
  const metadata = (host,name = 'research') => read(join(host,name,'.helio-origin.json'))
  const original = metadata(a)
  const latest = metadata(b,'grill-x')
  const unknown = join(b,'session-log','.helio-origin.json')
  const invalid = JSON.stringify({ ...JSON.parse(read(unknown)), sourceCommit:'0'.repeat(40) })
  writeFileSync(unknown,invalid)
  assert.match(run('status'),/session-log copy unknown/)
  assert.match(run('status'),/research copy up-to-date/)
  writeFileSync(join(skill('research'),'SKILL.md'),'new')
  const sha = commit(repo)
  const out = run('status')
  assert.match(out,/research copy outdated/)
  assert.match(out,/grill-x copy up-to-date/)
  run('update','--target',project,'--yes')
  for (const host of [a,b]) {
    assert.equal(read(join(host,'research','SKILL.md')),'new')
    assert.equal(JSON.parse(metadata(host)).sourceCommit,sha)
    assert.notEqual(JSON.parse(metadata(host)).copiedAt,JSON.parse(original).copiedAt)
  }
  assert.equal(metadata(b,'grill-x'),latest)
  assert.equal(read(unknown),invalid)
  assert.equal(read(join(local,'file')),'kept')
  assert.equal(readlinkSync(broken),brokenTarget)
  assert.match(run('status'),/skill-craft link/)
  assert.doesNotMatch(run('status'),/outdated/)
  assert.match(run('status','--target',other),/outdated/)
  const after = metadata(a)
  run('update','--yes')
  assert.equal(metadata(a),after)
  run('update','--target',other,'--yes')
  assert.doesNotMatch(run('status','--target',other),/outdated/)
})

test('跨工作树副本按各自来源判断更新，最新副本不被其他工作树 CLI 覆盖', t => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'wizard-upd-wt-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const mainRepo = join(dir, 'main-repo')
  const devWt = join(dir, 'dev-wt')
  const project = join(dir, 'project')
  const home = join(dir, 'home')
  for (const p of [mainRepo, project, home]) mkdirSync(p)

  for (const name of ['cli', 'catalog.json', 'node_modules']) {
    cpSync(join(source, name), join(mainRepo, name), { recursive: true })
  }
  for (const name of Object.keys(JSON.parse(read(join(mainRepo, 'catalog.json'))).skills)) {
    mkdirSync(join(mainRepo, 'skills', name), { recursive: true })
    writeFileSync(join(mainRepo, 'skills', name, 'SKILL.md'), 'main:' + name)
  }
  git(mainRepo, 'init', '-q', '-b', 'main')
  git(mainRepo, 'add', 'cli', 'catalog.json', 'skills')
  git(mainRepo, 'commit', '-qm', 'main init')
  const mainHead = git(mainRepo, 'rev-parse', 'HEAD')

  git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/demo', devWt, 'main')
  cpSync(join(source, 'node_modules'), join(devWt, 'node_modules'), { recursive: true })
  writeFileSync(join(devWt, 'skills', 'to-spec', 'SKILL.md'), 'dev:to-spec:v1')
  git(devWt, 'add', 'skills')
  git(devWt, 'commit', '-qm', 'dev v1')
  const devHead1 = git(devWt, 'rev-parse', 'HEAD')

  git(project, 'init', '-q')
  const exclude = join(project, '.git/info/exclude')
  const gitignore = join(project, '.gitignore')
  const excludeBefore = read(exclude)
  const a = join(project, '.agents/skills')
  const b = join(project, '.claude/skills')
  mkdirSync(join(a, 'to-spec'), { recursive: true })
  mkdirSync(join(b, 'to-spec'), { recursive: true })

  // Host a: copy from main HEAD with local edit; Host b: copy from feat/demo HEAD with local edit
  writeFileSync(join(a, 'to-spec', 'SKILL.md'), 'local-main-edit')
  const markerMainRaw = JSON.stringify({
    managedBy: 'helio-skills', sourceRepo: mainRepo, skill: 'to-spec',
    sourceCommit: mainHead, copiedAt: '2026-01-01T00:00:00.000Z'
  }, null, 2) + '\n'
  writeFileSync(join(a, 'to-spec', '.helio-origin.json'), markerMainRaw)

  writeFileSync(join(b, 'to-spec', 'SKILL.md'), 'local-dev-edit')
  const markerDevRaw = JSON.stringify({
    managedBy: 'helio-skills', sourceRepo: devWt, skill: 'to-spec',
    sourceCommit: devHead1, copiedAt: '2026-01-01T00:00:00.000Z'
  }, null, 2) + '\n'
  writeFileSync(join(b, 'to-spec', '.helio-origin.json'), markerDevRaw)

  const runFrom = (wt, ...args) => execFileSync(process.execPath, [join(wt, 'cli/index.mjs'), ...args], {
    cwd: project, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, HOME: home, USERPROFILE: home, NO_COLOR: '1' }
  })

  // Both CLIs report up-to-date and update --yes makes no changes
  for (const wt of [mainRepo, devWt]) {
    const st = runFrom(wt, 'status', '--target', project)
    assert.doesNotMatch(st, /outdated/, st)
    assert.ok(st.includes(`to-spec copy up-to-date main (${mainRepo})`), st)
    assert.ok(st.includes(`to-spec copy up-to-date feat/demo (${devWt})`), st)
    const upd = runFrom(wt, 'update', '--target', project, '--yes')
    assert.match(upd, /没有过期副本/, upd)
    assert.equal(read(join(a, 'to-spec', 'SKILL.md')), 'local-main-edit')
    assert.equal(read(join(a, 'to-spec', '.helio-origin.json')), markerMainRaw)
    assert.equal(read(join(b, 'to-spec', 'SKILL.md')), 'local-dev-edit')
    assert.equal(read(join(b, 'to-spec', '.helio-origin.json')), markerDevRaw)
    assert.equal(read(exclude), excludeBefore)
    assert.equal(existsSync(gitignore), false)
  }

  // Commit next version of to-spec ONLY in feat/demo
  writeFileSync(join(devWt, 'skills', 'to-spec', 'SKILL.md'), 'dev:to-spec:v2')
  git(devWt, 'add', 'skills')
  git(devWt, 'commit', '-qm', 'dev v2')
  const devHead2 = git(devWt, 'rev-parse', 'HEAD')

  const stAfterCommit = runFrom(mainRepo, 'status', '--target', project)
  assert.ok(stAfterCommit.includes(`to-spec copy up-to-date main (${mainRepo})`), stAfterCommit)
  assert.ok(stAfterCommit.includes(`to-spec copy outdated feat/demo (${devWt})`), stAfterCommit)

  // Updating from main CLI updates ONLY the devWt copy using devWt's content and HEAD
  runFrom(mainRepo, 'update', '--target', project, '--yes')
  assert.equal(read(join(a, 'to-spec', 'SKILL.md')), 'local-main-edit')
  assert.equal(read(join(a, 'to-spec', '.helio-origin.json')), markerMainRaw)
  assert.equal(read(join(b, 'to-spec', 'SKILL.md')), 'dev:to-spec:v2')
  const updatedDevMarkerRaw = read(join(b, 'to-spec', '.helio-origin.json'))
  const updatedDevMarker = JSON.parse(updatedDevMarkerRaw)
  assert.equal(updatedDevMarker.sourceRepo, devWt)
  assert.equal(updatedDevMarker.sourceCommit, devHead2)

  // Running update again makes no changes
  assert.match(runFrom(mainRepo, 'update', '--target', project, '--yes'), /没有过期副本/)
  assert.equal(read(join(b, 'to-spec', '.helio-origin.json')), updatedDevMarkerRaw)

  // Unreadable historical commit -> unknown and skipped during update
  const unknownRaw = JSON.stringify({ ...updatedDevMarker, sourceCommit: '0'.repeat(40) }, null, 2) + '\n'
  writeFileSync(join(b, 'to-spec', '.helio-origin.json'), unknownRaw)
  writeFileSync(join(b, 'to-spec', 'SKILL.md'), 'keep-unknown')
  assert.ok(runFrom(mainRepo, 'status', '--target', project).includes(`to-spec copy unknown feat/demo (${devWt})`))
  assert.match(runFrom(mainRepo, 'update', '--target', project, '--yes'), /没有过期副本/)
  assert.equal(read(join(b, 'to-spec', 'SKILL.md')), 'keep-unknown')
  assert.equal(read(join(b, 'to-spec', '.helio-origin.json')), unknownRaw)
})

test('main 快捷更新包含开发独有项，复核末项失败时首项不写', async t => {
  const { repo, project, a, b, run } = fixture(t)
  git(repo, 'init', '-qb', 'main')
  git(repo, 'add', 'cli', 'catalog.json')
  commit(repo)
  const dev = join(project, 'dev')
  git(repo, 'worktree', 'add', '-qb', 'dev', dev)
  const extra = join(dev, 'skills/dev-only')
  mkdirSync(extra)
  writeFileSync(join(extra, 'SKILL.md'), 'old')
  const catalog = JSON.parse(read(join(dev, 'catalog.json')))
  catalog.skills['dev-only'] = { categories: ['general'] }
  writeFileSync(join(dev, 'catalog.json'), JSON.stringify(catalog))
  commit(dev)
  execFileSync(process.execPath, [join(dev, 'cli/index.mjs'), '--category', 'general', '--mode', 'copy', '--yes'], { cwd: project })
  const names = ['dev-only', 'research']
  const write = text => {
    for (const name of names) writeFileSync(join(dev, 'skills', name, 'SKILL.md'), text)
  }
  write('committed')
  const sha = commit(dev)
  write('working')
  const { prepare, execute } = await import(pathToFileURL(join(repo, 'cli/sync.mjs')))
  const { updateRequests } = await import(pathToFileURL(join(repo, 'cli/actions.mjs')))
  const env = { root: project, hosts: [a] }
  const plan = prepare(env, updateRequests(env))
  assert.deepEqual(plan.changes.map(e => e.name), names)
  rmSync(join(dev, 'skills/research/SKILL.md'))
  assert.throws(() => execute(plan))
  assert.equal(read(join(a, 'dev-only/SKILL.md')), 'old')
  write('working')
  run('update', '--host', a, '--yes')
  for (const name of names) {
    assert.equal(read(join(a, name, 'SKILL.md')), 'working')
    const marker = JSON.parse(read(join(a, name, '.helio-origin.json')))
    assert.equal(marker.sourceRepo, dev)
    assert.equal(marker.sourceCommit, sha)
    assert.notEqual(read(join(b, name, 'SKILL.md')), 'working')
  }
  assert.doesNotMatch(run('status', '--host', a), /outdated/)
})

test('详情刷新可撤销，换源、转换和卸载仅保留最终目标', async t => {
  const { repo, project, a, skill, run } = fixture(t)
  git(repo, 'init', '-qb', 'main')
  commit(repo)
  const dev = join(project, 'dev')
  git(repo, 'worktree', 'add', '-qb', 'dev', dev)
  run('--category', 'general', '--mode', 'copy', '--host', a, '--yes')
  writeFileSync(join(skill('research'), 'SKILL.md'), 'new')
  commit(repo)
  const { createManageModel, manageDetail, buildManageItems } = await import('../../cli/picker.mjs')
  const { loadCatalog } = await import('../../cli/catalog.mjs')
  const { scanBaseline } = await import('../../cli/state.mjs')
  const { worktrees } = await import('../../cli/git.mjs')
  const sources = worktrees(repo)
  const env = { root: project, hosts: [a] }
  const model = createManageModel(loadCatalog(repo), scanBaseline(env, sources), env, sources,
    sources.find(wt => wt.branch === 'main'))
  const choose = label => {
    const detail = manageDetail(model, 'research')
    const index = detail.items.findIndex(item => item.label === label)
    assert.ok(index >= 0)
    for (let i = 0; i < index; i++) detail.key('down')
    detail.selectCurrent()
    assert.ok(detail.save().saved)
  }
  choose('更新副本')
  assert.equal(buildManageItems(model)[0].refresh, true)
  const pending = model.snapshot()
  choose('更新副本')
  assert.deepEqual(buildManageItems(model), [])
  for (const action of ['dev', '链接', '卸载']) {
    model.restore(pending)
    if (action === '卸载') model.uncheckAll('research')
    else choose(action)
    const items = buildManageItems(model)
    assert.equal(items.length, 1)
    assert.ok(!items[0].refresh)
    if (action === '卸载') assert.equal(items[0].installed, false)
    if (action === 'dev') assert.equal(items[0].source.path, dev)
    if (action === '链接') assert.equal(items[0].mode, 'link')
  }
})
