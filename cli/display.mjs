import { relative, isAbsolute, sep } from 'node:path'
import color from 'picocolors'
import { freshness } from './git.mjs'
import { scan, stat } from './state.mjs'

const kinds = { link: '链接', 'external-link': '外部链接', 'broken-link': '断链',
  unmanaged: '非托管目录', file: '同名文件', missing: '未安装' }
const versions = { 'up-to-date': '最新', outdated: '可更新', unknown: '版本未知' }

export function formatSource(src) {
  if (!src) return ''
  return src.branch ? `${src.branch} (${src.path})` : src.path
}

export function label(entry) {
  return entry.marker ? '独立副本 · ' + versions[freshness(entry)] : kinds[entry.kind]
}

export function short(env, path) {
  const rel = relative(env.root, path)
  return isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep) ? path : rel || '.'
}

export function hostTag(env, host) {
  const rel = short(env, host).replace(/\\/g, '/')
  const compact = rel === '.agents/skills' ? '.agents'
    : rel === '.claude/skills' ? '.claude'
    : rel
  if (compact === rel) return rel
  const collision = env.hosts.some(other => other !== host && short(env, other).replace(/\\/g, '/') === compact)
  return collision ? rel : compact
}

export function summary(env) {
  const entries = scan(env)
  const sections = new Map()
  for (const host of env.hosts) {
    const groups = new Map()
    for (const entry of entries) {
      if (entry.host !== host || entry.kind === 'file') continue
      const key = entry.source ? label(entry) + ' · ' + formatSource(entry.source) : label(entry)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(entry.name)
    }
    const lines = [...groups].map(([key, names]) => {
      const paint = key === '链接' || key.startsWith('链接 · ') || key.startsWith('独立副本 · 最新') ? color.green : color.yellow
      return paint(key) + '  ' + names.map(name => color.bold(name)).join('  ')
    })
    const body = lines.join('\n') || (stat(host) ? '未发现 skill 目录或链接' : '目录不存在')
    if (!sections.has(body)) sections.set(body, [])
    sections.get(body).push(short(env, host))
  }
  return [...sections].map(([body, hosts]) => color.cyan(hosts.join('  ·  ')) + '\n' + body).join('\n\n')
}
