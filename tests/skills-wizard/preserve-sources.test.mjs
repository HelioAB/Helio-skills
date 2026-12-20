import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import color from 'picocolors'
import { source } from '../../cli/catalog.mjs'
import { git, link, read } from './fixture.mjs'

const plain = color.createColors(false)

function setup(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'wizard-t02-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const mainRepo = join(dir, 'main-repo')
  const devWt = join(dir, 'dev-wt')
  const project = join(dir, 'project')
  const home = join(dir, 'home')
  for (const p of [mainRepo, project, home]) mkdirSync(p)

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

  git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/demo', devWt, 'main')
  cpSync(join(source, 'node_modules'), join(devWt, 'node_modules'), { recursive: true })
  writeFileSync(join(devWt, 'skills', 'research', 'SKILL.md'), 'dev:research')
  mkdirSync(join(devWt, 'skills', 'demo-only'), { recursive: true })
  writeFileSync(join(devWt, 'skills', 'demo-only', 'SKILL.md'), 'dev:demo-only')
  git(devWt, 'add', 'skills')
  git(devWt, 'commit', '-qm', 'dev changes')
  const devSha = git(devWt, 'rev-parse', 'HEAD')

  git(project, 'init', '-q')
  const a = join(project, '.agents/skills')
  const b = join(project, '.claude/skills')
  mkdirSync(a, { recursive: true })
  mkdirSync(b, { recursive: true })
  link(join(mainRepo, 'skills/research'), join(a, 'research'))
  link(join(devWt, 'skills/research'), join(b, 'research'))
  link(join(devWt, 'skills/demo-only'), join(a, 'demo-only'))

  const run = (...args) => execFileSync(process.execPath, [join(mainRepo, 'cli/index.mjs'), ...args], {
    cwd: project, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, HOME: home, USERPROFILE: home, NO_COLOR: '1' }
  })
  return { mainRepo, devWt, devSha, project, a, b, run }
}

test('Manage 保留混合来源与副本修改，详情单改属性按各自来源，已装开发独有项在全部 skill 可编辑卸载', async t => {
  const { mainRepo, devWt, devSha, project, a, b, run } = setup(t)
  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { loadCatalog } = await load('catalog')
  const { scanBaseline, target } = await load('state')
  const { worktrees, requireMainWorktree } = await load('git')
  const { createManageModel, manageLevel, manageDetail, buildManageItems } = await load('picker')
  const { prepare, execute } = await load('sync')
  const { preview } = await load('wizard')

  const sources = worktrees()
  const mainSource = requireMainWorktree(sources)
  const catalog = loadCatalog(mainSource.path)
  const env = target({ target: project })

  // 1. Manage includes installed dev-only (demo-only) in 全部 skill (no separate extra group)
  const model = createManageModel(catalog, scanBaseline(env, sources), env, sources, mainSource)
  const topText = manageLevel(model).lines(plain).join('\n')
  assert.match(topText, /◩ 2\/8  全部 skill/)
  assert.doesNotMatch(topText, /当前清单外已安装/)
  const allGroup = model.groups.find(g => g.id === 'all')
  const allText = manageLevel(model, allGroup).lines(plain).join('\n')
  assert.ok(allText.includes('demo-only') && allText.includes('feat/demo') && allText.includes('仅 .agents'), allText)

  // 2. Add to-spec across both hosts -> preserves research sources and demo-only in host a only
  model.toggleSkill('to-spec')
  execute(prepare(env, buildManageItems(model)), () => {})
  assert.equal(realpathSync(join(a, 'research')), join(mainRepo, 'skills/research'))
  assert.equal(realpathSync(join(b, 'research')), join(devWt, 'skills/research'))
  assert.equal(realpathSync(join(a, 'to-spec')), join(mainRepo, 'skills/to-spec'))
  assert.equal(realpathSync(join(b, 'to-spec')), join(mainRepo, 'skills/to-spec'))
  assert.equal(realpathSync(join(a, 'demo-only')), join(devWt, 'skills/demo-only'))
  assert.ok(!existsSync(join(b, 'demo-only')))

  // 3. Local edit in managed copy is preserved when adding another skill; Detail mode-only change preserves each host's source
  const copyDir = join(b, 'grill-x')
  mkdirSync(copyDir)
  writeFileSync(join(copyDir, 'SKILL.md'), 'local-edit')
  writeFileSync(join(copyDir, '.helio-origin.json'), JSON.stringify({
    managedBy: 'helio-skills', sourceRepo: devWt, skill: 'grill-x',
    sourceCommit: devSha, copiedAt: new Date().toISOString()
  }))
  const model2 = createManageModel(catalog, scanBaseline(env, sources), env, sources, mainSource)
  model2.toggleSkill('to-tickets')
  execute(prepare(env, buildManageItems(model2)), () => {})
  assert.equal(read(join(copyDir, 'SKILL.md')), 'local-edit')

  // Convert research to copy via Detail (mode only!) -> host a gets main's research, host b gets devWt's research, demo-only untouched
  const model3 = createManageModel(catalog, scanBaseline(env, sources), env, sources, mainSource)
  const researchDetail = manageDetail(model3, 'research')
  researchDetail.key('down')
  researchDetail.key('space') // copy
  assert.equal(researchDetail.save().changed, true)
  execute(prepare(env, buildManageItems(model3)), () => {})
  assert.equal(read(join(a, 'research', 'SKILL.md')), 'main:research')
  assert.equal(JSON.parse(read(join(a, 'research', '.helio-origin.json'))).sourceRepo, mainRepo)
  assert.equal(read(join(b, 'research', 'SKILL.md')), 'dev:research')
  assert.equal(JSON.parse(read(join(b, 'research', '.helio-origin.json'))).sourceRepo, devWt)
  assert.equal(realpathSync(join(a, 'demo-only')), join(devWt, 'skills/demo-only'))
  assert.ok(!existsSync(join(b, 'demo-only')))

  // 4. Uncheck demo-only in host a only -> preview shows host, source, remove; execute removes only host a entry
  const envA = target({ target: project, host: ['.agents/skills'] })
  const modelA = createManageModel(catalog, scanBaseline(envA, sources), envA, sources, mainSource)
  modelA.uncheckAll('demo-only')
  const removePlan = prepare(envA, buildManageItems(modelA))
  const previewText = preview(removePlan)
  assert.ok(previewText.includes('.agents/skills') && previewText.includes('feat/demo') && previewText.includes('demo-only'), previewText)
  execute(removePlan, () => {})
  assert.ok(!existsSync(join(a, 'demo-only')))
  assert.ok(existsSync(join(devWt, 'skills/demo-only/SKILL.md')))

  // 5. Unchecking everything generates a non-empty removal plan
  const modelAll = createManageModel(catalog, scanBaseline(envA, sources), envA, sources, mainSource)
  for (const name of modelAll.allNames) modelAll.uncheckAll(name)
  assert.ok(prepare(envA, buildManageItems(modelAll)).changes.length > 0)

  // 6. Shortcut commands only affect specified category and keep untouched items' sources
  run('--category', 'meta-skill', '--yes')
  assert.equal(realpathSync(join(a, 'skill-craft')), join(mainRepo, 'skills/skill-craft'))
  assert.equal(JSON.parse(read(join(b, 'research', '.helio-origin.json'))).sourceRepo, devWt)
  run('uninstall', '--category', 'meta-skill', '--yes')
  assert.ok(!existsSync(join(a, 'skill-craft')))
  assert.equal(JSON.parse(read(join(b, 'research', '.helio-origin.json'))).sourceRepo, devWt)
})

test('快捷增装同一分类保留同模式链接与副本来源，显式换源仍生效', async t => {
  const { mainRepo, devWt, devSha, project, a, b, run } = setup(t)
  // Clear initial setup links to start clean with to-spec only
  rmSync(a, { recursive: true, force: true })
  rmSync(b, { recursive: true, force: true })
  mkdirSync(a, { recursive: true })
  mkdirSync(b, { recursive: true })

  // Host a links to-spec -> main; Host b links to-spec -> feat/demo; both missing to-tickets
  link(join(mainRepo, 'skills/to-spec'), join(a, 'to-spec'))
  link(join(devWt, 'skills/to-spec'), join(b, 'to-spec'))
  const inoA = lstatSync(join(a, 'to-spec')).ino
  const inoB = lstatSync(join(b, 'to-spec')).ino

  // Shortcut --category engineering --yes from main
  run('--category', 'engineering', '--yes')
  assert.equal(realpathSync(join(a, 'to-spec')), join(mainRepo, 'skills/to-spec'))
  assert.equal(realpathSync(join(b, 'to-spec')), join(devWt, 'skills/to-spec'))
  assert.equal(lstatSync(join(a, 'to-spec')).ino, inoA)
  assert.equal(lstatSync(join(b, 'to-spec')).ino, inoB)
  assert.equal(realpathSync(join(a, 'to-tickets')), join(mainRepo, 'skills/to-tickets'))
  assert.equal(realpathSync(join(b, 'to-tickets')), join(mainRepo, 'skills/to-tickets'))

  // Same-category --mode copy --yes preserves dev-sourced copy with local edit without overwrite confirmation
  rmSync(a, { recursive: true, force: true })
  rmSync(b, { recursive: true, force: true })
  mkdirSync(join(b, 'to-spec'), { recursive: true })
  writeFileSync(join(b, 'to-spec', 'SKILL.md'), 'dev-local-edit')
  const markerRaw = JSON.stringify({
    managedBy: 'helio-skills', sourceRepo: devWt, skill: 'to-spec',
    sourceCommit: devSha, copiedAt: '2026-01-01T00:00:00.000Z'
  }, null, 2) + '\n'
  writeFileSync(join(b, 'to-spec', '.helio-origin.json'), markerRaw)

  run('--category', 'engineering', '--mode', 'copy', '--yes')
  assert.equal(read(join(b, 'to-spec', 'SKILL.md')), 'dev-local-edit')
  assert.equal(read(join(b, 'to-spec', '.helio-origin.json')), markerRaw)
  assert.equal(read(join(a, 'to-spec', 'SKILL.md')), 'main:to-spec')
  assert.equal(read(join(b, 'to-tickets', 'SKILL.md')), 'main:to-tickets')

  // Explicit switch back to main via worktree entry still switches link source
  rmSync(b, { recursive: true, force: true })
  mkdirSync(b, { recursive: true })
  link(join(devWt, 'skills/to-spec'), join(b, 'to-spec'))
  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { worktrees } = await load('git')
  const { scan, target } = await load('state')
  const { switchSources, prepare, execute } = await load('sync')
  const mainSource = worktrees().find(w => w.branch === 'main')
  const envB = target({ target: project, host: ['.claude/skills'] })
  const swPlan = prepare(envB, switchSources(envB, scan(envB), ['to-spec'], mainSource))
  assert.equal(swPlan.changes.length, 1)
  execute(swPlan, () => {})
  assert.equal(realpathSync(join(b, 'to-spec')), join(mainRepo, 'skills/to-spec'))
})

test('来源已删除同名 skill 的副本可原样保留、可确认卸载、需源内容时报错不跨源补齐', async t => {
  const { mainRepo, devWt, devSha, project, a, b } = setup(t)
  rmSync(a, { recursive: true, force: true })
  rmSync(b, { recursive: true, force: true })
  mkdirSync(a, { recursive: true })
  mkdirSync(b, { recursive: true })

  // Install demo-only copy from devWt, then remove skills/demo-only from devWt
  mkdirSync(join(a, 'demo-only'), { recursive: true })
  writeFileSync(join(a, 'demo-only', 'SKILL.md'), 'kept-demo-copy')
  const demoMarkerRaw = JSON.stringify({
    managedBy: 'helio-skills', sourceRepo: devWt, skill: 'demo-only',
    sourceCommit: devSha, copiedAt: '2026-01-01T00:00:00.000Z'
  }, null, 2) + '\n'
  writeFileSync(join(a, 'demo-only', '.helio-origin.json'), demoMarkerRaw)
  rmSync(join(devWt, 'skills', 'demo-only'), { recursive: true, force: true })

  // Also put a devWt copy of to-spec (which still exists in main's catalog) and delete skills/to-spec in devWt
  mkdirSync(join(b, 'to-spec'), { recursive: true })
  writeFileSync(join(b, 'to-spec', 'SKILL.md'), 'kept-dev-to-spec')
  const specMarkerRaw = JSON.stringify({
    managedBy: 'helio-skills', sourceRepo: devWt, skill: 'to-spec',
    sourceCommit: devSha, copiedAt: '2026-01-01T00:00:00.000Z'
  }, null, 2) + '\n'
  writeFileSync(join(b, 'to-spec', '.helio-origin.json'), specMarkerRaw)
  rmSync(join(devWt, 'skills', 'to-spec'), { recursive: true, force: true })

  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { loadCatalog } = await load('catalog')
  const { scanBaseline, target } = await load('state')
  const { prepare, execute } = await load('sync')
  const { worktrees, requireMainWorktree } = await load('git')
  const { createManageModel, manageDetail, buildManageItems } = await load('picker')
  const sources = worktrees()
  const openManage = () => createManageModel(catalog, scanBaseline(env, sources), env, sources, requireMainWorktree(sources))

  const catalog = loadCatalog()
  const env = target({ target: project })

  // 1. Keep demo-only (out-of-catalog) & to-spec (in-catalog, missing in devWt), add to-tickets -> succeeds
  const addChoice = openManage()
  addChoice.toggleSkill('to-tickets')
  const addPlan = prepare(env, buildManageItems(addChoice))
  execute(addPlan, () => {})
  assert.equal(read(join(a, 'demo-only', 'SKILL.md')), 'kept-demo-copy')
  assert.equal(read(join(a, 'demo-only', '.helio-origin.json')), demoMarkerRaw)
  assert.equal(read(join(b, 'to-spec', 'SKILL.md')), 'kept-dev-to-spec')
  assert.equal(read(join(b, 'to-spec', '.helio-origin.json')), specMarkerRaw)
  assert.equal(realpathSync(join(a, 'to-tickets')), join(mainRepo, 'skills/to-tickets'))
  assert.equal(realpathSync(join(b, 'to-tickets')), join(mainRepo, 'skills/to-tickets'))
  assert.ok(!read(join(project, '.git/info/exclude')).includes('.agents/skills/demo-only'))

  // 2. Converting to-spec (whose source devWt deleted skills/to-spec) to link must fail before writing, never falling back to main
  const convChoice = openManage()
  const detail = manageDetail(convChoice, 'to-spec')
  detail.key('space')
  detail.save()
  assert.throws(() => prepare(env, buildManageItems(convChoice)), /来源 skill 已失效/)
  assert.equal(read(join(b, 'to-spec', 'SKILL.md')), 'kept-dev-to-spec')

  // 3. Explicitly unchecking demo-only generates removal plan with copy warning and removes it on execute
  const removeDemo = openManage()
  removeDemo.uncheckAll('demo-only')
  const removePlan = prepare(env, buildManageItems(removeDemo))
  assert.equal(removePlan.copies, 1)
  assert.equal(removePlan.changes.length, 1)
  assert.equal(removePlan.changes[0].mode, 'remove')
  execute(removePlan, () => {})
  assert.ok(!existsSync(join(a, 'demo-only')))
  assert.equal(read(join(b, 'to-spec', 'SKILL.md')), 'kept-dev-to-spec')
})
