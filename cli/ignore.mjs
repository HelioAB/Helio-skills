import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { git } from './git.mjs'
import { stat, inside, physical } from './state.mjs'

const start = '# >>> helio-skills >>>'
const end = '# <<< helio-skills <<<'

export function locations(env) {
  let directory = env.root
  while (!stat(directory) && dirname(directory) !== directory) directory = dirname(directory)
  try {
    const root = git(directory, 'rev-parse', '--show-toplevel')
    const exclude = resolve(root, git(root, 'rev-parse', '--git-path', 'info/exclude'))
    return { root, exclude, gitignore: join(root, '.gitignore') }
  } catch {
    return
  }
}

function edit(file, changes, add) {
  const info = stat(file)
  if (info && !info.isFile()) throw Error('忽略文件不是普通文件 ' + file)
  // Latin-1 round trips every byte, including invalid UTF-8 outside our block.
  const original = info ? readFileSync(file, 'latin1') : ''
  const markers = [...original.matchAll(/^# (?:>>> helio-skills >>>|<<< helio-skills <<<)\r?$/gm)]
  const [first, last] = markers
  if (markers.length && (markers.length !== 2 || first[0].trim() !== start || last[0].trim() !== end))
    throw Error('忽略区块标记异常 ' + file)
  const before = first ? original.slice(0, first.index) : ''
  const after = last ? original.slice(last.index + last[0].length).replace(/^\n/, '') : original
  const lines = first ? original.slice(first.index + first[0].length, last.index).split(/\r?\n/).filter(Boolean) : []
  const rules = new Set(lines)
  for (const [rule, installed] of changes) {
    if (installed && add) rules.add(rule)
    else rules.delete(rule)
  }
  // Prepend so files without a final newline can be restored exactly.
  const block = rules.size ? [start, ...[...rules].sort(), end, ''].join('\n') : ''
  const updated = before + block + after
  if (original !== updated) return { file, original, updated }
}

export function writeIgnores(edits) {
  for (const { file, updated } of edits) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, updated, 'latin1')
  }
}

export function ignoreEdits(env, changes, choice = 'exclude') {
  if (choice === 'skip') return []
  const paths = locations(env)
  if (!paths) return []
  const rules = new Map()
  for (const { host, name, mode } of changes) {
    const dest = join(physical(host), name)
    if (!inside(paths.root, dest)) continue
    const path = relative(paths.root, dest).split(sep).join('/')
    if (/[\r\n]/.test(path)) throw Error('忽略路径不能包含换行')
    const rule = '/' + path.replace(/[\\*?\[\]]/g, '\\$&')
    rules.set(Buffer.from(rule).toString('latin1'), mode !== 'remove')
  }
  if (!rules.size) return []
  return ['exclude', 'gitignore'].map(key => edit(paths[key], rules, choice === key)).filter(Boolean)
}
