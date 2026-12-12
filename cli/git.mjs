import { execFileSync } from 'node:child_process'
import { source } from './catalog.mjs'

export function git(root, ...args) {
  const env = { ...process.env }
  // A caller running inside a Git hook may have selected a different repository.
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE']) delete env[key]
  return execFileSync('git', ['-C', root, ...args], {
    env, encoding: 'utf8', stdio: 'pipe'
  }).trimEnd()
}

export const head = () => git(source, 'rev-parse', '--verify', 'HEAD')

// Compare only the committed subtree. A missing historical object cannot
// establish that a copy is stale, so leave it untouched during update.
export function freshness({ marker, name }) {
  try {
    const current = head()
    if (marker.sourceCommit === current) return 'up-to-date'
    const tree = sha => git(source, 'rev-parse', '--verify', sha + ':skills/' + name)
    return tree(marker.sourceCommit) === tree(current) ? 'up-to-date' : 'outdated'
  } catch {
    return 'unknown'
  }
}
