import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { join, resolve, relative, dirname, sep, isAbsolute } from 'node:path'
import { freshness, worktrees } from './git.mjs'
import { source } from './catalog.mjs'

export const defaults = ['.agents/skills', '.claude/skills']
export const marker = '.helio-origin.json'
export const origin = (name, root = source) => join(root, 'skills', name)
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

function resolveSource(sourceRepo, sources) {
  if (typeof sourceRepo !== 'string' || !sourceRepo.trim() || sourceRepo.includes('\0') || !isAbsolute(sourceRepo)) return
  try {
    if (!stat(sourceRepo)?.isDirectory()) return
    const repoReal = realpathSync(sourceRepo)
    return sources.find(wt => relative(repoReal, wt.path) === '')
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'ELOOP', 'ENAMETOOLONG', 'EINVAL'].includes(error?.code)) return
    throw error
  }
}

function readMarker(path, name, sources) {
  const file = join(path, marker)
  if (!stat(file)?.isFile()) return
  let m
  try {
    m = JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    if (error instanceof SyntaxError) return
    throw error
  }
  if (m?.managedBy === 'helio-skills' &&
      m.skill === name &&
      typeof m.sourceCommit === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(m.sourceCommit) &&
      typeof m.copiedAt === 'string' && Number.isFinite(Date.parse(m.copiedAt))) {
    const matched = resolveSource(m.sourceRepo, sources)
    if (matched) return { marker: m, source: matched }
  }
}

export function inspect(host, name, sources = worktrees()) {
  const path = join(host, name)
  const info = stat(path)
  const entry = { host, name, path, kind: 'missing' }
  if (!info) return entry
  entry.identity = [info.dev, info.ino, info.ctimeMs]
  if (info.isSymbolicLink()) {
    try {
      const dest = realpathSync(path)
      const validName = !name.includes('/') && !name.includes('\\') && name !== '.' && name !== '..'
      const matched = validName && stat(dest)?.isDirectory() ? sources.find(wt => {
        const expected = origin(name, wt.path)
        return stat(expected)?.isDirectory() && relative(dest, realpathSync(expected)) === ''
      }) : undefined
      if (matched) {
        entry.kind = 'link'
        entry.source = matched
      } else entry.kind = 'external-link'
    } catch (error) {
      if (!['ENOENT','ELOOP','ENOTDIR'].includes(error.code)) throw error
      entry.kind = 'broken-link'
    }
  } else if (info.isDirectory()) {
    const found = readMarker(path, name, sources)
    if (found) {
      entry.marker = found.marker
      entry.source = found.source
      entry.kind = 'copy'
    } else entry.kind = 'unmanaged'
  } else entry.kind = 'file'
  return entry
}

export function scan(env) {
  validateHosts(env)
  const sources = worktrees()
  return env.hosts.flatMap(host => stat(host) ? readdirSync(host).map(name => inspect(host, name, sources)) : [])
}

export function status(env) {
  const entries = scan(env)
  for (const host of env.hosts) {
    console.log(host)
    const items = entries.filter(e => e.host === host)
    if (!items.length) console.log(stat(host) ? '  空目录' : '  目录不存在')
    for (const item of items) {
      const parts = [item.name, item.kind]
      if (item.marker) parts.push(freshness(item))
      if (item.source) parts.push(item.source.branch ? `${item.source.branch} (${item.source.path})` : item.source.path)
      console.log(' ', ...parts)
    }
  }
}
