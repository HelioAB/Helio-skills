import { freshness } from './git.mjs'
import { scan } from './state.mjs'
import { prepare, execute } from './sync.mjs'

export async function confirm(message) {
  if (!process.stdin.isTTY) return false
  const ui = await import('@clack/prompts')
  return answer(await ui.confirm({ message, initialValue: false, active: '是', inactive: '否' }))
}

export function answer(value) {
  if (typeof value === 'symbol') {
    console.log('已取消')
    process.exit(130)
  }
  return value
}

export function updateCandidates(entries) {
  const stale = [], unknown = []
  for (const entry of entries) {
    if (entry?.kind !== 'copy') continue
    const version = freshness(entry)
    if (version === 'outdated') stale.push(entry)
    if (version === 'unknown') unknown.push(entry)
  }
  return { stale, unknown }
}

export function updateRequests(env, warn = console.log) {
  const { stale, unknown } = updateCandidates(scan(env))
  for (const entry of unknown) warn('版本未知，跳过 ' + entry.path)
  return stale.map(baseline => ({
    host: baseline.host, name: baseline.name, baseline, mode: 'update'
  }))
}

export async function update(env, yes) {
  const requests = updateRequests(env)
  if (!requests.length) return console.log('没有过期副本')
  await apply(env, requests, yes)
}

export function warning(plan) {
  return plan.copies ? '将删除或覆盖 ' + plan.copies + ' 个独立副本，本地修改会丢失（包括显示为最新的副本）' : ''
}

export async function apply(env, requests, yes) {
  const plan = prepare(env, requests)
  for (const entry of plan.conflicts) {
    console.error('保留非托管项', entry.path)
    process.exitCode = 1
  }
  if (!plan.changes.length) return console.log('没有变更')
  const protect = plan.changes.some(e => e.kind === 'copy' && e.mode !== 'update')
  if (plan.copies) console.log(warning(plan))
  if (!yes || protect) {
    for (const item of plan.changes) console.log(item.mode, item.path)
    if (!await confirm('执行以上操作？')) {
      if (!process.stdin.isTTY) throw Error('保留副本，请在终端确认')
      return
    }
  }
  execute(plan)
}
