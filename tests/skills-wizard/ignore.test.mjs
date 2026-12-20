import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fixture, git, commit, read } from './fixture.mjs'

function makeProbe(dir, projectRoot) {
  const probeFile = join(dir, 'ignore-probe.mjs')
  const source = `
import fs from 'node:fs'
import cp from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = ${JSON.stringify(projectRoot)}

function normalizePath(value) {
  if (typeof value === 'string') return resolve(value)
  if (value instanceof URL) return resolve(fileURLToPath(value))
  if (Buffer.isBuffer(value)) return resolve(value.toString('utf8'))
  return ''
}

function isForbiddenPath(value) {
  const p = normalizePath(value)
  if (!p) return false
  return p.endsWith('/.gitignore') || p.endsWith('\\\\.gitignore') ||
    p.endsWith('/info/exclude') || p.endsWith('\\\\info\\\\exclude')
}

function guardFs(obj, methods) {
  for (const name of methods) {
    const orig = obj[name]
    if (typeof orig !== 'function') continue
    obj[name] = function (...args) {
      for (const arg of args.slice(0, 2)) {
        if (isForbiddenPath(arg)) throw Error('PROBE_FORBIDDEN_FS:' + name + ':' + normalizePath(arg))
      }
      return orig.apply(this, args)
    }
  }
}

guardFs(fs, [
  'readFileSync', 'readFile', 'writeFileSync', 'writeFile',
  'appendFileSync', 'appendFile', 'openSync', 'open',
  'statSync', 'stat', 'lstatSync', 'lstat',
  'accessSync', 'access', 'existsSync', 'realpathSync', 'realpath',
  'unlinkSync', 'unlink', 'renameSync', 'rename',
  'copyFileSync', 'copyFile', 'createReadStream', 'createWriteStream'
])
guardFs(fs.promises, [
  'readFile', 'writeFile', 'appendFile', 'open',
  'stat', 'lstat', 'access', 'realpath', 'unlink', 'rename', 'copyFile'
])

function checkGitArgs(cmd, args) {
  const flat = [cmd, ...(Array.isArray(args) ? args : [])].map(String)
  if (!flat[0].endsWith('git') && flat[0] !== 'git') return
  if (flat.includes('check-ignore')) throw Error('PROBE_FORBIDDEN_GIT:check-ignore')
  if (flat.some(a => a.includes('info/exclude') || a.includes('.gitignore')))
    throw Error('PROBE_FORBIDDEN_GIT:' + flat.join(' '))
  const cIdx = flat.indexOf('-C')
  if (cIdx !== -1 && flat[cIdx + 1]) {
    const cwd = resolve(flat[cIdx + 1])
    if (cwd === projectRoot || cwd.startsWith(projectRoot + '/'))
      throw Error('PROBE_FORBIDDEN_GIT_TARGET:' + flat.join(' '))
  }
}

for (const name of ['execFileSync', 'execFile', 'spawnSync', 'spawn']) {
  const orig = cp[name]
  cp[name] = function (file, args, ...rest) {
    checkGitArgs(file, Array.isArray(args) ? args : [])
    return orig.call(this, file, args, ...rest)
  }
}
for (const name of ['execSync', 'exec']) {
  const orig = cp[name]
  cp[name] = function (command, ...rest) {
    if (/check-ignore|info\\/exclude|\\.gitignore/.test(String(command)))
      throw Error('PROBE_FORBIDDEN_GIT:' + command)
    return orig.call(this, command, ...rest)
  }
}

syncBuiltinESMExports()
`
  writeFileSync(probeFile, source)
  return probeFile
}

test('已有 .gitignore 与 .git/info/exclude 原字节保留，缺失时不新建，且探针拦截读写与间接规则查询', t => {
  const { repo, project, home, skill, a, b } = fixture(t)
  git(repo, 'init', '-q')
  commit(repo)
  git(project, 'init', '-q')
  git(project, 'commit', '--allow-empty', '-qm', 'initial')

  const excludeFile = resolve(project, git(project, 'rev-parse', '--git-path', 'info/exclude'))
  const gitignoreFile = join(project, '.gitignore')
  const oldBlock = '# >>> helio-skills >>>\n/.agents/skills/research\n# <<< helio-skills <<<\n'
  const excludeBytes = Buffer.concat([Buffer.from(oldBlock), Buffer.from('# 手写排除\r\n*.tmp\r\n'), Buffer.from([0xff, 0xfe])])
  const gitignoreBytes = Buffer.from(oldBlock + '# 手写忽略\r\n*.bak\r\nlast')
  writeFileSync(excludeFile, excludeBytes)
  writeFileSync(gitignoreFile, gitignoreBytes)

  const probeFile = makeProbe(home, project)
  const runProbed = (...args) => execFileSync(
    process.execPath,
    ['--import', pathToFileURL(probeFile).href, join(repo, 'cli/index.mjs'), ...args],
    { cwd: project, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, HOME: home, USERPROFILE: home } }
  )

  // Self-check: verify the probe actually triggers on fs read and git check-ignore
  assert.throws(
    () => execFileSync(process.execPath, [
      '--import', pathToFileURL(probeFile).href,
      '-e', `import { readFileSync } from 'node:fs'; readFileSync(${JSON.stringify(gitignoreFile)})`
    ], { stdio: 'pipe' }),
    /PROBE_FORBIDDEN_FS/
  )
  assert.throws(
    () => execFileSync(process.execPath, [
      '--import', pathToFileURL(probeFile).href,
      '-e', `import { statSync } from 'node:fs'; statSync(${JSON.stringify(excludeFile)})`
    ], { stdio: 'pipe' }),
    /PROBE_FORBIDDEN_FS/
  )
  assert.throws(
    () => execFileSync(process.execPath, [
      '--import', pathToFileURL(probeFile).href,
      '-e', `import { execFileSync } from 'node:child_process'; execFileSync('git', ['check-ignore', '.agents/skills/research'])`
    ], { stdio: 'pipe' }),
    /PROBE_FORBIDDEN_GIT/
  )

  // Install links (meta-skill) & copies (general) across default hosts
  runProbed('--target', project, '--category', 'meta-skill', '--yes')
  assert.ok(lstatSync(join(a, 'skill-craft')).isSymbolicLink())
  assert.ok(lstatSync(join(b, 'skill-craft')).isSymbolicLink())

  // No-op repeat
  assert.match(runProbed('--target', project, '--category', 'meta-skill', '--yes'), /没有变更/)

  // Install copies (general) in single host via --host
  runProbed('--target', project, '--host', '.agents/skills', '--category', 'general', '--mode', 'copy', '--yes')
  assert.ok(!lstatSync(join(a, 'research')).isSymbolicLink())
  assert.ok(!existsSync(join(b, 'research')))

  // Status
  const st = runProbed('status', '--target', project)
  assert.match(st, /skill-craft link/)
  assert.match(st, /research copy up-to-date/)

  // Update when up-to-date
  assert.match(runProbed('update', '--target', project, '--yes'), /没有过期副本/)

  // Update when outdated: explicit update without --yes in non-TTY still fails
  writeFileSync(join(skill('research'), 'SKILL.md'), 'research-v2')
  commit(repo)
  assert.throws(() => runProbed('update', '--target', project), /非交互操作请使用 --yes/)
  assert.equal(read(join(a, 'research', 'SKILL.md')), 'research')

  // Update with --yes refreshes outdated copy
  runProbed('update', '--target', project, '--yes')
  assert.equal(read(join(a, 'research', 'SKILL.md')), 'research-v2')

  // Copy delete & replace protection: --yes cannot bypass in non-TTY
  assert.throws(
    () => runProbed('uninstall', '--target', project, '--host', '.agents/skills', '--category', 'general', '--yes'),
    /保留副本，请在终端确认/
  )
  assert.equal(read(join(a, 'research', 'SKILL.md')), 'research-v2')
  assert.throws(
    () => runProbed('--target', project, '--host', '.agents/skills', '--category', 'general', '--mode', 'link', '--yes'),
    /保留副本，请在终端确认/
  )
  assert.ok(!lstatSync(join(a, 'research')).isSymbolicLink())

  // Uninstall links in meta-skill category leaves general copies intact
  runProbed('uninstall', '--target', project, '--category', 'meta-skill', '--yes')
  assert.ok(!existsSync(join(a, 'skill-craft')))
  assert.ok(!existsSync(join(b, 'skill-craft')))
  assert.equal(read(join(a, 'research', 'SKILL.md')), 'research-v2')

  // Exact bytes of .gitignore and .git/info/exclude are untouched
  assert.deepEqual(readFileSync(excludeFile), excludeBytes)
  assert.deepEqual(readFileSync(gitignoreFile), gitignoreBytes)

  // Missing files are never created
  rmSync(gitignoreFile)
  rmSync(excludeFile)
  runProbed('--target', project, '--category', 'meta-skill', '--yes')
  runProbed('status', '--target', project)
  runProbed('uninstall', '--target', project, '--category', 'meta-skill', '--yes')
  assert.equal(existsSync(gitignoreFile), false)
  assert.equal(existsSync(excludeFile), false)
})

test('linked worktree 同样不读写忽略规则', t => {
  const { run, repo, project, home } = fixture(t)
  git(repo, 'init', '-q')
  commit(repo)
  git(project, 'init', '-q')
  git(project, 'commit', '--allow-empty', '-qm', 'initial')
  const wt = join(home, 'wt')
  git(project, 'worktree', 'add', '-q', '--detach', wt)

  const excludeFile = resolve(wt, git(wt, 'rev-parse', '--git-path', 'info/exclude'))
  const gitignoreFile = join(wt, '.gitignore')
  const excludeBytes = Buffer.from('# worktree exclude\n')
  writeFileSync(excludeFile, excludeBytes)

  run('--target', wt, '--category', 'general', '--yes')
  run('uninstall', '--target', wt, '--category', 'general', '--yes')
  assert.deepEqual(readFileSync(excludeFile), excludeBytes)
  assert.equal(existsSync(gitignoreFile), false)
})

test('--ignore 旧参数即使配合 --yes 也在写前报错且不产生任何写入', t => {
  const { run, repo, project, a, b } = fixture(t)
  git(repo, 'init', '-q')
  commit(repo)
  git(project, 'init', '-q')
  const excludeFile = join(project, '.git/info/exclude')
  const excludeBefore = readFileSync(excludeFile)

  const badInvocations = [
    ['--category', 'general', '--yes', '--ignore', 'exclude'],
    ['--category', 'general', '--yes', '--ignore=skip'],
    ['--category', 'general', '--yes', '--ignore', 'gitignore'],
    ['--category', 'general', '--yes', '--ignore=exclude'],
    ['--category', 'general', '--yes', '--ignore'],
    ['uninstall', '--category', 'general', '--yes', '--ignore=skip'],
    ['update', '--yes', '--ignore', 'exclude'],
    ['status', '--ignore=gitignore']
  ]
  for (const args of badInvocations) {
    assert.throws(() => run(...args), /--ignore/, args.join(' '))
  }
  assert.equal(existsSync(a), false)
  assert.equal(existsSync(b), false)
  assert.equal(existsSync(join(project, '.gitignore')), false)
  assert.deepEqual(readFileSync(excludeFile), excludeBefore)
})
