import { execFileSync } from 'node:child_process'
import { lstatSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { source } from './catalog.mjs'

function gitRaw(root, ...args) {
  const env = { ...process.env }
  // A caller running inside a Git hook may have selected a different repository.
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE']) delete env[key]
  return execFileSync('git', ['-C', root, ...args], {
    env, encoding: 'utf8', stdio: 'pipe'
  })
}

export const git = (root, ...args) => gitRaw(root, ...args).trimEnd()

export const head = (root = source) => git(root, 'rev-parse', '--verify', 'HEAD')

export function commonDir(root = source) {
  return realpathSync(resolve(root, git(root, 'rev-parse', '--git-common-dir')))
}

export function verifyWorktree(wtPath, expectedBranch, expectedCommon) {
  try {
    if (!lstatSync(wtPath, { throwIfNoEntry: false })?.isDirectory()) return
    const path = realpathSync(wtPath)
    if (commonDir(path) !== expectedCommon) return
    if (realpathSync(git(path, 'rev-parse', '--show-toplevel')) !== path) return
    const ref = git(path, 'symbolic-ref', '--quiet', 'HEAD')
    if (!ref.startsWith('refs/heads/')) return
    const branch = ref.slice(11)
    if (expectedBranch && branch !== expectedBranch) return
    return { path, branch }
  } catch {
    return
  }
}

export function worktrees(root = source, { strict = false, requireVerified = false } = {}) {
  let common, raw
  try {
    common = commonDir(root)
    raw = gitRaw(root, 'worktree', 'list', '--porcelain', '-z')
  } catch (error) {
    if (strict) throw error
    return [{ path: realpathSync(root), branch: '' }]
  }
  const list = []
  let current = {}
  for (const line of raw.split('\0')) {
    if (!line) {
      if (current.path && current.branch && !current.detached && !current.bare && !current.prunable) {
        const verified = verifyWorktree(current.path, current.branch, common)
        if (verified) list.push(verified)
        else if (requireVerified) throw Error('无法核实来源 worktree ' + current.path)
      }
      current = {}
      continue
    }
    if (line.startsWith('worktree ')) current.path = line.slice(9)
    else if (line.startsWith('branch refs/heads/')) current.branch = line.slice(18)
    else if (line === 'detached') current.detached = true
    else if (line === 'bare') current.bare = true
    else if (line.startsWith('prunable')) current.prunable = true
  }
  return list
}

export function mainWorktree(sources = worktrees()) {
  const matches = sources.filter(wt => wt.branch === 'main')
  return matches.length === 1 ? matches[0] : undefined
}

export function requireMainWorktree(sources = worktrees()) {
  const matches = sources.filter(wt => wt.branch === 'main')
  if (matches.length !== 1)
    throw Error('无法唯一确定 main 分支 worktree，请先检出或明确选择来源')
  return matches[0]
}

export function isPreManifestTree(root) {
  try {
    const real = realpathSync(root)
    if (realpathSync(git(real, 'rev-parse', '--show-toplevel')) !== real) return false
    git(real, 'rev-parse', '--verify', 'HEAD')
    if (git(real, 'rev-parse', '--is-shallow-repository') !== 'false') return false
    const count = Number(git(real, 'rev-list', '--count', 'HEAD'))
    if (!Number.isInteger(count) || count < 1) return false
    return git(real, 'rev-list', '-n', '1', 'HEAD', '--', 'catalog.json') === ''
  } catch {
    return false
  }
}

export function defaultSource(root = source) {
  const real = realpathSync(root)
  return worktrees(root).find(wt => wt.path === real) ?? { path: real, branch: '' }
}

// Compare only the committed subtree from the copy's own verified source.
// A missing source or historical object cannot establish that a copy is stale.
export function freshness({ marker, name, source: entrySource }) {
  const root = entrySource?.path
  if (!root || !marker?.sourceCommit) return 'unknown'
  try {
    const current = head(root)
    const tree = sha => {
      const id = git(root, 'rev-parse', '--verify', sha + '^{commit}:skills/' + name)
      return git(root, 'rev-parse', '--verify', id + '^{tree}')
    }
    const latest = tree(current)
    return marker.sourceCommit === current || tree(marker.sourceCommit) === latest ? 'up-to-date' : 'outdated'
  } catch {
    return 'unknown'
  }
}
