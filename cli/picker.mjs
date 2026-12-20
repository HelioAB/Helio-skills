import { join, relative } from 'node:path'
import { moveCursor } from 'node:readline'
import color from 'picocolors'
import { Prompt } from '@clack/core'
import * as ui from '@clack/prompts'
import { validSkillEntry } from './catalog.mjs'
import { hostTag, label } from './display.mjs'
import { updateCandidates } from './actions.mjs'
import { managed } from './state.mjs'

const samePath = (a, b) => Boolean(a && b && relative(a, b) === '')

export function selection(catalog, entries) {
  const groups = [...catalog.categories, { id: 'all', label: '全部 skill' }]
    .map(group => ({ ...group, names: catalog.select([group.id]) }))
  const entryHint = e => label(e) + (e.source?.branch ? ' · ' + e.source.branch : '')
  const hints = new Map(catalog.names.map(name =>
    [name, [...new Set(entries.filter(e => e.name === name).map(entryHint))].join(' / ')]))
  return { groups, selected: new Set(), hints, cursor: 0 }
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
    const active = group ? null : groups[cursor]
    const names = group ? (cursor ? [group.names[cursor - 1]] : group.names) : active?.names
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
    const allIdx = groups.findIndex(g => g.id === 'all')
    if (allIdx >= 0) rows.splice(allIdx, 0, divider)
    const done = '→ 完成选择（已选 ' + selected.size + ' 项）'
    return [
      ...title, bar + paint.gray('空格切换整类，回车逐项选择') + paint.yellow('  只处理勾选项，未勾选项保持原样'),
      ...rows, divider, row(last, done)
    ]
  }
  return {
    key, lines,
    save() {
      model.selected = selected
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

function normalizeBaseline(baseline, env) {
  if (baseline instanceof Map) return baseline
  const map = new Map(env.hosts.map(host => [host, new Map()]))
  for (const entry of baseline ?? []) {
    if (!map.has(entry.host)) map.set(entry.host, new Map())
    map.get(entry.host).set(entry.name, entry)
  }
  return map
}

function cloneDesired(desired) {
  const copy = new Map()
  for (const [host, byName] of desired) {
    const inner = new Map()
    for (const [name, state] of byName) {
      inner.set(name, { ...state })
    }
    copy.set(host, inner)
  }
  return copy
}

export function createManageModel(mainCatalog, baselineInput, env, sources, mainSource, options = {}) {
  const baseline = normalizeBaseline(baselineInput, env)
  const extraSet = new Set()
  for (const host of env.hosts) {
    const entries = baseline.get(host)
    if (!entries) continue
    for (const [name, entry] of entries) {
      if (managed(entry) && !mainCatalog.names.includes(name)) extraSet.add(name)
    }
  }
  const extraNames = [...extraSet].sort()
  const allNames = [...mainCatalog.names, ...extraNames]
  const groups = [
    ...mainCatalog.categories.map(g => ({ ...g, names: [...new Set(mainCatalog.select([g.id]))] })),
    { id: 'all', label: '全部 skill', names: [...allNames] }
  ]
  const readSources = options.readSources ?? (() => sources)
  const orderedSources = () => [...readSources()].sort(
    (a, b) => Number(b.branch === 'main') - Number(a.branch === 'main')
  )
  const hasSkill = options.hasSkill ?? ((wt, name) => validSkillEntry(wt.path, name))

  let desired = new Map()
  for (const host of env.hosts) {
    const byName = new Map()
    const baseHost = baseline.get(host)
    for (const name of allNames) {
      const entry = baseHost?.get(name)
      if (entry && managed(entry)) {
        byName.set(name, { installed: true, mode: entry.kind, source: entry.source, refresh: false })
      } else {
        byName.set(name, { installed: false, mode: null, source: null, refresh: false })
      }
    }
    desired.set(host, byName)
  }

  const mainHas = name => mainCatalog.names.includes(name) && hasSkill(mainSource, name)
  const validSourcesFor = name => orderedSources().filter(wt => hasSkill(wt, name))
  const installedHosts = name => env.hosts.filter(host => desired.get(host)?.get(name)?.installed)
  const missingHosts = name => env.hosts.filter(host => !desired.get(host)?.get(name)?.installed)
  const isSelected = name => installedHosts(name).length > 0
  const installStatus = name => {
    const count = installedHosts(name).length
    if (count === 0) return 'none'
    return count === env.hosts.length ? 'all' : 'partial'
  }
  const selectedCount = (names = allNames) => {
    let n = 0
    for (const name of new Set(names)) if (isSelected(name)) n++
    return n
  }

  function uncheckAll(name) {
    for (const host of env.hosts) {
      desired.get(host).set(name, { installed: false, mode: null, source: null, refresh: false })
    }
  }

  function fillWithSource(name, chosenSource) {
    const hostsToFill = installStatus(name) === 'none' ? env.hosts : missingHosts(name)
    for (const host of hostsToFill) {
      desired.get(host).set(name, { installed: true, mode: 'link', source: chosenSource, refresh: false })
    }
  }

  function toggleGroup(names) {
    const unique = [...new Set(names)]
    if (unique.every(isSelected)) {
      for (const name of unique) uncheckAll(name)
      return { action: 'unchecked', needsSource: [] }
    }
    const needsSource = []
    for (const name of unique) {
      if (isSelected(name)) continue
      if (mainHas(name)) fillWithSource(name, mainSource)
      else needsSource.push(name)
    }
    return { action: 'added', needsSource }
  }

  function toggleSkill(name) {
    const status = installStatus(name)
    if (status === 'all') {
      uncheckAll(name)
      return { action: 'unchecked' }
    }
    if (mainHas(name)) {
      fillWithSource(name, mainSource)
      return { action: status === 'none' ? 'added' : 'filled' }
    }
    return { action: 'needs-source', name, status, validSources: validSourcesFor(name) }
  }

  function skillSummary(name) {
    const status = installStatus(name)
    if (status === 'none') return null
    const hosts = installedHosts(name)
    const modeSet = new Set(hosts.map(h => desired.get(h).get(name).mode))
    const modeText = modeSet.size === 1
      ? (desired.get(hosts[0]).get(name).mode === 'link' ? '链接' : '独立副本')
      : '混合'
    const srcPaths = new Set(hosts.map(h => desired.get(h).get(name).source?.path || ''))
    const firstSource = desired.get(hosts[0]).get(name).source
    const sourceText = srcPaths.size === 1
      ? (firstSource?.branch || firstSource?.path || '')
      : '混合'
    const hostHint = status === 'partial'
      ? '仅 ' + hosts.map(h => hostTag(env, h)).join(', ')
      : ''
    return { status, modeText, sourceText, hostHint }
  }

  return {
    env,
    mainCatalog,
    mainSource,
    sources,
    orderedSources,
    baseline,
    allNames,
    extraNames,
    groups,
    get desired() { return desired },
    snapshot: () => cloneDesired(desired),
    restore: snap => { desired = cloneDesired(snap) },
    hasSkill,
    mainHas,
    validSourcesFor,
    installedHosts,
    missingHosts,
    isSelected,
    installStatus,
    selectedCount,
    uncheckAll,
    fillWithSource,
    toggleGroup,
    toggleSkill,
    skillSummary,
    cursor: 0,
    notice: ''
  }
}

export function buildManageItems(model) {
  const items = []
  for (const host of model.env.hosts) {
    const baseHost = model.baseline.get(host)
    for (const name of model.allNames) {
      const base = baseHost?.get(name) ?? { host, name, path: join(host, name), kind: 'missing' }
      const des = model.desired.get(host).get(name)
      const wasManaged = managed(base)
      if (!des.installed) {
        if (wasManaged) items.push({ host, name, installed: false, baseline: base })
        continue
      }
      const same = wasManaged &&
        base.kind === des.mode &&
        samePath(base.source?.path, des.source?.path) &&
        !des.refresh
      if (same) continue
      const isMain = samePath(des.source?.path, model.mainSource.path)
      const catalog = isMain && model.mainCatalog.names.includes(name)
        ? { mode: model.mainCatalog.mode, raw: model.mainCatalog.raw }
        : undefined
      items.push({
        host,
        name,
        installed: true,
        mode: des.mode,
        source: des.source,
        ...(des.refresh ? { refresh: true } : {}),
        ...(catalog ? { catalog } : {}),
        baseline: base
      })
    }
  }
  return items
}

export function manageLevel(model, group, initialCursor) {
  const { groups } = model
  const last = group ? group.names.length + 1 : groups.length
  let cursor = group ? (initialCursor ?? 0) : model.cursor

  function key(action) {
    if (action === 'down') {
      cursor = (cursor + 1) % (last + 1)
      model.notice = ''
    }
    if (action === 'up') {
      cursor = (cursor + last) % (last + 1)
      model.notice = ''
    }
    if (!group) model.cursor = cursor
    if (action !== 'space') return null
    model.notice = ''
    if (!group) {
      const active = groups[cursor]
      if (!active) return null
      const res = model.toggleGroup(active.names)
      if (res.needsSource.length) {
        model.notice = 'main 缺少 ' + res.needsSource.join(', ') + '，请进入分类后显式选择有效来源'
      }
      return res
    }
    if (cursor === 0) {
      const res = model.toggleGroup(group.names)
      if (res.needsSource.length) {
        model.notice = 'main 缺少 ' + res.needsSource.join(', ') + '，请对单项按空格或回车显式选择有效来源'
      }
      return res
    }
    if (cursor <= group.names.length) {
      const name = group.names[cursor - 1]
      const res = model.toggleSkill(name)
      if (res.action === 'needs-source' && !res.validSources.length) {
        model.notice = '没有包含 ' + name + ' 的有效来源分支，保留原项'
      }
      return res
    }
    return null
  }

  function lines(paint = color) {
    const bar = paint.cyan('│') + '  '
    const row = (i, text) => bar + (cursor === i ? paint.cyan('❯') + ' ' : '  ') + text
    const title = [paint.gray('│'), paint.cyan('◆') + '  ' + (group?.label ?? 'Manage · 选择 skill')]
    const divider = bar + '  ' + paint.gray('──────────────')
    function count(names, labelText) {
      const unique = [...new Set(names)]
      const n = model.selectedCount(unique)
      const text = ' ' + n + '/' + unique.length + '  ' + labelText
      if (!n) return '◻' + text
      return n === unique.length ? paint.green('◼' + text) : paint.yellow('◩' + text)
    }
    if (group) {
      const hint = bar + paint.gray('空格切换，回车打开详情，d 卸载单项，s 或「保存并返回」保存，Esc 撤销')
      const out = [...title, hint]
      if (model.notice) out.push(bar + paint.yellow(model.notice))
      out.push(row(0, count(group.names, '全选')))
      out.push(bar)
      for (let i = 0; i < group.names.length; i++) {
        const name = group.names[i]
        const info = model.skillSummary(name)
        if (!info) {
          out.push(row(i + 1, '◻ ' + name))
        } else {
          const suffix = [info.modeText, info.sourceText, info.hostHint].filter(Boolean).join(' · ')
          out.push(row(i + 1, paint.green('◼ ' + name) + '  ' + paint.gray(suffix)))
        }
      }
      out.push(divider)
      out.push(row(last, '← 保存并返回分类'))
      return out
    }
    const hint = bar + paint.gray('空格切换整类，回车进入分类，Esc 返回目录')
    const out = [...title, hint]
    if (model.notice) out.push(bar + paint.yellow(model.notice))
    const rows = groups.map((g, i) => row(i, count(g.names, g.label) +
      (g.description ? paint.gray('  · ' + g.description) : '')))
    const allIdx = groups.findIndex(g => g.id === 'all')
    if (allIdx >= 0) rows.splice(allIdx, 0, divider)
    const done = '→ 完成选择（已选 ' + model.selectedCount() + ' 项）'
    out.push(...rows, divider, row(last, done))
    return out
  }

  return {
    get cursor() { return cursor },
    set cursor(v) { cursor = v },
    last,
    key,
    lines
  }
}

export function manageDetail(model, name) {
  const status = model.installStatus(name)
  const hosts = model.installedHosts(name)

  let initialMode
  if (status === 'none') {
    initialMode = 'link'
  } else {
    const modeSet = new Set(hosts.map(h => model.desired.get(h).get(name).mode))
    initialMode = modeSet.size === 1 ? [...modeSet][0] : null
  }

  const sources = model.orderedSources()
  let initialSource
  if (status === 'none') {
    initialSource = model.mainHas(name) ? model.mainSource : null
  } else {
    const srcPaths = new Set(hosts.map(h => model.desired.get(h).get(name).source?.path || ''))
    if (srcPaths.size === 1) {
      const p = [...srcPaths][0]
      initialSource = sources.find(wt => samePath(wt.path, p)) ??
        model.desired.get(hosts[0]).get(name).source
    } else {
      initialSource = null
    }
  }

  const { stale, unknown } = updateCandidates(hosts.map(h => model.baseline.get(h)?.get(name)))
  const eligible = new Map(stale.map(e => [e.host, e.source.path]))
  const showRefresh = stale.length > 0
  const initialRefresh = stale.some(e => model.desired.get(e.host).get(name).refresh)

  let selectedMode = initialMode
  let selectedSource = initialSource
  let refreshRequested = initialRefresh
  let error = ''

  const items = [
    { kind: 'mode', value: 'link', label: '链接', disabled: false },
    { kind: 'mode', value: 'copy', label: '独立副本', disabled: false },
    ...sources.map(wt => {
      const valid = model.hasSkill(wt, name)
      return {
        kind: 'source',
        value: wt,
        label: wt.branch || wt.path,
        disabled: !valid,
        reason: valid ? '' : '缺少该 skill'
      }
    }),
    ...(showRefresh ? [{ kind: 'refresh', value: 'refresh', label: '更新副本', disabled: false }] : []),
    { kind: 'save', value: 'save', label: '→ 保存并返回', disabled: false }
  ]

  const enabledIndices = items.map((item, i) => item.disabled ? -1 : i).filter(i => i >= 0)
  let cursor = enabledIndices[0] ?? 0

  function move(dir) {
    const pos = enabledIndices.indexOf(cursor)
    if (pos < 0) {
      cursor = enabledIndices[0] ?? 0
      return
    }
    const next = (pos + (dir === 'down' ? 1 : enabledIndices.length - 1)) % enabledIndices.length
    cursor = enabledIndices[next]
  }

  function hasChanges() {
    const modeChanged = selectedMode !== null && selectedMode !== initialMode
    const sourceChanged = selectedSource !== null && (!initialSource || !samePath(selectedSource.path, initialSource.path))
    const refreshChanged = showRefresh && refreshRequested !== initialRefresh
    return { modeChanged, sourceChanged, refreshChanged, any: modeChanged || sourceChanged || refreshChanged }
  }

  function selectCurrent() {
    const item = items[cursor]
    if (!item || item.disabled) return { action: 'noop' }
    error = ''
    if (item.kind === 'mode') {
      selectedMode = item.value
      return { action: 'selected', kind: 'mode', value: item.value }
    }
    if (item.kind === 'source') {
      selectedSource = item.value
      return { action: 'selected', kind: 'source', value: item.value }
    }
    if (item.kind === 'refresh') {
      refreshRequested = !refreshRequested
      return { action: 'selected', kind: 'refresh', value: refreshRequested }
    }
    if (item.kind === 'save') {
      return save()
    }
    return { action: 'noop' }
  }

  function key(action) {
    if (action === 'down' || action === 'up') {
      move(action)
      return { action: 'moved' }
    }
    if (action === 'space') {
      return selectCurrent()
    }
    return null
  }

  function save() {
    error = ''
    const diff = hasChanges()
    if (!diff.any) return { action: 'saved', saved: true, changed: false }
    if (status === 'none') {
      const finalMode = selectedMode ?? 'link'
      const finalSource = selectedSource ?? (model.mainHas(name) ? model.mainSource : null)
      if (!finalSource) {
        error = '请先选择一个有效的来源分支'
        return { action: 'error', saved: false, error }
      }
      for (const host of model.env.hosts) {
        model.desired.get(host).set(name, {
          installed: true,
          mode: finalMode,
          source: finalSource,
          refresh: false
        })
      }
      return { action: 'saved', saved: true, changed: true }
    }
    for (const host of hosts) {
      const cur = model.desired.get(host).get(name)
      const nextMode = diff.modeChanged ? selectedMode : cur.mode
      const nextSource = diff.sourceChanged ? selectedSource : cur.source
      const nextRefresh = nextMode === 'copy' && samePath(eligible.get(host), nextSource?.path) &&
        (diff.refreshChanged ? refreshRequested : cur.refresh)
      model.desired.get(host).set(name, {
        installed: true,
        mode: nextMode,
        source: nextSource,
        refresh: nextRefresh
      })
    }
    return { action: 'saved', saved: true, changed: true }
  }

  function lines(paint = color) {
    const bar = paint.cyan('│') + '  '
    const row = (i, text) => bar + (cursor === i ? paint.cyan('❯') + ' ' : '  ') + text
    const statusText = status === 'none'
      ? '未安装'
      : status === 'partial'
        ? '部分安装 · 仅 ' + hosts.map(h => hostTag(model.env, h)).join(', ')
        : '已安装'
    const out = [
      paint.gray('│'),
      paint.cyan('◆') + '  ' + name + '  ' + paint.gray(statusText),
      bar + paint.gray('↑↓ 移动，空格选择，s 或「保存并返回」保存，Esc 放弃'),
      bar + paint.gray('安装方式' + (status !== 'none' && initialMode === null && selectedMode === null ? '（当前混合）' : ''))
    ]
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      if (item.kind === 'mode') {
        const active = selectedMode === item.value
        const radio = active ? paint.green('● ' + item.label) : '○ ' + item.label
        out.push(row(i, radio))
      }
    }
    out.push(bar)
    out.push(bar + paint.gray('Skill 来源 worktree' + (status !== 'none' && initialSource === null && selectedSource === null ? '（当前混合）' : '')))
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      if (item.kind === 'source') {
        if (item.disabled) {
          out.push(row(i, paint.gray('× ' + item.label + '（' + item.reason + '）')))
        } else {
          const active = Boolean(selectedSource && samePath(selectedSource.path, item.value.path))
          const radio = active ? paint.green('● ' + item.label) : '○ ' + item.label
          out.push(row(i, radio))
        }
      }
    }
    for (const entry of unknown) out.push(bar + paint.yellow(hostTag(model.env, entry.host) + ' · 版本未知，跳过更新'))
    if (showRefresh) {
      out.push(bar)
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (item.kind === 'refresh') {
          const mark = refreshRequested ? paint.green('◼ ' + item.label) : '◻ ' + item.label
          out.push(row(i, mark))
        }
      }
    }
    out.push(bar)
    const saveIdx = items.length - 1
    out.push(row(saveIdx, items[saveIdx].label))
    if (error) out.push(bar + paint.red(error))
    return out
  }

  return {
    items,
    get cursor() { return cursor },
    get selectedMode() { return selectedMode },
    get selectedSource() { return selectedSource },
    get error() { return error },
    hasChanges,
    key,
    selectCurrent,
    save,
    lines
  }
}

export async function pickManage(model, ask, back) {
  const reuseLine = () => moveCursor(process.stdout, 0, -1)

  async function pickExplicitSource(name, validSources) {
    if (!validSources.length) return null
    try {
      return await ask(() => ui.select({
        message: `main 缺少 ${name}，请显式选择有效来源分支`,
        options: validSources.map(wt => ({ value: wt, label: wt.branch }))
      }))
    } catch (error) {
      if (error === back) return null
      throw error
    }
  }

  async function showDetail(name) {
    const detail = manageDetail(model, name)
    while (true) {
      let submittedBy = 'enter'
      const prompt = new Prompt({
        render() {
          if (this.state === 'cancel' || this.state === 'submit') return ''
          return detail.lines().join('\n')
        }
      })
      prompt.on('cursor', action => {
        if (action === 'space') {
          const res = detail.selectCurrent()
          if (res?.action === 'saved') {
            submittedBy = 'saved'
            prompt.state = 'submit'
          }
          return
        }
        detail.key(action)
      })
      prompt.on('key', ch => {
        if (ch === 's') {
          const res = detail.save()
          if (res.saved) {
            submittedBy = 'saved'
            prompt.state = 'submit'
          }
        }
      })
      prompt.on('cancel', reuseLine)
      prompt.on('submit', reuseLine)
      try {
        await ask(() => prompt.prompt())
      } catch (error) {
        if (error === back) return
        throw error
      }
      if (submittedBy === 'saved') return
      const res = detail.selectCurrent()
      if (res?.action === 'saved') return
    }
  }

  async function showCategory(group) {
    const snap = model.snapshot()
    let cursor = 0
    while (true) {
      const page = manageLevel(model, group, cursor)
      let pending = null
      const prompt = new Prompt({
        render() {
          if (this.state === 'cancel' || this.state === 'submit') return ''
          return page.lines().join('\n')
        }
      })
      prompt.on('cursor', action => {
        const res = page.key(action)
        if (res?.action === 'needs-source' && res.validSources.length) {
          pending = { type: 'pick-source', name: res.name, validSources: res.validSources }
          prompt.state = 'submit'
        }
      })
      prompt.on('key', ch => {
        if (ch === 'd' && page.cursor > 0 && page.cursor < page.last) {
          model.uncheckAll(group.names[page.cursor - 1])
          model.notice = ''
        }
        if (ch === 's') {
          pending = { type: 'save-return' }
          prompt.state = 'submit'
        }
      })
      prompt.on('cancel', reuseLine)
      prompt.on('submit', reuseLine)
      try {
        await ask(() => prompt.prompt())
      } catch (error) {
        if (error === back) {
          model.restore(snap)
          model.notice = ''
          return
        }
        throw error
      }
      cursor = page.cursor
      if (pending?.type === 'save-return') {
        model.notice = ''
        return
      }
      if (pending?.type === 'pick-source') {
        const chosen = await pickExplicitSource(pending.name, pending.validSources)
        if (chosen) model.fillWithSource(pending.name, chosen)
        continue
      }
      if (cursor === page.last) {
        model.notice = ''
        return
      }
      if (cursor >= 1 && cursor <= group.names.length) {
        await showDetail(group.names[cursor - 1])
      }
    }
  }

  async function showTop() {
    const page = manageLevel(model)
    const finished = () => model.cursor === model.groups.length
    const prompt = new Prompt({
      render() {
        if (this.state === 'cancel') return ''
        if (this.state === 'submit') {
          if (!finished()) return ''
          return [color.gray('│'), color.green('◇') + '  Manage · 选择 skill',
            color.gray('│') + '  ' + color.dim('已选 ' + model.selectedCount() + ' 项')].join('\n')
        }
        return page.lines().join('\n')
      }
    })
    prompt.on('cursor', page.key)
    prompt.on('cancel', reuseLine)
    prompt.on('submit', () => { if (!finished()) reuseLine() })
    await ask(() => prompt.prompt())
  }

  while (true) {
    await showTop()
    const group = model.groups[model.cursor]
    if (!group) return buildManageItems(model)
    await showCategory(group)
  }
}
