import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, readlinkSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { defaults, managed, origin, scanHostReliable, stat } from './state.mjs'

// Compare names, types and bytes, including the original marker. Never follow nested links.
function contents(path) {
  const info = stat(path)
  if (info.isSymbolicLink()) return ['link', readlinkSync(path)]
  if (info.isFile()) return ['file', createHash('sha256').update(readFileSync(path)).digest('hex')]
  if (!info.isDirectory()) throw Error('无法同步特殊文件 ' + path)
  return ['dir', readdirSync(path).sort().map(name => [name, contents(join(path, name))])]
}

function snapshot(host, sources, required) {
  if (!required && !stat(host)) return { entries: new Map() }
  const entries = new Map()
  const info = statSync(host)
  for (const entry of scanHostReliable(host, sources)) {
    entries.set(entry.name, { entry, data: entry.kind === 'copy' ? contents(entry.path) : undefined })
  }
  return { identity: [info.dev, info.ino, info.ctimeMs], entries }
}

export function mirrorInputs(env, sources) {
  const [from, host] = env.hosts
  if (env.hosts.length !== 2 || defaults.some((path, i) => resolve(env.root, path) !== env.hosts[i]))
    throw Error('仅允许从 .agents/skills 同步到 .claude/skills')
  if (!sources.length) throw Error('无法可靠识别来源 worktree')
  const source = snapshot(from, sources, true)
  const target = snapshot(host, sources, false)
  const items = []
  for (const [name, { entry, data }] of source.entries) {
    if (!managed(entry)) continue
    const dest = target.entries.get(name)
    const item = { host, name, installed: true, mode: entry.kind, source: entry.source,
      baseline: dest?.entry ?? { host, name, path: join(host, name), kind: 'missing' } }
    if (entry.kind === 'copy') {
      item.copyFrom = { path: entry.path, differs: !isDeepStrictEqual(data, dest?.data) }
    } else if (dest?.entry.kind === 'link') {
      item.relink = dest.entry.linkTarget !== origin(name, entry.source.path)
    }
    items.push(item)
  }
  const count = items.length
  for (const [name, { entry }] of target.entries) {
    if (managed(entry) && !managed(source.entries.get(name)?.entry ?? {}))
      items.push({ host, name, installed: false, baseline: entry })
  }
  return { items, source, target, count }
}
