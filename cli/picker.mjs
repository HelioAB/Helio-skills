import { moveCursor } from 'node:readline'
import color from 'picocolors'
import { Prompt } from '@clack/core'
import { label } from './display.mjs'
import { managed } from './state.mjs'

export function selection(catalog, entries) {
  const groups = [...catalog.categories, { id: 'all', label: '全部 skill' }]
    .map(group => ({ ...group, names: catalog.select([group.id]) }))
  const selected = new Set(entries.filter(e => managed(e) && catalog.names.includes(e.name)).map(e => e.name))
  const hints = new Map(catalog.names.map(name =>
    [name, [...new Set(entries.filter(e => e.name === name).map(label))].join(' / ')]))
  return { groups, selected, hints, cursor: 0 }
}

// Each visit to a category edits a private selection until Enter.
export function level(model, group) {
  const { groups, hints } = model
  const selected = group ? new Set(model.selected) : model.selected
  let cursor = group ? 0 : model.cursor
  const last = group ? group.names.length : groups.length
  function key(action) {
    if (action === 'down') cursor = (cursor + 1) % (last + 1)
    if (action === 'up') cursor = (cursor + last) % (last + 1)
    if (!group) model.cursor = cursor
    if (action !== 'space') return
    const names = group ? (cursor ? [group.names[cursor - 1]] : group.names) : groups[cursor]?.names
    if (!names) return
    const remove = names.every(name => selected.has(name))
    for (const name of names) remove ? selected.delete(name) : selected.add(name)
  }
  function lines(paint = color) {
    const bar = paint.cyan('│') + '  '
    const row = (i, text) => bar + (cursor === i ? paint.cyan('❯') + ' ' : '  ') + text
    const title = [paint.gray('│'), paint.cyan('◆') + '  ' + (group?.label ?? '选择 skill')]
    function count(names, name) {
      const n = names.filter(item => selected.has(item)).length
      const text = ' ' + n + '/' + names.length + '  ' + name
      if (!n) return '◻' + text
      return n === names.length ? paint.green('◼' + text) : paint.yellow('◩' + text)
    }
    if (group) return [
      ...title, bar + paint.gray('空格切换，回车保存，Esc 撤销'),
      row(0, count(group.names, '全选')),
      ...group.names.map((name, i) => {
        const item = selected.has(name) ? paint.green('◼ ' + name) : '◻ ' + name
        return row(i + 1, item + (hints.get(name) ? paint.gray(' · ' + hints.get(name)) : ''))
      })
    ]
    const divider = bar + '  ' + paint.gray('──────────────')
    const rows = groups.map((g, i) => row(i, count(g.names, g.label) +
      (g.description ? paint.gray('  · ' + g.description) : '')))
    rows.splice(last - 1, 0, divider)
    return [
      ...title, bar + paint.gray('空格切换整类，回车逐项选择') + '  ' + paint.yellow('取消已安装项将卸载'),
      ...rows, divider, row(last, '→ 完成选择（已选 ' + selected.size + ' 项）')
    ]
  }
  return { key, lines, save() { model.selected = selected } }
}

export async function pick(model, ask, back) {
  async function show(group) {
    const page = level(model, group)
    const finished = () => !group && model.cursor === model.groups.length
    const prompt = new Prompt({
      render() {
        if (this.state === 'cancel') return ''
        if (this.state === 'submit') {
          if (!finished()) return ''
          return [color.gray('│'), color.green('◇') + '  选择 skill',
            color.gray('│') + '  ' + color.dim('已选 ' + model.selected.size + ' 项')].join('\n')
        }
        return page.lines().join('\n')
      }
    })
    prompt.on('cursor', page.key)
    // Clack clears the previous frame but always appends a newline on close.
    const reuseLine = () => moveCursor(process.stdout, 0, -1)
    prompt.on('cancel', reuseLine)
    prompt.on('submit', () => { if (!finished()) reuseLine() })
    await ask(() => prompt.prompt())
    page.save()
  }
  while (true) {
    await show()
    const group = model.groups[model.cursor]
    if (!group) return [...model.selected]
    try { await show(group) }
    catch (error) { if (error !== back) throw error }
  }
}
