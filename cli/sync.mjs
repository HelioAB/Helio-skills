import { cpSync, mkdtempSync, renameSync, rmSync, writeFileSync, mkdirSync, rmdirSync, symlinkSync, unlinkSync } from 'node:fs'
import { join, relative } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { mirrorInputs } from './mirror.mjs'
import { defaultSource, freshness, head, worktrees } from './git.mjs'
import { loadCatalog, skillEntryIdentity, source, validSkillEntry, validSkillName } from './catalog.mjs'
import { conflictReason, inside, physical, validateHosts, inspect, managed, marker, origin, stat } from './state.mjs'

const planSources = options => options.mirror
  ? worktrees(undefined, { strict: true, requireVerified: true })
  : worktrees()

const sameSource = (a, b) => Boolean(a && b && relative(a.path, b.path) === '')

function unlink(path) {
  try {
    unlinkSync(path)
  } catch (error) {
    if (process.platform !== 'win32') throw error
    rmdirSync(path)
  }
}

function entrySnapshot(entry) {
  const snap = { host: entry.host, name: entry.name, path: entry.path, kind: entry.kind }
  if ('identity' in entry && entry.identity !== undefined) snap.identity = entry.identity
  if ('linkTarget' in entry && entry.linkTarget !== undefined) snap.linkTarget = entry.linkTarget
  if ('marker' in entry && entry.marker !== undefined) snap.marker = entry.marker
  if ('source' in entry && entry.source !== undefined) snap.source = entry.source
  return snap
}

function normalizeItem(item) {
  if (!item || typeof item !== 'object') throw Error('无效的目标项')
  const { host, name, source: reqSource, catalog, baseline, copyFrom } = item
  if ('installed' in item) {
    if (typeof item.installed !== 'boolean') throw Error('无效的安装目标状态：' + name)
    if (!item.installed) {
      if (item.refresh) throw Error('卸载项不能同时请求刷新：' + name)
      return {
        host, name, installed: false, reqMode: 'remove', refresh: false,
        reqSource: undefined, catalog, baseline, copyFrom, isLegacy: false
      }
    }
    if (item.mode !== 'link' && item.mode !== 'copy')
      throw Error('无效安装方式：' + item.mode)
    if (!reqSource || typeof reqSource.path !== 'string' || !reqSource.path.trim() ||
        typeof reqSource.branch !== 'string' || !reqSource.branch.trim())
      throw Error('缺少有效的来源 worktree：' + name)
    return {
      host, name, installed: true, reqMode: item.mode, refresh: Boolean(item.refresh),
      reqSource, catalog, baseline, copyFrom, isLegacy: false
    }
  }
  if (!['link', 'copy', 'remove', 'update'].includes(item.mode))
    throw Error('无效安装方式：' + item.mode)
  const refresh = item.mode === 'update'
  const installed = item.mode !== 'remove'
  const reqMode = refresh ? 'copy' : item.mode
  return {
    host, name, installed, reqMode, refresh,
    reqSource, catalog, baseline, copyFrom, isLegacy: true
  }
}

function classifyOp(entry, reqMode, targetSource, refresh, copyFrom) {
  if (reqMode === 'remove') return 'remove'
  if (entry.kind === 'missing') return 'add'
  if (refresh) return 'update'
  if (copyFrom?.differs && entry.kind === 'copy' && sameSource(entry.source, targetSource))
    return 'overwrite'
  const modeChanged = entry.kind !== reqMode
  const sourceChanged = !sameSource(entry.source, targetSource)
  if (modeChanged && sourceChanged) return 'convert-switch'
  if (modeChanged) return 'convert'
  if (sourceChanged) return reqMode === 'copy' ? 'overwrite' : 'switch'
  return 'noop'
}

function replace(entry, mode, targetSource, sourceCommit, copyFrom) {
  const { path, name, host, kind } = entry
  const srcRoot = targetSource?.path ?? source
  mkdirSync(host, { recursive: true })
  const temp = mkdtempSync(join(host, '.helio-'))
  const staged = join(temp, 'new')
  const old = join(temp, 'old')
  try {
    if (mode === 'copy') {
      if (copyFrom) {
        cpSync(copyFrom.path, staged, { recursive: true, verbatimSymlinks: true })
        if (!stat(join(staged, marker))?.isFile()) throw Error('源副本标记已失效 ' + copyFrom.path)
      } else {
        cpSync(origin(name, srcRoot), staged, { recursive: true, verbatimSymlinks: true })
        const metadata = {
          managedBy: 'helio-skills', sourceRepo: srcRoot, skill: name,
          sourceCommit, copiedAt: new Date().toISOString()
        }
        writeFileSync(join(staged, marker), JSON.stringify(metadata, null, 2) + '\n', { flag: 'wx' })
      }
    } else if (mode === 'link') {
      symlinkSync(origin(name, srcRoot), staged, process.platform === 'win32' ? 'junction' : 'dir')
    }
    if (kind !== 'missing') renameSync(path, old)
    try {
      if (mode !== 'remove') renameSync(staged, path)
    } catch (error) {
      if (kind !== 'missing') {
        try {
          renameSync(old, path)
        } catch (restoreError) {
          error.backupPath = old
          error.restoreError = restoreError
        }
      }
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

export function prepare(env, items, options = {}) {
  validateHosts(env)
  const hosts = env.hosts.map(physical)
  for (let i = 0; i < hosts.length; i++) {
    for (let j = i + 1; j < hosts.length; j++) {
      if (inside(hosts[i], hosts[j]) || inside(hosts[j], hosts[i]))
        throw Error('宿主与源或其他宿主重叠 ' + env.hosts[i])
    }
  }
  const sources = planSources(options)
  const mirror = options.mirror ? mirrorInputs(env, sources) : undefined
  if (mirror) items = mirror.items
  const fallbackSource = defaultSource()
  const protectedRoots = [...new Set([...sources.map(wt => wt.path), physical(source)])]
  const commits = new Map()
  const commitFor = root => {
    if (!commits.has(root)) commits.set(root, head(root))
    return commits.get(root)
  }
  const catalogs = new Map()
  const catalogFor = (root, catMode) => {
    const key = catMode + ':' + root
    if (!catalogs.has(key)) {
      try {
        catalogs.set(key, loadCatalog(root, { allowLegacyFlat: catMode === 'flat' }))
      } catch (error) {
        if (error?.message?.startsWith('来源 skill 已失效'))
          throw Error(error.message + '，请重新选择')
        throw Error('来源清单已失效，请重新选择：' + root)
      }
    }
    return catalogs.get(key)
  }

  const conflicts = [], changes = [], verifiedChecks = []
  const seenKeys = new Set()

  for (const rawItem of items) {
    const {
      host, name, installed, reqMode, refresh,
      reqSource, catalog: reqCatalog, baseline, copyFrom, isLegacy
    } = normalizeItem(rawItem)

    if (!env.hosts.includes(host)) throw Error('未选择宿主 ' + host)
    if (!validSkillName(name)) throw Error('无效 skill 名 ' + name)

    const key = host + '\0' + name
    if (seenKeys.has(key)) throw Error('重复的目标项 ' + host + ' ' + name)
    seenKeys.add(key)

    const hostReal = hosts[env.hosts.indexOf(host)]
    const dest = join(hostReal, name)
    if (protectedRoots.some(root => inside(join(root, 'skills'), dest) || inside(dest, root)) ||
        hosts.some((other, idx) => idx !== env.hosts.indexOf(host) && (inside(dest, other) || inside(other, dest))))
      throw Error('宿主与源或其他宿主重叠 ' + dest)

    const entry = inspect(host, name, sources)
    if (baseline !== undefined && !isDeepStrictEqual(entry, baseline))
      throw Error('目标已变化，请重新预览：' + entry.path)

    if (!managed(entry) && entry.kind !== 'missing') {
      conflicts.push({ ...entry, reason: conflictReason(entry) })
      continue
    }

    if (!installed) {
      if (entry.kind === 'missing') {
        verifiedChecks.push({ host, name, entry: entrySnapshot(entry) })
        continue
      }
      changes.push({
        ...entry,
        mode: 'remove',
        op: 'remove',
        fromMode: entry.kind,
        toMode: null,
        fromSource: entry.source ?? null,
        toSource: null,
        losesCopy: entry.kind === 'copy'
      })
      continue
    }

    const targetSource = isLegacy
      ? (refresh ? entry.source : (reqSource ?? (entry.kind === reqMode ? entry.source : fallbackSource)))
      : reqSource

    if (refresh) {
      if (entry.kind !== 'copy' || reqMode !== 'copy' || freshness(entry) !== 'outdated' ||
          (targetSource && !sameSource(entry.source, targetSource)))
        throw Error('副本已变化，仅允许刷新原来源的可更新副本：' + entry.path)
    }

    const verified = targetSource
      ? sources.find(wt => relative(wt.path, targetSource.path) === '')
      : undefined
    if (!verified || (targetSource.branch && verified.branch !== targetSource.branch) ||
        (!isLegacy && !verified.branch))
      throw Error('来源 worktree 已失效或已切换分支，请重新选择：' + (targetSource?.branch || targetSource?.path || name))

    const unchanged = entry.kind === reqMode && sameSource(entry.source, verified) && !refresh && !copyFrom?.differs && !rawItem.relink

    // For legacy requests without catalog evidence, preserve old no-op shortcut when source is unchanged
    // unless it is a new DesiredItem or has catalog evidence.
    const mustVerifySource = !copyFrom && (!isLegacy || !unchanged || Boolean(reqCatalog))
    let sourceIdentity
    let catalogCheck
    if (mustVerifySource) {
      if (!validSkillEntry(verified.path, name))
        throw Error('来源 skill 已失效，请重新选择：' + name)
      sourceIdentity = skillEntryIdentity(verified.path, name)
      if (reqCatalog !== undefined) {
        const catMode = typeof reqCatalog === 'string' ? reqCatalog : reqCatalog?.mode
        const catRaw = typeof reqCatalog === 'object' && reqCatalog !== null ? reqCatalog.raw : undefined
        if (catMode !== 'manifest' && catMode !== 'flat')
          throw Error('无效的来源清单模式，请重新选择：' + String(catMode))
        const loaded = catalogFor(verified.path, catMode)
        if (loaded.mode !== catMode)
          throw Error('来源清单模式已变化，请重新选择：' + verified.path)
        if (catRaw !== undefined && loaded.raw !== catRaw)
          throw Error('来源清单内容已变化，请重新选择：' + verified.path)
        if (!loaded.names.includes(name))
          throw Error('来源 skill 已不在清单中，请重新选择：' + name)
        catalogCheck = { root: verified.path, mode: loaded.mode, raw: loaded.raw }
      }
      verifiedChecks.push({
        host, name, entry: entrySnapshot(entry), source: verified, sourceIdentity,
        ...(catalogCheck ? { catalog: catalogCheck } : {})
      })
    } else if (unchanged) {
      verifiedChecks.push({ host, name, entry: entrySnapshot(entry) })
    }

    if (unchanged) continue

    const op = rawItem.relink && sameSource(entry.source, verified) ? 'switch' : classifyOp(entry, reqMode, verified, refresh, copyFrom)
    const changeMode = refresh ? 'update' : reqMode
    const item = {
      ...entry,
      mode: changeMode,
      op,
      fromMode: entry.kind === 'missing' ? null : entry.kind,
      toMode: reqMode,
      fromSource: entry.source ?? null,
      toSource: verified,
      targetSource: verified,
      losesCopy: entry.kind === 'copy',
      ...(sourceIdentity ? { sourceIdentity } : {}),
      ...(copyFrom ? { copyFrom } : {})
    }
    if (reqMode === 'copy' && !copyFrom) item.targetCommit = commitFor(verified.path)
    changes.push(item)
  }

  const byHost = env.hosts.map(host => ({
    host,
    changes: changes.filter(c => c.host === host),
    conflicts: conflicts.filter(c => c.host === host)
  }))
  const copies = new Set(changes.filter(e => e.kind === 'copy').map(e => e.host + '\0' + e.name)).size
  return { env, mirror, requests: items, items, options, hosts, changes, conflicts, byHost, verifiedChecks, copies }
}

export function execute(plan, report = console.log) {
  const { env, items, options, changes } = plan
  if (!isDeepStrictEqual(plan, prepare(env, items, options)))
    throw Error('目标已变化，请重新预览')
  if (options?.verifyBeforeExecute) options.verifyBeforeExecute(plan)
  const completed = []
  for (const change of changes) {
    validateHosts(env)
    const sources = planSources(options)
    if (physical(change.host) !== plan.hosts[env.hosts.indexOf(change.host)] ||
        !isDeepStrictEqual(inspect(change.host, change.name, sources), entrySnapshot(change)))
      throw Error('目标已变化 ' + change.path)
    if (change.targetSource && !change.copyFrom) {
      const verified = sources.find(wt => relative(wt.path, change.targetSource.path) === '')
      if (!verified || (change.targetSource.branch && verified.branch !== change.targetSource.branch))
        throw Error('来源 worktree 已失效或已切换分支，请重新选择：' + (change.targetSource.branch || change.targetSource.path))
      if (!validSkillEntry(verified.path, change.name) ||
          !isDeepStrictEqual(skillEntryIdentity(verified.path, change.name), change.sourceIdentity))
        throw Error('来源 skill 已失效，请重新选择：' + change.name)
    }
    try {
      replace(
        change,
        change.mode === 'update' ? 'copy' : change.mode,
        change.targetSource,
        change.targetCommit,
        change.copyFrom
      )
    } catch (error) {
      error.completed = [...completed]
      error.failed = { host: change.host, name: change.name, path: change.path, mode: change.mode, op: change.op }
      if (completed.length) {
        error.message += '（已完成 ' + completed.length + ' 项：' + completed.map(c => c.path).join(', ') + '）'
      }
      throw error
    }
    completed.push({ host: change.host, name: change.name, path: change.path, mode: change.mode, op: change.op })
    report(change.mode, change.path)
  }
  return { completed }
}

export function batch(env, names, mode, targetSource) {
  return env.hosts.flatMap(host => names.map(name => ({
    host, name, mode, ...(targetSource ? { source: targetSource } : {})
  })))
}

export function switchSources(env, entries, selected, source, catalog = loadCatalog(source.path, { allowLegacyFlat: true })) {
  const byPath = new Map(entries.map(e => [e.path, e]))
  const evidence = { mode: catalog.mode, raw: catalog.raw }
  return env.hosts.flatMap(host => selected.map(name => {
    const path = join(host, name)
    const baseline = byPath.get(path) ?? { host, name, path, kind: 'missing' }
    return {
      host, name, installed: true, baseline,
      mode: baseline.kind === 'copy' ? 'copy' : 'link',
      source, catalog: evidence
    }
  }))
}
