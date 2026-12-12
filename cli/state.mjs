import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { join, resolve, relative, dirname, sep, isAbsolute } from 'node:path'
import { freshness } from './git.mjs'
import { source } from './catalog.mjs'

export const defaults = ['.agents/skills', '.claude/skills']
export const marker = '.helio-origin.json'
export const origin = name => join(source, 'skills', name)
export const stat = path => lstatSync(path, { throwIfNoEntry: false })
export const managed = entry => ['link', 'copy'].includes(entry.kind)

export function inside(parent, path) {
  const rel = relative(parent, path)
  return !isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep)
}

// Resolve existing ancestors even when the host has not been created yet.
export function physical(path) {
  if (stat(path)) return realpathSync(path)
  const parent = dirname(path)
  if (parent === path) throw Error('无法定位目录 ' + path)
  return join(physical(parent), relative(parent, path))
}

export function validateHosts({ root, hosts }) {
  const base = physical(root)
  for (const host of hosts) {
    if (!inside(root, host) || !inside(base, physical(host)))
      throw Error('宿主目录越出目标项目 ' + host)
  }
}

export function target({ target = '.', host = defaults }) {
  if (host.some(path => !path.trim())) throw Error('宿主目录不能为空')
  const root = resolve(target)
  const env = { root, hosts: [...new Set(host.map(p => resolve(root, p)))] }
  validateHosts(env)
  return env
}

function readMarker(path, name) {
  const file = join(path, marker)
  if (!stat(file)?.isFile()) return
  try {
    const m = JSON.parse(readFileSync(file, 'utf8'))
    if (m?.managedBy === 'helio-skills' && m.sourceRepo === source && m.skill === name &&
        typeof m.sourceCommit === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(m.sourceCommit) &&
        typeof m.copiedAt === 'string' && Number.isFinite(Date.parse(m.copiedAt))) return m
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
}

export function inspect(host, name) {
  const path = join(host, name)
  const info = stat(path)
  const entry = { host, name, path, kind: 'missing' }
  if (!info) return entry
  entry.identity = [info.dev, info.ino, info.ctimeMs]
  if (info.isSymbolicLink()) {
    try {
      entry.kind = relative(realpathSync(path), origin(name)) === '' ? 'link' : 'external-link'
    } catch (error) {
      if (!['ENOENT','ELOOP','ENOTDIR'].includes(error.code)) throw error
      entry.kind = 'broken-link'
    }
  } else if (info.isDirectory()) {
    entry.marker = readMarker(path, name)
    entry.kind = entry.marker ? 'copy' : 'unmanaged'
  } else entry.kind = 'file'
  return entry
}

export function scan(env) {
  validateHosts(env)
  return env.hosts.flatMap(host => stat(host) ? readdirSync(host).map(name => inspect(host, name)) : [])
}

export function status(env) {
  const entries = scan(env)
  for (const host of env.hosts) {
    console.log(host)
    const items = entries.filter(e => e.host === host)
    if (!items.length) console.log(stat(host) ? '  空目录' : '  目录不存在')
    for (const item of items) console.log(' ', item.name, item.kind, item.marker ? freshness(item) : '')
  }
}
