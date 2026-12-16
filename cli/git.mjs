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

export function worktrees(root = source) {
  let common, raw
  try {
    common = commonDir(root)
    raw = gitRaw(root, 'worktree', 'list', '--porcelain', '-z')
  } catch {
    return [{ path: realpathSync(root), branch: '' }]
  }
  const list = []
  let current = {}
  for (const line of raw.split('\0')) {
    if (!line) {
      if (current.path && current.branch && !current.detached && !current.bare && !current.prunable) {
        const verified = verifyWorktree(current.path, current.branch, common)
        if (verified) list.push(verified)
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
    if (marker.sourceCommit === current) return 'up-to-date'
    const tree = sha => git(root, 'rev-parse', '--verify', sha + ':skills/' + name)
    return tree(marker.sourceCommit) === tree(current) ? 'up-to-date' : 'outdated'
  } catch {
    return 'unknown'
  }
}
