import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { source } from '../../cli/catalog.mjs'
import { git, link, read } from './fixture.mjs'

function setup(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'wizard-t03-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const mainRepo = join(dir, 'main-repo')
  const devWt = join(dir, 'dev-wt')
  const otherClone = join(dir, 'other-clone')
  const emptyProj = join(dir, 'empty-project')
  const proj = join(dir, 'project')
  for (const p of [mainRepo, emptyProj, proj]) mkdirSync(p)

  for (const name of ['cli', 'catalog.json', 'node_modules']) {
    cpSync(join(source, name), join(mainRepo, name), { recursive: true })
  }
  const catalog = JSON.parse(read(join(mainRepo, 'catalog.json')))
  for (const name of Object.keys(catalog.skills)) {
    mkdirSync(join(mainRepo, 'skills', name), { recursive: true })
    writeFileSync(join(mainRepo, 'skills', name, 'SKILL.md'), 'main:' + name)
  }
  git(mainRepo, 'init', '-q', '-b', 'main')
  git(mainRepo, 'add', 'cli', 'catalog.json', 'skills')
  git(mainRepo, 'commit', '-qm', 'init')
  const sha = git(mainRepo, 'rev-parse', 'HEAD')

  git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/demo', devWt, 'main')
  cpSync(join(source, 'node_modules'), join(devWt, 'node_modules'), { recursive: true })
  // Uncommitted modification in to-spec + branch-only skill + draft
  writeFileSync(join(devWt, 'skills', 'to-spec', 'SKILL.md'), 'uncommitted-v1')
  mkdirSync(join(devWt, 'skills', 'demo-only'), { recursive: true })
  writeFileSync(join(devWt, 'skills', 'demo-only', 'SKILL.md'), 'dev:demo-only')
  mkdirSync(join(devWt, 'drafts', 'draft-only'), { recursive: true })
  writeFileSync(join(devWt, 'drafts', 'draft-only', 'SKILL.md'), 'draft')
  const devCatalog = JSON.parse(read(join(devWt, 'catalog.json')))
  devCatalog.categories.push({ id: 'exp', label: '实验分类', description: '开发分支独有' })
  devCatalog.skills['demo-only'] = { categories: ['exp'] }
  writeFileSync(join(devWt, 'catalog.json'), JSON.stringify(devCatalog, null, 2))

  git(dir, 'clone', '-q', mainRepo, otherClone)
  git(proj, 'init', '-q')

  return { dir, mainRepo, devWt, otherClone, emptyProj, proj, sha }
}

test('空项目直接从开发 worktree 链接未提交修改，重复选择不重建，读取来源自身清单', async t => {
  const { mainRepo, devWt, emptyProj } = setup(t)
  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { loadCatalog } = await load('catalog')
  const { worktrees } = await load('git')
  const { scan, target } = await load('state')
  const { switchLinks, prepare, execute } = await load('sync')

  const sources = worktrees()
  const devSource = sources.find(w => w.branch === 'feat/demo')
  assert.ok(devSource)

  // Source worktree uses its own catalog and excludes drafts
  const devCat = loadCatalog(devSource.path)
  assert.ok(devCat.names.includes('demo-only'))
  assert.ok(!devCat.names.includes('draft-only'))

  // Empty project links to-spec and demo-only directly from devWt
  const env = target({ target: emptyProj })
  const { requests } = switchLinks(env, scan(env), ['to-spec', 'demo-only'], devSource)
  const plan = prepare(env, requests, 'skip')
  assert.equal(plan.changes.length, 4)
  execute(plan, () => {})

  const linkPath = join(emptyProj, '.agents/skills/to-spec')
  assert.equal(read(join(linkPath, 'SKILL.md')), 'uncommitted-v1')
  const inoBefore = lstatSync(linkPath).ino

  // Subsequent edit in devWt takes effect immediately without reinstalling
  writeFileSync(join(devWt, 'skills', 'to-spec', 'SKILL.md'), 'uncommitted-v2')
  assert.equal(read(join(linkPath, 'SKILL.md')), 'uncommitted-v2')

  // Repeating identical selection produces no changes and preserves symlink inode
  const again = prepare(env, switchLinks(env, scan(env), ['to-spec', 'demo-only'], devSource).requests, 'skip')
  assert.equal(again.changes.length, 0)
  assert.equal(lstatSync(linkPath).ino, inoBefore)
})

test('已配置项目按 Skill 切换 4 个链接保留其余 6 个，可单宿主切回 main，保护冲突与副本', async t => {
  const { mainRepo, devWt, otherClone, proj, sha } = setup(t)
  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { loadCatalog } = await load('catalog')
  const { worktrees } = await load('git')
  const { scan, target } = await load('state')
  const { batch, switchLinks, prepare, execute } = await load('sync')
  const { preview } = await load('wizard')

  const sources = worktrees()
  const mainSource = sources.find(w => w.branch === 'main')
  const devSource = sources.find(w => w.branch === 'feat/demo')
  const env = target({ target: proj })
  const engNames = loadCatalog().select(['engineering'])
  assert.equal(engNames.length, 5)

  // Install 5 engineering skills from main across both hosts (10 links)
  execute(prepare(env, batch(env, engNames, 'link', mainSource), 'exclude'), () => {})
  const a = join(proj, '.agents/skills')
  const b = join(proj, '.claude/skills')
  const beforeIno = new Map()
  for (const h of [a, b]) {
    for (const n of engNames) beforeIno.set(join(h, n), lstatSync(join(h, n)).ino)
  }

  // Switch only to-spec and to-tickets to feat/demo
  const sw = switchLinks(env, scan(env), ['to-spec', 'to-tickets'], devSource)
  const plan = prepare(env, sw.requests, 'exclude')
  assert.equal(plan.changes.length, 4)
  const text = preview(plan)
  assert.ok(text.includes('main → feat/demo') && text.includes('to-spec') && text.includes('to-tickets'), text)
  execute(plan, () => {})

  for (const h of [a, b]) {
    for (const n of ['to-spec', 'to-tickets']) {
      assert.equal(realpathSync(join(h, n)), join(devWt, 'skills', n))
    }
    for (const n of engNames.filter(x => !['to-spec', 'to-tickets'].includes(x))) {
      assert.equal(realpathSync(join(h, n)), join(mainRepo, 'skills', n))
      assert.equal(lstatSync(join(h, n)).ino, beforeIno.get(join(h, n)))
    }
  }

  // Switch ONLY .agents/skills back to main
  const envA = target({ target: proj, host: ['.agents/skills'] })
  const backPlan = prepare(envA, switchLinks(envA, scan(envA), ['to-spec', 'to-tickets'], mainSource).requests, 'exclude')
  assert.equal(backPlan.changes.length, 2)
  execute(backPlan, () => {})
  assert.equal(realpathSync(join(a, 'to-spec')), join(mainRepo, 'skills/to-spec'))
  assert.equal(realpathSync(join(b, 'to-spec')), join(devWt, 'skills/to-spec'))
  assert.ok(existsSync(join(devWt, 'skills/to-spec/SKILL.md')))

  // Conflicts and managed copy protection
  const copyDir = join(a, 'skill-craft')
  mkdirSync(copyDir)
  writeFileSync(join(copyDir, 'SKILL.md'), 'local-copy')
  writeFileSync(join(copyDir, '.helio-origin.json'), JSON.stringify({
    managedBy: 'helio-skills', sourceRepo: mainRepo, skill: 'skill-craft',
    sourceCommit: sha, copiedAt: new Date().toISOString()
  }))
  link(join(otherClone, 'skills/research'), join(a, 'demo-only'))
  const mixed = switchLinks(envA, scan(envA), ['skill-craft', 'demo-only'], devSource)
  assert.equal(mixed.skippedCopies.length, 1)
  const mixedPlan = prepare(envA, mixed.requests, 'exclude')
  assert.equal(mixedPlan.conflicts.length, 1)
  assert.equal(mixedPlan.changes.length, 0)
  assert.equal(read(join(copyDir, 'SKILL.md')), 'local-copy')
})

test('预览后来源换分支或被移除时在首项写入前整批停止', async t => {
  const { mainRepo, devWt, emptyProj } = setup(t)
  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { worktrees } = await load('git')
  const { scan, target } = await load('state')
  const { switchLinks, prepare, execute } = await load('sync')

  git(emptyProj, 'init', '-q')
  const exclude = join(emptyProj, '.git/info/exclude')
  const excludeBefore = read(exclude)
  const env = target({ target: emptyProj })
  const devSource = worktrees().find(w => w.branch === 'feat/demo')

  // Case 1: source worktree switches branch after prepare()
  const plan1 = prepare(env, switchLinks(env, scan(env), ['to-spec', 'to-tickets'], devSource).requests, 'exclude')
  git(devWt, 'checkout', '-q', '-b', 'feat/other')
  assert.throws(() => execute(plan1, () => {}), /来源 worktree 已失效或已切换分支/)
  assert.ok(!existsSync(join(emptyProj, '.agents/skills')))
  assert.equal(read(exclude), excludeBefore)

  // Case 2: source worktree removed after prepare()
  const otherSource = worktrees().find(w => w.branch === 'feat/other')
  const plan2 = prepare(env, switchLinks(env, scan(env), ['to-spec'], otherSource).requests, 'exclude')
  rmSync(devWt, { recursive: true, force: true })
  assert.throws(() => execute(plan2, () => {}), /来源 worktree 已失效或已切换分支/)
  assert.ok(!existsSync(join(emptyProj, '.agents/skills')))
  assert.equal(read(exclude), excludeBefore)
})

test('显式勾选已有同源链接时，入口失效阻止整批写入，清单失效也阻止仅同步忽略规则', async t => {
  const { mainRepo, devWt, proj } = setup(t)
  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { worktrees } = await load('git')
  const { scan, target } = await load('state')
  const { switchLinks, prepare, execute } = await load('sync')
  const env = target({ target: proj, host: ['.agents/skills'] })
  const [host] = env.hosts
  const devSource = worktrees().find(w => w.branch === 'feat/demo')
  const existing = join(host, 'to-spec')
  mkdirSync(host, { recursive: true })
  link(join(devWt, 'skills/to-spec'), existing)
  const ino = lstatSync(existing).ino
  const exclude = join(proj, '.git/info/exclude')
  const before = read(exclude)
  const preview = names => prepare(env, switchLinks(env, scan(env), names, devSource).requests, 'exclude')
  const mixed = preview(['to-tickets', 'to-spec'])
  const ignoresOnly = preview(['to-spec'])
  assert.equal(mixed.changes.length, 1)
  assert.equal(ignoresOnly.changes.length, 0)
  assert.equal(ignoresOnly.edits.length, 1)

  const entry = join(devWt, 'skills/to-spec/SKILL.md')
  const body = read(entry)
  rmSync(entry)
  assert.throws(() => execute(mixed, () => {}), /来源 skill 已失效/)
  writeFileSync(entry, body)
  rmSync(join(devWt, 'catalog.json'))
  assert.throws(() => execute(ignoresOnly, () => {}), /来源清单已失效/)
  assert.equal(lstatSync(existing).ino, ino)
  assert.equal(realpathSync(existing), join(devWt, 'skills/to-spec'))
  assert.ok(!existsSync(join(host, 'to-tickets')))
  assert.equal(read(exclude), before)
  assert.ok(!existsSync(join(proj, '.gitignore')))
})

test('预览后来源清单或入口文件失效时在首项写入前整批停止，正文编辑仍可安装并实时生效', async t => {
  const scenarios = ['missing-entry', 'broken-catalog', 'unlisted-skill']
  for (const scenario of scenarios) {
    const { mainRepo, devWt, emptyProj } = setup(t)
    const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
    const { worktrees } = await load('git')
    const { scan, target } = await load('state')
    const { switchLinks, prepare, execute } = await load('sync')

    git(emptyProj, 'init', '-q')
    const exclude = join(emptyProj, '.git/info/exclude')
    const excludeBefore = read(exclude)
    const env = target({ target: emptyProj })
    const devSource = worktrees().find(w => w.branch === 'feat/demo')

    const plan = prepare(env, switchLinks(env, scan(env), ['to-spec', 'to-tickets'], devSource).requests, 'exclude')
    assert.equal(plan.changes.length, 4)
    assert.equal(plan.edits.length, 1)

    if (scenario === 'missing-entry') {
      // Remove SKILL.md of second skill while keeping its directory
      rmSync(join(devWt, 'skills', 'to-tickets', 'SKILL.md'))
      assert.ok(existsSync(join(devWt, 'skills', 'to-tickets')))
    } else if (scenario === 'broken-catalog') {
      writeFileSync(join(devWt, 'catalog.json'), '{broken json')
    } else if (scenario === 'unlisted-skill') {
      const cat = JSON.parse(read(join(devWt, 'catalog.json')))
      delete cat.skills['to-tickets']
      writeFileSync(join(devWt, 'catalog.json'), JSON.stringify(cat, null, 2))
    }

    assert.throws(() => execute(plan, () => {}), /重新选择/)
    assert.ok(!existsSync(join(emptyProj, '.agents/skills')), scenario)
    assert.ok(!existsSync(join(emptyProj, '.claude/skills')), scenario)
    assert.equal(read(exclude), excludeBefore, scenario)
  }

  // Editing valid SKILL.md content after preview still succeeds and reads latest uncommitted content
  const { mainRepo, devWt, emptyProj } = setup(t)
  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { worktrees } = await load('git')
  const { scan, target } = await load('state')
  const { switchLinks, prepare, execute } = await load('sync')

  git(emptyProj, 'init', '-q')
  const env = target({ target: emptyProj })
  const devSource = worktrees().find(w => w.branch === 'feat/demo')
  const plan = prepare(env, switchLinks(env, scan(env), ['to-spec', 'to-tickets'], devSource).requests, 'exclude')
  writeFileSync(join(devWt, 'skills', 'to-spec', 'SKILL.md'), 'edited-after-preview')
  execute(plan, () => {})
  assert.equal(read(join(emptyProj, '.agents/skills/to-spec/SKILL.md')), 'edited-after-preview')
  assert.equal(read(join(emptyProj, '.claude/skills/to-tickets/SKILL.md')), 'main:to-tickets')
})
