import color from 'picocolors'
import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import {
  selection, level,
  createManageModel, manageLevel, manageDetail, buildManageItems
} from '../../cli/picker.mjs'
import { loadCatalog } from '../../cli/catalog.mjs'

const plain = color.createColors(false)
const paint = color.createColors(true)

const mockEnv = {
  root: '/proj',
  hosts: ['/proj/.agents/skills', '/proj/.claude/skills']
}
const mainWt = { path: '/src/main', branch: 'main' }
const devWt = { path: '/src/dev', branch: 'feat/dev' }
const emptyWt = { path: '/src/empty', branch: 'feat/empty' }
const sources = [mainWt, devWt, emptyWt]

function hasSkill(wt, name) {
  if (wt.path === mainWt.path) return name !== 'dev-only'
  if (wt.path === devWt.path) return true
  return false
}

// --- Install batch picker (preserved) ---

test('Install 批选：跨分类共享、整类切换、跳过分隔线和完成选择', () => {
  const model = selection(loadCatalog(), [])
  const page = level(model)
  const show = () => page.lines(plain).join('\n')
  assert.match(show(), /❯ ◻ 0\/3  通用效率/)
  for (const key of ['down','down','space']) page.key(key)
  assert.match(show(), /◼ 3\/3  通用效率.*\n.*◩ 2\/3  学习沉淀/)
  assert.match(show(), /◩ 5\/7  全部 skill/)
  for (const key of ['up','up','space']) page.key(key)
  assert.deepEqual([...model.selected], ['to-spec','to-tickets'])
  page.key('up')
  assert.match(show(), /│  ❯ → 完成选择（已选 2 项）/)
  for (const key of ['up','space']) page.key(key)
  assert.equal(model.selected.size,7)
  page.key('space')
  assert.equal(model.selected.size,0)
})

test('Install 批选：已有项不预选，进入后可放弃、保存并恢复原光标', () => {
  const model = selection(loadCatalog(), ['research','research','extra','grill-x'].map((name,i) =>
    ({ name, kind: i === 3 ? 'unmanaged' : 'link' })))
  assert.equal(model.selected.size, 0)
  level(model).key('down')
  const open = () => level(model,model.groups[model.cursor])
  const draft = open()
  assert.match(draft.lines(plain).join('\n'),/❯ ◻ 0\/3  全选.*\n.*\n.*research · 链接/)
  draft.key('space')
  assert.equal(model.selected.size,0)
  const next = open()
  next.key('down')
  next.key('space')
  next.save()
  assert.match(level(model).lines(plain).join('\n'),/❯ ◩ 1\/3  学习沉淀/)
})

// --- Manage per-host & per-skill picker ---

test('Manage：初焦通用效率不自动选，跨分类共享与去重计数，分组空格不补齐部分安装项', () => {
  const [a, b] = mockEnv.hosts
  const entries = [
    { host: a, name: 'grill-x', path: join(a, 'grill-x'), kind: 'link', source: mainWt }
  ]
  const model = createManageModel(loadCatalog(), entries, mockEnv, sources, mainWt, { hasSkill })
  const top = manageLevel(model)
  const showTop = () => top.lines(plain).join('\n')

  assert.match(showTop(), /❯ ◩ 1\/3  通用效率/)
  assert.match(showTop(), /◩ 1\/3  学习沉淀/)
  assert.match(showTop(), /◩ 1\/7  全部 skill/)
  assert.match(showTop(), /→ 完成选择（已选 1 项）/)

  // Space on 通用效率 adds only unselected skills (session-log, research), NEVER fills partial grill-x in host b
  top.key('space')
  assert.equal(model.desired.get(a).get('grill-x').installed, true)
  assert.equal(model.desired.get(b).get('grill-x').installed, false)
  assert.equal(model.desired.get(a).get('research').installed, true)
  assert.equal(model.desired.get(b).get('research').installed, true)
  assert.match(showTop(), /❯ ◼ 3\/3  通用效率/)
  assert.match(showTop(), /◩ 2\/3  学习沉淀/)
  assert.match(showTop(), /→ 完成选择（已选 3 项）/)

  // Second Space on full 通用效率 unchecks whole group across all hosts
  top.key('space')
  assert.equal(model.selectedCount(), 0)
  assert.equal(model.desired.get(a).get('grill-x').installed, false)
})

test('Manage：单项显示绿色 ◼ 与目录提示、方式与来源独立混合，空格补缺再取消', () => {
  const [a, b] = mockEnv.hosts
  const entries = [
    { host: a, name: 'grill-x', path: join(a, 'grill-x'), kind: 'link', source: mainWt },
    { host: a, name: 'research', path: join(a, 'research'), kind: 'link', source: mainWt },
    { host: b, name: 'research', path: join(b, 'research'), kind: 'copy', source: devWt }
  ]
  const model = createManageModel(loadCatalog(), entries, mockEnv, sources, mainWt, { hasSkill })
  const cat = manageLevel(model, model.groups[0])
  const colored = cat.lines(paint).join('\n')
  const stripped = cat.lines(plain).join('\n')

  // Partial item: green ◼ (never ◩), shows 仅 .agents
  assert.ok(colored.includes(paint.green('◼ grill-x')))
  assert.match(stripped, /◼ grill-x  链接 · main · 仅 \.agents/)
  // Mixed mode and mixed source independently
  assert.match(stripped, /◼ research  混合 · 混合/)
  // Uninstalled item
  assert.match(stripped, /◻ session-log/)

  // First Space on partial grill-x fills missing host b with main link, keeping host a untouched
  cat.key('down') // grill-x
  cat.key('space')
  assert.equal(model.installStatus('grill-x'), 'all')
  assert.equal(model.desired.get(b).get('grill-x').mode, 'link')
  assert.equal(model.desired.get(b).get('grill-x').source, mainWt)
  assert.match(cat.lines(plain).join('\n'), /◼ grill-x  链接 · main(?! · 仅)/)

  // Second Space on full grill-x unchecks all hosts
  cat.key('space')
  assert.equal(model.installStatus('grill-x'), 'none')
  assert.match(cat.lines(plain).join('\n'), /◻ grill-x/)
})

test('Manage：详情灰标题、缺项禁选、无改不自动选、仅改单一属性保留其余且不补缺', () => {
  const [a, b] = mockEnv.hosts
  const entries = [
    { host: a, name: 'grill-x', path: join(a, 'grill-x'), kind: 'link', source: mainWt },
    { host: a, name: 'research', path: join(a, 'research'), kind: 'link', source: mainWt },
    { host: b, name: 'research', path: join(b, 'research'), kind: 'copy', source: devWt }
  ]
  const model = createManageModel(loadCatalog(), entries, mockEnv, sources, mainWt, { hasSkill })

  // 1. Uninstalled skill: view-only or revert to original does NOT auto-select
  const dUninst = manageDetail(model, 'to-spec')
  const dText = dUninst.lines(paint).join('\n')
  assert.ok(dText.includes(paint.gray('安装方式')))
  assert.ok(dText.includes(paint.gray('Skill 来源 worktree')))
  assert.ok(dText.includes(paint.green('● 链接')))
  assert.ok(dText.includes(paint.green('● main')))
  assert.match(dUninst.lines(plain).join('\n'), /× feat\/empty（缺少该 skill）/)
  // Change to copy then revert back to link
  dUninst.key('down'); dUninst.key('space') // copy
  dUninst.key('up'); dUninst.key('space')   // back to link
  assert.equal(dUninst.save().changed, false)
  assert.equal(model.installStatus('to-spec'), 'none')

  // 2. Uninstalled skill: explicit change + save installs across ALL selected hosts
  const dAdd = manageDetail(model, 'to-spec')
  dAdd.key('down'); dAdd.key('space') // copy
  assert.equal(dAdd.save().changed, true)
  assert.equal(model.installStatus('to-spec'), 'all')
  assert.equal(model.desired.get(a).get('to-spec').mode, 'copy')
  assert.equal(model.desired.get(b).get('to-spec').mode, 'copy')
  assert.equal(model.desired.get(a).get('to-spec').source, mainWt)

  // 3. Partial skill: changing source in Detail updates ONLY host a, never fills host b
  const dPartial = manageDetail(model, 'grill-x')
  dPartial.key('down') // copy
  dPartial.key('down') // main
  dPartial.key('down') // feat/dev
  dPartial.key('space')
  assert.equal(dPartial.save().changed, true)
  assert.equal(model.desired.get(a).get('grill-x').source, devWt)
  assert.equal(model.desired.get(a).get('grill-x').mode, 'link')
  assert.equal(model.desired.get(b).get('grill-x').installed, false)

  // 4. Mixed skill: changing ONLY mode preserves each host's own source!
  const dMixed = manageDetail(model, 'research')
  dMixed.key('space') // select 'link' (cursor starts at 0 = 链接)
  assert.equal(dMixed.save().changed, true)
  assert.equal(model.desired.get(a).get('research').mode, 'link')
  assert.equal(model.desired.get(a).get('research').source, mainWt)
  assert.equal(model.desired.get(b).get('research').mode, 'link')
  assert.equal(model.desired.get(b).get('research').source, devWt)
})

test('Manage：已装开发独有项出现在全部 skill、main 缺项不猜测来源、分类快照回滚', () => {
  const [a, b] = mockEnv.hosts
  const entries = [
    { host: a, name: 'dev-only', path: join(a, 'dev-only'), kind: 'link', source: devWt }
  ]
  const model = createManageModel(loadCatalog(), entries, mockEnv, sources, mainWt, { hasSkill })
  assert.ok(model.allNames.includes('dev-only'))
  const allGroup = model.groups.find(g => g.id === 'all')
  assert.ok(allGroup.names.includes('dev-only'))

  // Space on partial dev-only when main lacks it -> returns needs-source, never guesses!
  const snap = model.snapshot()
  const res = model.toggleSkill('dev-only')
  assert.equal(res.action, 'needs-source')
  assert.deepEqual(res.validSources, [devWt])
  assert.equal(model.desired.get(b).get('dev-only').installed, false)

  // Explicit fillWithSource fills missing host b while preserving host a
  model.fillWithSource('dev-only', devWt)
  assert.equal(model.installStatus('dev-only'), 'all')
  assert.equal(model.desired.get(b).get('dev-only').source, devWt)

  // Rollback restores snapshot cleanly
  model.restore(snap)
  assert.equal(model.installStatus('dev-only'), 'partial')
  assert.equal(model.desired.get(b).get('dev-only').installed, false)

  // Uncheck dev-only produces explicit uninstall DesiredItem
  model.uncheckAll('dev-only')
  const items = buildManageItems(model)
  assert.equal(items.length, 1)
  assert.equal(items[0].host, a)
  assert.equal(items[0].name, 'dev-only')
  assert.equal(items[0].installed, false)
})

test('重新进入详情刷新 worktree，保留未提交的安装选择', () => {
  let current = [mainWt]
  const model = createManageModel(loadCatalog(), [], mockEnv, current, mainWt, {
    hasSkill, readSources: () => current
  })
  model.toggleSkill('grill-x')
  const before = model.snapshot()
  const choices = () => manageDetail(model, 'grill-x').items
    .filter(item => item.kind === 'source').map(item => [item.label, item.disabled])
  assert.deepEqual(choices(), [['main', false]])
  current = [devWt, mainWt, emptyWt]
  assert.deepEqual(choices(), [['main', false], ['feat/dev', false], ['feat/empty', true]])
  current = [mainWt]
  assert.deepEqual(choices(), [['main', false]])
  assert.deepEqual(model.desired, before)
})
