import { resolve } from 'node:path'
import color from 'picocolors'
import * as ui from '@clack/prompts'
import { updateRequests } from './actions.mjs'
import { loadCatalog } from './catalog.mjs'
import { label, short } from './display.mjs'
import { requireMainWorktree, worktrees } from './git.mjs'
import { createManageModel, pick, pickManage, selection } from './picker.mjs'
import { defaults, scan, scanBaseline, stat, target } from './state.mjs'
import { execute, prepare, switchSources } from './sync.mjs'

const back = Symbol('back')
const readSources = () => worktrees(undefined, { strict: true })
const option = (value, label = value, hint) => ({ value, label, hint })
const modes = { link: '链接', copy: '独立副本', remove: '卸载', update: '更新副本' }
const ops = {
  add: '新增',
  convert: '转换',
  switch: '切换',
  'convert-switch': '转换并切换',
  overwrite: '覆盖',
  update: '更新副本',
  remove: '卸载'
}

export function defaultInteractiveHosts(root = process.cwd()) {
  const initial = ['.agents/skills']
  if (stat(resolve(root, '.claude/skills'))?.isDirectory()) initial.push('.claude/skills')
  return initial
}

async function ask(prompt) {
  let interrupted = false
  const keypress = (_, key) => { if (key?.ctrl && key.name === 'c') interrupted = true }
  process.stdin.prependListener('keypress', keypress)
  try {
    const result = await prompt()
    if (!ui.isCancel(result)) return result
    if (interrupted) process.exit(130)
    throw back
  } finally {
    process.stdin.off('keypress', keypress)
  }
}

const select = (message, ...options) => ask(() => ui.select({ message, options }))
const multi = (message, options, initialValues = [], required = false) =>
  ask(() => ui.multiselect({ message: message + '（空格切换，回车继续）', options, initialValues, required }))
const confirm = message => ask(() => ui.confirm({ message, initialValue: false, active: '是', inactive: '否' }))

export function preview(plan) {
  const { env, byHost } = plan
  const lines = []
  for (const group of byHost) {
    for (const entry of group.changes) {
      const opText = ops[entry.op] ?? modes[entry.mode] ?? entry.mode
      const from = entry.kind === 'missing' ? '' : label(entry) + ' → '
      const to = entry.mode === 'remove'
        ? modes.remove
        : entry.mode === 'update'
          ? modes.update
          : modes[entry.toMode ?? entry.mode]
      const fromSrc = entry.fromSource?.branch || entry.source?.branch || ''
      const toSrc = entry.toSource?.branch || entry.targetSource?.branch || ''
      let srcNote = ''
      if (entry.mode === 'remove' && fromSrc) srcNote = '（' + fromSrc + '）'
      else if (toSrc) srcNote = '（' + (fromSrc && fromSrc !== toSrc ? fromSrc + ' → ' + toSrc : toSrc) + '）'
      lines.push(short(env, entry.host) + ' · ' + opText + ' · ' + from + to + srcNote + '  ' + entry.name)
    }
  }
  return lines.join('\n')
}

export async function reviewPlan(env, items, options = {}) {
  const { extraWarnings = [], prepareOptions } = options
  const plan = prepare(env, items, prepareOptions)
  for (const entry of plan.conflicts) {
    const detail = entry.reason ? '（' + entry.reason + '）' : ''
    ui.log.warn('保留' + label(entry) + ' · ' + short(env, entry.path) + detail)
  }
  if (!plan.changes.length) {
    if (plan.mirror) ui.log.info(plan.conflicts.length ? '存在冲突，未同步' : '两个目录的托管项一致，无需同步')
    else ui.log.info('没有变更')
    return false
  }
  ui.log.info('宿主目录 · ' + env.hosts.map(h => short(env, h)).join('  ') + '\n' + preview(plan))
  if (plan.mirror) {
    ui.log.info('仅本次从 .agents/skills 同步到 .claude/skills，源目录保持不变')
    if (!plan.mirror.count) ui.log.warn('源目录没有托管项，将全部卸载 .claude/skills 中的 ' + plan.changes.length + ' 个托管项')
  }
  for (const msg of extraWarnings) ui.log.warn(msg)
  if (plan.copies) {
    ui.log.warn('将删除、转换或覆盖 ' + plan.copies + ' 个独立副本，本地修改会丢失（即使版本为最新）')
  }
  if (plan.changes.some(e => e.toMode === 'link' || e.mode === 'link'))
    ui.log.info('通过链接编辑会直接修改来源 worktree 中的源文件')
  if (plan.changes.some(e => e.kind === 'link' && e.mode === 'remove'))
    ui.log.info('卸载链接只删除入口')
  if (!await confirm('执行以上操作？')) {
    ui.log.info('已取消，未写入')
    return false
  }
  execute(plan, () => {})
  ui.log.success('已处理 ' + plan.changes.length + ' 个安装项')
  return true
}

async function run(action) {
  let hosts, custom, env, model, hostKey, items, selectedSource

  async function hostStep() {
    const hostOptions = [
      ...defaults.map(path => option(path)),
      option('custom', '自定义目录'),
      ...(action === 'manage' ? [option('mirror', '将 .agents/skills 同步到 .claude/skills')] : [])
    ]
    hosts = await multi('选择存放 skill 的目录', hostOptions, hosts ?? defaultInteractiveHosts(), true)
    if (hosts.includes('mirror')) {
      hosts = hosts.filter(h => h !== 'mirror')
      return mirrorStep
    }
    return hosts.includes('custom') ? customStep : inspectStep
  }

  async function mirrorStep() {
    await reviewPlan(target({}), [], { prepareOptions: { mirror: true } })
  }

  async function customStep() {
    custom = (await ask(() => ui.text({
      message: '输入项目内的绝对路径或相对目录', initialValue: custom,
      validate: value => value?.trim() ? undefined : '请输入路径'
    }))).trim()
    return inspectStep
  }

  async function inspectStep() {
    env = target({ target: process.cwd(), host: hosts.map(h => h === 'custom' ? custom : h) })
    if (action === 'update') {
      items = updateRequests(env, msg => ui.log.warn(msg))
      if (!items.length) return ui.log.info('没有可更新的独立副本')
      return reviewStep
    }
    if (action === 'install') return worktreeStep
    return manageStep
  }

  async function manageStep() {
    const sources = worktrees()
    const mainSource = requireMainWorktree(sources)
    const mainCatalog = loadCatalog(mainSource.path)
    const key = JSON.stringify([...env.hosts].sort())
    if (key !== hostKey) {
      const baseline = scanBaseline(env, sources)
      model = createManageModel(mainCatalog, baseline, env, sources, mainSource, { readSources })
      hostKey = key
    }
    items = await pickManage(model, ask, back)
    return reviewStep
  }

  async function worktreeStep() {
    const sources = readSources()
    if (!sources.length) return ui.log.warn('未发现可用的来源 worktree')
    selectedSource = await select('选择来源 worktree',
      ...sources.map(wt => option(wt, wt.branch)))
    return worktreePickStep
  }

  async function worktreePickStep() {
    const catalog = loadCatalog(selectedSource.path, { allowLegacyFlat: true })
    const entries = scan(env)
    const selected = await pick(selection(catalog, entries), ask, back)
    if (!selected.length) return ui.log.info('未选择任何操作')
    items = switchSources(env, entries, selected, selectedSource, catalog)
    return reviewStep
  }

  async function reviewStep() {
    await reviewPlan(env, items)
  }

  // Only push steps that actually showed a prompt.
  const history = []
  let step = hostStep
  while (step) {
    const current = step
    try {
      step = await current()
      if (current !== inspectStep) history.push(current)
    } catch (error) {
      if (error !== back) throw error
      step = history.pop()
      if ((current === manageStep || current === worktreeStep) && step === customStep) step = history.pop()
    }
  }
}

export async function wizard() {
  ui.intro('Helio Skills · ↑↓ 选择，Esc 返回上一步，Ctrl+C 退出')
  console.log(color.gray('│  目标项目 · ' + process.cwd()))
  while (true) {
    try {
      const action = await select('选择操作',
        option('manage', 'Manage: skill状态', '逐项查看和调整安装方式与来源，一次确认'),
        option('install', 'Install: 来自worktree', '从选定分支批量安装或切换来源，未勾选项保持原样'),
        option('update', 'Update: 副本skill', '批量刷新所选目录中的可更新独立副本'),
        option('exit', '退出'))
      if (action === 'exit') break
      await run(action)
    } catch (error) {
      if (error === back) break
      ui.log.error(error.message)
    }
  }
  ui.outro('已退出')
}
