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

test('日常增装保留混合来源与副本修改，统一转换按各自来源，清单外项可单独保留或卸载', async t => {
  const { mainRepo, devWt, devSha, project, a, b, run } = setup(t)
  const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
  const { loadCatalog } = await load('catalog')
  const { scan, target } = await load('state')
  const { selection, level } = await load('picker')
  const { desired, prepare, execute } = await load('sync')
  const { preview } = await load('wizard')

  const catalog = loadCatalog()
  const env = target({ target: project })
  const entries = scan(env)

  // 1. Picker separates catalog items and out-of-catalog managed items
  const model = selection(catalog, entries, env)
  assert.deepEqual([...model.selected], ['research'])
  assert.deepEqual([...model.keptExtras], ['demo-only'])
  const topText = level(model).lines(plain).join('\n')
  assert.match(topText, /◩ 1\/7  全部 skill/)
  assert.match(topText, /◼ 1\/1  当前清单外已安装/)
  const extraGroup = model.groups.find(g => g.extra)
  const extraText = level(model, extraGroup).lines(plain).join('\n')
  assert.ok(extraText.includes('demo-only') && extraText.includes('.agents/skills') && extraText.includes('feat/demo'), extraText)

  // 2. Add to-spec across both hosts -> preserves research sources and demo-only in host a only
  const addChoice = desired(env, catalog, entries, ['research', 'to-spec'], 'link', ['demo-only'])
  assert.equal(addChoice.conversions, 0)
  execute(prepare(env, addChoice.additionsOnly, 'skip'), () => {})
  assert.equal(realpathSync(join(a, 'research')), join(mainRepo, 'skills/research'))
  assert.equal(realpathSync(join(b, 'research')), join(devWt, 'skills/research'))
  assert.equal(realpathSync(join(a, 'to-spec')), join(mainRepo, 'skills/to-spec'))
  assert.equal(realpathSync(join(b, 'to-spec')), join(mainRepo, 'skills/to-spec'))
  assert.equal(realpathSync(join(a, 'demo-only')), join(devWt, 'skills/demo-only'))
  assert.ok(!existsSync(join(b, 'demo-only')))

  // 3. Local edit in managed copy is preserved during additionsOnly; unified conversion converts by each item's own source
  const copyDir = join(b, 'grill-x')
  mkdirSync(copyDir)
  writeFileSync(join(copyDir, 'SKILL.md'), 'local-edit')
  writeFileSync(join(copyDir, '.helio-origin.json'), JSON.stringify({
    managedBy: 'helio-skills', sourceRepo: devWt, skill: 'grill-x',
    sourceCommit: devSha, copiedAt: new Date().toISOString()
  }))
  const addTicket = desired(env, catalog, scan(env), ['research', 'to-spec', 'grill-x', 'to-tickets'], 'link', ['demo-only'])
  assert.equal(addTicket.conversions, 1)
  execute(prepare(env, addTicket.additionsOnly, 'skip'), () => {})
  assert.equal(read(join(copyDir, 'SKILL.md')), 'local-edit')

  // Convert research to copy using 'all' -> host a gets main's research, host b gets devWt's research, demo-only untouched
  const convChoice = desired(env, catalog, scan(env), ['research', 'to-spec', 'grill-x', 'to-tickets'], 'copy', ['demo-only'])
  execute(prepare(env, convChoice.all, 'skip'), () => {})
  assert.equal(read(join(a, 'research', 'SKILL.md')), 'main:research')
  assert.equal(JSON.parse(read(join(a, 'research', '.helio-origin.json'))).sourceRepo, mainRepo)
  assert.equal(read(join(b, 'research', 'SKILL.md')), 'dev:research')
  assert.equal(JSON.parse(read(join(b, 'research', '.helio-origin.json'))).sourceRepo, devWt)
  assert.equal(realpathSync(join(a, 'demo-only')), join(devWt, 'skills/demo-only'))
  assert.ok(!existsSync(join(b, 'demo-only')))

  // 4. Uncheck demo-only in host a only -> preview shows host, source, remove; execute removes only host a entry
  const envA = target({ target: project, host: ['.agents/skills'] })
  const removeDemo = desired(envA, catalog, scan(envA), ['research', 'to-spec', 'grill-x', 'to-tickets'], 'link', [])
  const removePlan = prepare(envA, removeDemo.additionsOnly, 'skip')
  const previewText = preview(removePlan)
  assert.ok(previewText.includes('.agents/skills') && previewText.includes('feat/demo') && previewText.includes('demo-only'), previewText)
  execute(removePlan, () => {})
  assert.ok(!existsSync(join(a, 'demo-only')))
  assert.ok(existsSync(join(devWt, 'skills/demo-only/SKILL.md')))

  // 5. Unchecking everything generates a non-empty removal plan
  const removeAll = desired(envA, catalog, scan(envA), [], 'link', [])
  assert.ok(prepare(envA, removeAll.additionsOnly, 'skip').changes.length > 0)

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
  const { switchLinks, prepare, execute } = await load('sync')
  const mainSource = worktrees().find(w => w.branch === 'main')
  const envB = target({ target: project, host: ['.claude/skills'] })
  const swPlan = prepare(envB, switchLinks(envB, scan(envB), ['to-spec'], mainSource).requests, 'skip')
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
  const { scan, target } = await load('state')
  const { desired, prepare, execute } = await load('sync')

  const catalog = loadCatalog()
  const env = target({ target: project })

  // 1. Keep demo-only (out-of-catalog) & to-spec (in-catalog, missing in devWt), add to-tickets -> succeeds
  const addChoice = desired(env, catalog, scan(env), ['to-spec', 'to-tickets'], 'link', ['demo-only'])
  const addPlan = prepare(env, addChoice.additionsOnly, 'exclude')
  execute(addPlan, () => {})
  assert.equal(read(join(a, 'demo-only', 'SKILL.md')), 'kept-demo-copy')
  assert.equal(read(join(a, 'demo-only', '.helio-origin.json')), demoMarkerRaw)
  assert.equal(read(join(b, 'to-spec', 'SKILL.md')), 'kept-dev-to-spec')
  assert.equal(read(join(b, 'to-spec', '.helio-origin.json')), specMarkerRaw)
  assert.equal(realpathSync(join(a, 'to-tickets')), join(mainRepo, 'skills/to-tickets'))
  assert.equal(realpathSync(join(b, 'to-tickets')), join(mainRepo, 'skills/to-tickets'))
  assert.ok(read(join(project, '.git/info/exclude')).includes('.agents/skills/demo-only'))

  // 2. Converting to-spec (whose source devWt deleted skills/to-spec) to link must fail before writing, never falling back to main
  const convChoice = desired(env, catalog, scan(env), ['to-spec', 'to-tickets'], 'link', ['demo-only'])
  assert.throws(() => prepare(env, convChoice.all, 'skip'), /来源 skill 已失效/)
  assert.equal(read(join(b, 'to-spec', 'SKILL.md')), 'kept-dev-to-spec')

  // 3. Explicitly unchecking demo-only generates removal plan with copy warning and removes it on execute
  const removeDemo = desired(env, catalog, scan(env), ['to-spec', 'to-tickets'], 'link', [])
  const removePlan = prepare(env, removeDemo.additionsOnly, 'skip')
  assert.equal(removePlan.copies, 1)
  assert.equal(removePlan.changes.length, 1)
  assert.equal(removePlan.changes[0].mode, 'remove')
  execute(removePlan, () => {})
  assert.ok(!existsSync(join(a, 'demo-only')))
  assert.equal(read(join(b, 'to-spec', 'SKILL.md')), 'kept-dev-to-spec')
})
