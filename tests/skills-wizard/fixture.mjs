import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { source } from '../../cli/catalog.mjs'

export const read = path => readFileSync(path, 'utf8')
export const link = (src, dest) => symlinkSync(src, dest, process.platform === 'win32' ? 'junction' : 'dir')
export const git = (cwd, ...args) => execFileSync('git', ['-c','user.name=Test','-c','user.email=test@example.org',
  '-c','commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim()

export function fixture(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'wizard-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const [repo, project, home] = ['repo', 'project', 'home'].map(name => join(dir, name))
  for (const path of [repo, project, home]) mkdirSync(path)
  for (const name of ['cli','catalog.json']) cpSync(join(source, name), join(repo, name), { recursive: true })
  const skill = name => join(repo, 'skills', name)
  for (const name of Object.keys(JSON.parse(read(join(repo, 'catalog.json'))).skills)) {
    mkdirSync(skill(name), { recursive: true })
    writeFileSync(join(skill(name), 'SKILL.md'), name)
  }
  const run = (...args) => execFileSync(process.execPath, [join(repo, 'cli/index.mjs'), ...args], {
    cwd: project, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, HOME: home, USERPROFILE: home }
  })
  return { repo, project, home, skill, run, a: join(project,'.agents/skills'), b: join(project,'.claude/skills') }
}

export function commit(repo) {
  git(repo, 'add', 'skills')
  git(repo, 'commit', '-qm', 'fixture')
  return git(repo,'rev-parse','HEAD')
}
