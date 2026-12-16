import { cpSync, mkdtempSync, renameSync, rmSync, writeFileSync, mkdirSync, rmdirSync, statSync, symlinkSync, unlinkSync } from 'node:fs'
import { join, relative } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { ignoreEdits, writeIgnores } from './ignore.mjs'
import { defaultSource, freshness, head, worktrees } from './git.mjs'
import { loadCatalog, source } from './catalog.mjs'
import { inside, physical, validateHosts, inspect, managed, marker, origin, stat } from './state.mjs'

const sameSource = (a, b) => Boolean(a && b && relative(a.path, b.path) === '')

function unlink(path) {
  try {
    unlinkSync(path)
  } catch (error) {
    if (process.platform !== 'win32') throw error
    rmdirSync(path)
  }
}

function replace(entry, mode, targetSource, sourceCommit) {
  const { path, name, host, kind } = entry
  const srcRoot = targetSource?.path ?? source
  mkdirSync(host, { recursive: true })
  const temp = mkdtempSync(join(host, '.helio-'))
  const staged = join(temp, 'new')
  const old = join(temp, 'old')
  try {
    if (mode === 'copy') {
      cpSync(origin(name, srcRoot), staged, { recursive: true, verbatimSymlinks: true })
      const metadata = { managedBy: 'helio-skills', sourceRepo: srcRoot, skill: name,
        sourceCommit, copiedAt: new Date().toISOString() }
      writeFileSync(join(staged, marker), JSON.stringify(metadata, null, 2) + '\n', { flag: 'wx' })
    } else if (mode === 'link') {
      symlinkSync(origin(name, srcRoot), staged, process.platform === 'win32' ? 'junction' : 'dir')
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
  const sources = worktrees()
  const fallbackSource = defaultSource()
  const protectedRoots = [...new Set([...sources.map(wt => wt.path), physical(source)])]
  const commits = new Map()
  const commitFor = root => {
    if (!commits.has(root)) commits.set(root, head(root))
    return commits.get(root)
  }
  const catalogs = new Map()
  const catalogFor = (root, kind) => {
    const key = kind + ':' + root
    if (!catalogs.has(key)) {
      try {
        catalogs.set(key, loadCatalog(root))
      } catch {
        throw Error('来源清单已失效，请重新选择：' + root)
      }
    }
    return catalogs.get(key)
  }
  const conflicts = [], accepted = [], changes = []
  for (const { host, name, mode, source: reqSource, catalog: reqCatalog } of requests) {
    if (!env.hosts.includes(host)) throw Error('未选择宿主 ' + host)
    const dest = join(physical(host), name)
    if (protectedRoots.some(root => inside(join(root, 'skills'), dest) || inside(dest, root)) ||
        hosts.some(other => inside(dest, other)))
      throw Error('宿主与源或其他宿主重叠 ' + dest)
    const entry = inspect(host, name, sources)
    if (mode === 'update' && (entry.kind !== 'copy' || freshness(entry) !== 'outdated' ||
        (reqSource && !sameSource(entry.source, reqSource))))
      throw Error('副本已变化 ' + entry.path)
    const targetSource = mode === 'remove'
      ? undefined
      : mode === 'update'
        ? entry.source
        : (reqSource ?? (entry.kind === mode ? entry.source : fallbackSource))
    if (!managed(entry) && entry.kind !== 'missing') {
      conflicts.push(entry)
      continue
    }
    const item = { ...entry, mode, ...(targetSource ? { targetSource } : {}) }
    accepted.push(item)
    if (mode === 'remove' && entry.kind === 'missing') continue
    if (targetSource) {
      const verified = sources.find(wt => relative(wt.path, targetSource.path) === '')
      if (!verified || (targetSource.branch && verified.branch !== targetSource.branch))
        throw Error('来源 worktree 已失效或已切换分支，请重新选择：' + (targetSource.branch || targetSource.path))
      const unchanged = entry.kind === mode && sameSource(entry.source, targetSource)
      // Explicit worktree selections must remain valid even when only ignore rules change.
      if (unchanged && !(mode === 'link' && reqCatalog)) continue
      if (reqCatalog === 'manifest') {
        const cat = catalogFor(verified.path, reqCatalog)
        if (!cat.names.includes(name))
          throw Error('来源 skill 已不在清单中，请重新选择：' + name)
      }
      const skillDir = origin(name, verified.path)
      if (!stat(skillDir)?.isDirectory() || !statSync(join(skillDir, 'SKILL.md'), { throwIfNoEntry: false })?.isFile())
        throw Error('来源 skill 已失效，请重新选择：' + name)
      if (unchanged) continue
      if (['copy', 'update'].includes(mode)) item.targetCommit = commitFor(verified.path)
    }
    changes.push(item)
  }
  const edits = ignoreEdits(env, accepted, ignore)
  const copies = changes.filter(e => e.kind === 'copy').length
  return { env, requests, ignore, hosts, accepted, changes, conflicts, edits, copies }
}

export function execute(plan, report = console.log) {
  const { env, requests, ignore, changes, edits } = plan
  if (!isDeepStrictEqual(plan, prepare(env, requests, ignore)))
    throw Error('目标已变化，请重新预览')
  const sources = worktrees()
  for (const { mode, targetSource, targetCommit, ...entry } of changes) {
    validateHosts(env)
    if (physical(entry.host) !== plan.hosts[env.hosts.indexOf(entry.host)] ||
        !isDeepStrictEqual(inspect(entry.host, entry.name, sources), entry))
      throw Error('目标已变化 ' + entry.path)
    replace(entry, mode === 'update' ? 'copy' : mode, targetSource, targetCommit)
    report(mode, entry.path)
  }
  writeIgnores(edits)
}

export function batch(env, names, mode, targetSource) {
  return env.hosts.flatMap(host => names.map(name => ({
    host, name, mode, ...(targetSource ? { source: targetSource } : {})
  })))
}

export function switchLinks(env, entries, selected, targetSource, catalogMode = 'manifest') {
  const byPath = new Map(entries.map(e => [e.path, e]))
  const requests = [], skippedCopies = []
  for (const host of env.hosts) {
    for (const name of selected) {
      const current = byPath.get(join(host, name))
      if (current?.kind === 'copy') {
        skippedCopies.push(current)
        continue
      }
      requests.push({ host, name, mode: 'link', source: targetSource, catalog: catalogMode })
    }
  }
  return { requests, skippedCopies }
}

// Existing entries remain in the request so their ignore rules can be reconciled.
export function desired(env, catalog, entries, selected, mode, keptExtras) {
  const inCatalog = entries.filter(e => managed(e) && catalog.names.includes(e.name))
  const outCatalog = entries.filter(e => managed(e) && !catalog.names.includes(e.name))
  const existing = new Map(inCatalog.map(e => [e.path, e]))
  const fallback = defaultSource()
  const requests = []
  for (const host of env.hosts) {
    for (const name of selected) {
      const current = existing.get(join(host, name))
      requests.push({ host, name, mode, source: current?.source ?? fallback })
    }
  }
  for (const entry of inCatalog) {
    if (!selected.includes(entry.name)) requests.push({ host: entry.host, name: entry.name, mode: 'remove' })
  }
  const keepSet = keptExtras ? new Set(keptExtras) : new Set(selected)
  for (const entry of outCatalog) {
    if (keepSet.has(entry.name)) {
      requests.push({ host: entry.host, name: entry.name, mode: entry.kind, source: entry.source })
    } else {
      requests.push({ host: entry.host, name: entry.name, mode: 'remove' })
    }
  }
  const additionsOnly = requests.map(item => {
    const current = existing.get(join(item.host, item.name))
    return current && item.mode !== 'remove' && item.mode !== current.kind
      ? { ...item, mode: current.kind }
      : item
  })
  const conversions = requests.filter((item, i) => item !== additionsOnly[i]).length
  return { all: requests, additionsOnly, conversions }
}
