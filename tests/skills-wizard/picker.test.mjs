import color from 'picocolors'
import test from 'node:test'
import assert from 'node:assert/strict'
import { selection, level } from '../../cli/picker.mjs'
import { loadCatalog } from '../../cli/catalog.mjs'

const plain = color.createColors(false)

test('跨分类共享、整类切换、跳过分隔线和完成选择', () => {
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

test('预选并集，进入后可放弃、保存并恢复原光标', () => {
  const model = selection(loadCatalog(), ['research','research','extra','grill-x'].map((name,i) =>
    ({ name, kind: i === 3 ? 'unmanaged' : 'link' })))
  assert.deepEqual([...model.selected],['research'])
  level(model).key('down')
  const open = () => level(model,model.groups[model.cursor])
  const draft = open()
  assert.match(draft.lines(plain).join('\n'),/❯ ◩ 1\/3  全选.*\n.*\n.*research · 链接/)
  draft.key('space')
  assert.equal(model.selected.size,1)
  const next = open()
  next.key('down')
  next.key('space')
  next.save()
  assert.match(level(model).lines(plain).join('\n'),/❯ ◩ 2\/3  学习沉淀/)
})

test('两级选择器的光标占位固定，关闭颜色仍保留三态和完成箭头', () => {
  const model = selection(loadCatalog(), [])
  for (const page of [level(model), level(model, model.groups[0])]) {
    const before = page.lines(plain)
    assert.ok(before.slice(2).every(line => line.startsWith('│  ')))
    assert.match(before[3], /^│  ❯ ◻ 0\/3/)
    page.key('down')
    assert.deepEqual(page.lines(plain).map(line => line.replace('❯', ' ')),
      before.map(line => line.replace('❯', ' ')))
    assert.ok(!before.join('').includes('\x1b'))
  }
})

test('聚焦时保留三态配色，说明和卸载提醒独立着色', () => {
  const paint = color.createColors(true)
  const model = selection(loadCatalog(), [])
  const page = level(model)
  const show = () => page.lines(paint).join('\n')
  assert.ok(show().includes(paint.cyan('◆') + '  选择 skill'))
  assert.ok(show().includes(paint.cyan('❯') + ' ◻ 0/3  通用效率'))
  assert.ok(show().includes(paint.gray('  · ' + model.groups[0].description)))
  assert.ok(show().includes(paint.yellow('取消已安装项将卸载')))
  page.key('space')
  assert.ok(show().includes(paint.green('◼ 3/3  通用效率')))
  assert.ok(show().includes(paint.yellow('◩ 3/7  全部 skill')))
  const detail = level(model, model.groups[0])
  detail.key('down')
  assert.ok(detail.lines(paint)[4].includes(paint.green('◼ grill-x')))
  detail.key('space')
  assert.ok(detail.lines(paint)[4].endsWith(' ◻ grill-x'))
  detail.key('up')
  assert.ok(detail.lines(paint)[3].endsWith(paint.yellow('◩ 2/3  全选')))
  detail.save()
  assert.ok(level(model).lines(paint)[3].includes(paint.yellow('◩ 2/3  通用效率')))
})
