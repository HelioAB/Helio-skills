import color from 'picocolors'
import { relative } from 'node:path'
import { pick, selection } from './picker.mjs'
import * as ui from '@clack/prompts'
import { warning, outdated } from './actions.mjs'
import { loadCatalog } from './catalog.mjs'
import { label, short, summary } from './display.mjs'
import { worktrees } from './git.mjs'
import { locations } from './ignore.mjs'
import { defaults, scan, target } from './state.mjs'
import { desired, switchLinks, prepare, execute } from './sync.mjs'

const back = Symbol('back')
const option = (value, label = value, hint) => ({ value, label, hint })
const modes = { link: '链接', copy: '独立副本', remove: '卸载', update: '更新副本' }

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

export function preview({ env, changes, edits }) {
  const groups = new Map()
  for (const entry of changes) {
    const { host, name, mode } = entry
    const from = entry.kind === 'missing' ? '' : label(entry) + ' → '
    const fromSrc = entry.source?.branch || ''
    const toSrc = entry.targetSource?.branch || ''
    let srcNote = ''
    if (mode === 'remove' && fromSrc) srcNote = '（' + fromSrc + '）'
    else if (toSrc) srcNote = '（' + (fromSrc && fromSrc !== toSrc ? fromSrc + ' → ' + toSrc : toSrc) + '）'
    const key = short(env, host) + ' · ' + from + modes[mode] + srcNote
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(name)
  }
  const lines = [...groups].map(([key, names]) => key + '  ' + names.join('  '))
  for (const edit of edits) lines.push('同步 Git 忽略规则 · ' + relative(env.root, edit.file))
  return lines.join('\n')
}

async function run(action, catalog) {
  let hosts, custom, env, entries, choices, model, hostKey, selected, changes, ignore, selectedSource, skippedCopies = []
  async function hostStep() {
    hosts = await multi('选择存放 skill 的目录', [
      ...defaults.map(path => option(path)), option('custom', '自定义目录')
    ], hosts ?? defaults.slice(), true)
    return hosts.includes('custom') ? customStep : inspectStep
  }
  async function customStep() {
    custom = (await ask(() => ui.text({
      message: '输入项目内的绝对路径或相对目录', initialValue: custom,
      validate: value => value?.trim() ? undefined : '请输入路径'
    }))).trim()
    return inspectStep
  }
  async function inspectStep() {
    env = target({ host: hosts.map(h => h === 'custom' ? custom : h) })
    if (action === 'status') return ui.log.info(summary(env))
    if (action === 'update') {
      changes = outdated(env, catalog).map(e => ({ ...e, mode: 'update' }))
      if (!changes.length) return ui.log.info('没有可更新的独立副本')
      ignore = 'skip'
      return review
    }
    if (action === 'worktree') return worktreeStep
    entries = scan(env)
    const key = JSON.stringify([...env.hosts].sort())
    if (key !== hostKey) model = selection(catalog, entries, env)
    hostKey = key
    selected = await pick(model, ask, back)
    return selected.length ? modeStep : plan('link')
  }
  async function worktreeStep() {
    const sources = worktrees()
    if (!sources.length) return ui.log.warn('未发现可用的来源 worktree')
    selectedSource = await select('选择来源 worktree',
      ...sources.map(wt => option(wt, (wt.branch || '(无分支)') + '  ' + wt.path)))
    return worktreePickStep
  }
  async function worktreePickStep() {
    entries = scan(env)
    const sourceCatalog = loadCatalog(selectedSource.path)
    const key = JSON.stringify([selectedSource.path, ...env.hosts].sort())
    if (key !== hostKey) {
      model = selection(sourceCatalog, entries, env, {
        preselect: false,
        notice: '只处理勾选项，未勾选项保持原样',
        includeExtras: false
      })
    }
    hostKey = key
    selected = await pick(model, ask, back)
    if (!selected.length) return ui.log.info('未选择任何操作')
    const switched = switchLinks(env, entries, selected, selectedSource, sourceCatalog.mode)
    changes = switched.requests
    skippedCopies = switched.skippedCopies
    return chooseNext()
  }
  async function modeStep() {
    const mode = await select('选择安装方式',
      option('link', '链接 · 编辑会直接修改源仓库，源更新立即生效'),
      option('copy', '独立副本 · 编辑只影响目标目录，需手动更新'))
    return plan(mode)
  }
  function plan(mode) {
    skippedCopies = []
    choices = desired(env, catalog, entries, selected, mode, [...model.keptExtras])
    if (choices.conversions) return scopeStep
    changes = choices.additionsOnly
    return chooseNext()
  }
  async function scopeStep() {
    const scope = await select('安装方式应用范围',
      option('additionsOnly', '仅新增项 · 保留已有安装方式'),
      option('all', '统一所有勾选项 · 转换 ' + choices.conversions + ' 项'))
    changes = choices[scope]
    return chooseNext()
  }
  function chooseNext() {
    if (!changes.length && !skippedCopies.length) return ui.log.info('未选择任何操作')
    ignore = 'skip'
    return locations(env) && changes.length ? ignoreStep : review
  }
  async function ignoreStep() {
    ignore = await select('Git 如何忽略安装路径？',
      option('exclude', '仅本地 · .git/info/exclude'), option('gitignore', '项目共享 · .gitignore'),
      option('skip', '跳过'))
    return review
  }
  async function review() {
    const plan = prepare(env, changes, ignore)
    for (const entry of skippedCopies) ui.log.warn('保留独立副本（暂不转为链接） · ' + short(env, entry.path))
    for (const entry of plan.conflicts) ui.log.warn('保留' + label(entry) + ' · ' + short(env, entry.path))
    if (!plan.changes.length && !plan.edits.length) return ui.log.info('没有变更')
    ui.log.info('宿主目录 · ' + env.hosts.map(h => short(env, h)).join('  ') + '\n' + preview(plan))
    if (plan.copies) ui.log.warn(warning(plan))
    if (plan.changes.some(e => e.mode === 'link'))
      ui.log.info('通过链接编辑会直接修改来源 worktree 中的源文件')
    if (plan.changes.some(e => e.kind === 'link' && e.mode === 'remove'))
      ui.log.info('卸载链接只删除入口')
    if (!await confirm('执行以上操作？')) return ui.log.info('已取消，未写入')
    execute(plan, () => {})
    ui.log.success('已处理 ' + plan.changes.length + ' 个安装项，更新 ' + plan.edits.length + ' 个忽略文件')
  }

  // Only push steps that actually showed a prompt.
  const history = []
  let step = hostStep
  while (step) {
    const current = step
    try {
      step = await current()
      if (current !== inspectStep || action === 'sync') history.push(current)
    } catch (error) {
      if (error !== back) throw error
      step = history.pop()
      if (current === inspectStep && step === customStep) step = history.pop()
      if (current === worktreeStep && step === customStep) step = history.pop()
    }
  }
}

export async function wizard(catalog) {
  ui.intro('Helio Skills · ↑↓ 选择，Esc 返回上一步，Ctrl+C 退出')
  console.log(color.gray('│  目标项目 · ' + process.cwd()))
  while (true) {
    try {
      const action = await select('选择操作',
        option('status', '查看状态', '只读，查看已安装的 skill 和可用更新'),
        option('sync', '安装或调整 skill', '勾选安装，取消勾选卸载，执行前可预览'),
        option('update', '更新独立副本', '用源仓库内容覆盖过期副本'),
        option('worktree', '从 worktree 安装或切换', '按选定分支新增或切换链接，未勾选项保持原样'),
        option('exit', '退出'))
      if (action === 'exit') break
      await run(action, catalog)
    } catch (error) {
      if (error === back) break
      ui.log.error(error.message)
    }
  }
  ui.outro('已退出')
}
