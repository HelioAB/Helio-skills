import { moveCursor } from 'node:readline'
import color from 'picocolors'
import { Prompt } from '@clack/core'
import { formatSource, label, short } from './display.mjs'
import { managed } from './state.mjs'

export function selection(catalog, entries, env, options = {}) {
  const { preselect = true, notice = '取消已安装项将卸载', includeExtras = true } = options
  const groups = [...catalog.categories, { id: 'all', label: '全部 skill' }]
    .map(group => ({ ...group, names: catalog.select([group.id]) }))
  const selected = preselect
    ? new Set(entries.filter(e => managed(e) && catalog.names.includes(e.name)).map(e => e.name))
    : new Set()
  const entryHint = e => label(e) + (e.source?.branch ? ' · ' + e.source.branch : '')
  const hints = new Map(catalog.names.map(name =>
    [name, [...new Set(entries.filter(e => e.name === name).map(entryHint))].join(' / ')]))
  const extraEntries = includeExtras
    ? entries.filter(e => managed(e) && !catalog.names.includes(e.name))
    : []
  const extraNames = [...new Set(extraEntries.map(e => e.name))]
  const keptExtras = new Set(extraNames)
  if (extraNames.length) {
    groups.push({
      id: 'extra', label: '当前清单外已安装', description: '仅保留或卸载，不计入分类统计',
      extra: true, names: extraNames
    })
    for (const name of extraNames) {
      const items = extraEntries.filter(e => e.name === name).map(e => {
        const host = e.host ? (env ? short(env, e.host) : e.host) : ''
        const src = e.source ? formatSource(e.source) : ''
        return [host, label(e), src].filter(Boolean).join(' · ')
      })
      hints.set(name, [...new Set(items)].join(' / '))
    }
  }
  return { groups, selected, keptExtras, extraNames, hints, notice, cursor: 0 }
}

// Each visit to a category edits a private selection until Enter.
export function level(model, group) {
  const { groups, hints } = model
  const target = group?.extra ? model.keptExtras : model.selected
  const selected = group ? new Set(target) : model.selected
  let cursor = group ? 0 : model.cursor
  const last = group ? group.names.length : groups.length
  function key(action) {
    if (action === 'down') cursor = (cursor + 1) % (last + 1)
    if (action === 'up') cursor = (cursor + last) % (last + 1)
    if (!group) model.cursor = cursor
    if (action !== 'space') return
    const active = group ? null : groups[cursor]
    const set = active?.extra ? model.keptExtras : selected
    const names = group ? (cursor ? [group.names[cursor - 1]] : group.names) : active?.names
    if (!names) return
    const remove = names.every(name => set.has(name))
    for (const name of names) remove ? set.delete(name) : set.add(name)
  }
  function lines(paint = color) {
    const bar = paint.cyan('│') + '  '
    const row = (i, text) => bar + (cursor === i ? paint.cyan('❯') + ' ' : '  ') + text
    const title = [paint.gray('│'), paint.cyan('◆') + '  ' + (group?.label ?? '选择 skill')]
    function count(names, name, set = selected) {
      const n = names.filter(item => set.has(item)).length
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
    const rows = groups.map((g, i) => row(i, count(g.names, g.label, g.extra ? model.keptExtras : selected) +
      (g.description ? paint.gray('  · ' + g.description) : '')))
    const allIdx = groups.findIndex(g => g.id === 'all')
    if (allIdx >= 0) rows.splice(allIdx, 0, divider)
    const done = model.extraNames.length
      ? '→ 完成选择（已选 ' + selected.size + ' 项，保留清单外 ' + model.keptExtras.size + '/' + model.extraNames.length + ' 项）'
      : '→ 完成选择（已选 ' + selected.size + ' 项）'
    return [
      ...title, bar + paint.gray('空格切换整类，回车逐项选择') + (model.notice ? '  ' + paint.yellow(model.notice) : ''),
      ...rows, divider, row(last, done)
    ]
  }
  return {
    key, lines,
    save() {
      if (group?.extra) model.keptExtras = selected
      else model.selected = selected
    }
  }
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
