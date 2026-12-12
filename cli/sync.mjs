import { cpSync, mkdtempSync, renameSync, rmSync, writeFileSync, mkdirSync, rmdirSync, symlinkSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { ignoreEdits, writeIgnores } from './ignore.mjs'
import { freshness, head } from './git.mjs'
import { source } from './catalog.mjs'
import { inside, physical, validateHosts, inspect, managed, marker, origin, stat } from './state.mjs'

function unlink(path) {
  try {
    unlinkSync(path)
  } catch (error) {
    if (process.platform !== 'win32') throw error
    rmdirSync(path)
  }
}

function replace(entry, mode, sourceCommit) {
  const { path, name, host, kind } = entry
  mkdirSync(host, { recursive: true })
  const temp = mkdtempSync(join(host, '.helio-'))
  const staged = join(temp, 'new')
  const old = join(temp, 'old')
  try {
    if (mode === 'copy') {
      cpSync(origin(name), staged, { recursive: true, verbatimSymlinks: true })
      const metadata = { managedBy: 'helio-skills', sourceRepo: source, skill: name,
        sourceCommit, copiedAt: new Date().toISOString() }
      writeFileSync(join(staged, marker), JSON.stringify(metadata, null, 2) + '\n', { flag: 'wx' })
    } else if (mode === 'link') {
      symlinkSync(origin(name), staged, process.platform === 'win32' ? 'junction' : 'dir')
    }
    if (kind !== 'missing') renameSync(path, old)
    try {
      if (mode !== 'remove') renameSync(staged, path)
    } catch (error) {
      if (kind !== 'missing') renameSync(old, path)
      throw error
    }
    if (kind === 'copy') rmSync(old, { recursive: true })
    else if (kind !== 'missing') unlink(old)
  } finally {
    // Never recursively clean a backup when rollback failed.
    if (stat(staged)?.isSymbolicLink()) unlink(staged)
    else if (stat(staged)) rmSync(staged, { recursive: true })
    if (!stat(old)) rmdirSync(temp)
  }
}

export function prepare(env, requests, ignore) {
  validateHosts(env)
  const hosts = env.hosts.map(physical)
  if (new Set(hosts).size !== hosts.length) throw Error('多个宿主指向同一目录')
  const conflicts = [], accepted = [], changes = []
  for (const { host, name, mode } of requests) {
    if (!env.hosts.includes(host)) throw Error('未选择宿主 ' + host)
    const dest = join(physical(host), name)
    if (inside(join(source, 'skills'), dest) || inside(dest, source) ||
        hosts.some(other => inside(dest, other)))
      throw Error('宿主与源或其他宿主重叠 ' + dest)
    const entry = inspect(host, name)
    if (mode === 'update' && (entry.kind !== 'copy' || freshness(entry) !== 'outdated'))
      throw Error('副本已变化 ' + entry.path)
    if (!managed(entry) && entry.kind !== 'missing') {
      conflicts.push(entry)
      continue
    }
    const item = { ...entry, mode }
    accepted.push(item)
    if (entry.kind === mode || (mode === 'remove' && entry.kind === 'missing')) continue
    changes.push(item)
  }
  const edits = ignoreEdits(env, accepted, ignore)
  const copies = changes.filter(e => e.kind === 'copy').length
  const commit = changes.some(e => ['copy','update'].includes(e.mode)) ? head() : undefined
  return { env, requests, ignore, hosts, accepted, changes, conflicts, edits, copies, commit }
}

export function execute(plan, report = console.log) {
  const { env, requests, ignore, changes, commit, edits } = plan
  if (!isDeepStrictEqual(plan, prepare(env, requests, ignore)))
    throw Error('目标已变化，请重新预览')
  for (const { mode, ...entry } of changes) {
    validateHosts(env)
    if (physical(entry.host) !== plan.hosts[env.hosts.indexOf(entry.host)] ||
        !isDeepStrictEqual(inspect(entry.host, entry.name), entry))
      throw Error('目标已变化 ' + entry.path)
    replace(entry, mode === 'update' ? 'copy' : mode, commit)
    report(mode, entry.path)
  }
  writeIgnores(edits)
}

export function batch(env, names, mode) {
  return env.hosts.flatMap(host => names.map(name => ({ host, name, mode })))
}

// Existing entries remain in the request so their ignore rules can be reconciled.
export function desired(env, catalog, entries, selected, mode) {
  const managedEntries = entries.filter(e => managed(e) && catalog.names.includes(e.name))
  const existing = new Map(managedEntries.map(e => [e.path, e.kind]))
  const requests = batch(env, selected, mode)
  for (const entry of managedEntries) {
    if (!selected.includes(entry.name)) requests.push({ ...entry, mode: 'remove' })
  }
  const additionsOnly = requests.map(item => {
    const kind = existing.get(join(item.host, item.name))
    return kind && item.mode !== 'remove' && item.mode !== kind ? { ...item, mode: kind } : item
  })
  const conversions = requests.filter((item,i) => item !== additionsOnly[i]).length
  return { all: requests, additionsOnly, conversions }
}
