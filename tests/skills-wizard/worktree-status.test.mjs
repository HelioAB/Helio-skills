import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readlinkSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { source } from '../../cli/catalog.mjs'
import { commit, git, link, read } from './fixture.mjs'

function setupWorktrees(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'wizard-wt-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const mainRepo = join(dir, 'main-repo')
  const devWt = join(dir, 'wt feat demo')
  const detachedWt = join(dir, 'wt-detached')
  const goneWt = join(dir, 'wt-gone')
  const otherClone = join(dir, 'other-clone')
  const project = join(dir, 'project')
  const home = join(dir, 'home')
  for (const p of [mainRepo, project, home]) mkdirSync(p)

  for (const name of ['cli', 'catalog.json', 'node_modules']) {
    cpSync(join(source, name), join(mainRepo, name), { recursive: true })
  }
  const catalog = JSON.parse(read(join(mainRepo, 'catalog.json')))
  for (const name of Object.keys(catalog.skills)) {
    mkdirSync(join(mainRepo, 'skills', name), { recursive: true })
    writeFileSync(join(mainRepo, 'skills', name, 'SKILL.md'), name)
  }
  git(mainRepo, 'init', '-q', '-b', 'main')
  git(mainRepo, 'add', 'cli', 'catalog.json', 'skills')
  git(mainRepo, 'commit', '-qm', 'init')
  const sha = git(mainRepo, 'rev-parse', 'HEAD')

  // Branch without worktree
  git(mainRepo, 'branch', 'no-worktree')
  // Valid dev worktree with space in path and slash in branch
  git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/demo', devWt, 'main')
  cpSync(join(source, 'node_modules'), join(devWt, 'node_modules'), { recursive: true })
  mkdirSync(join(devWt, 'skills', 'demo-only'), { recursive: true })
  writeFileSync(join(devWt, 'skills', 'demo-only', 'SKILL.md'), 'demo-only')
  mkdirSync(join(devWt, 'drafts', 'draft-skill'), { recursive: true })
  writeFileSync(join(devWt, 'drafts', 'draft-skill', 'SKILL.md'), 'draft-skill')
  const devCatalog = JSON.parse(read(join(devWt, 'catalog.json')))
  devCatalog.skills['demo-only'] = { categories: ['general'] }
  writeFileSync(join(devWt, 'catalog.json'), JSON.stringify(devCatalog, null, 2))

  // Detached HEAD worktree
  git(mainRepo, 'worktree', 'add', '-q', '--detach', detachedWt, 'main')
  // Stale/deleted worktree directory (not pruned)
  git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/gone', goneWt, 'main')
  rmSync(goneWt, { recursive: true, force: true })

  // Separate clone at the exact same commit
  git(dir, 'clone', '-q', mainRepo, otherClone)
  assert.equal(git(otherClone, 'rev-parse', 'HEAD'), sha)

  const runFrom = (wt, ...args) => execFileSync(process.execPath, [join(wt, 'cli/index.mjs'), ...args], {
    cwd: project, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, HOME: home, USERPROFILE: home, NO_COLOR: '1' }
  })

  return {
    dir, mainRepo, devWt, detachedWt, goneWt, otherClone, project, home, sha, runFrom,
    a: join(project, '.agents/skills'), b: join(project, '.claude/skills')
  }
}

test('识别同一源仓库的多工作树托管安装、过滤无效来源并区分其他克隆', async t => {
  const { mainRepo, devWt, detachedWt, goneWt, otherClone, project, sha, runFrom, a, b } = setupWorktrees(t)

  // Verify worktree discovery from both main and devWt (even when project is a separate git repo)
  git(project, 'init', '-q')
  const exclude = join(project, '.git/info/exclude')
  const excludeBefore = read(exclude)

  const mainGit = await import(pathToFileURL(join(mainRepo, 'cli/git.mjs')))
  const devGit = await import(pathToFileURL(join(devWt, 'cli/git.mjs')))
  const discoveredMain = mainGit.worktrees()
  const discoveredDev = devGit.worktrees()
  assert.deepEqual(discoveredMain, discoveredDev)
  assert.deepEqual(discoveredMain, [
    { path: mainRepo, branch: 'main' },
    { path: devWt, branch: 'feat/demo' }
  ])
  assert.ok(!discoveredMain.some(w => w.branch === 'no-worktree' || w.branch === 'feat/gone' || w.path === detachedWt))

  // Populate hosts
  mkdirSync(a, { recursive: true })
  mkdirSync(b, { recursive: true })
  link(join(mainRepo, 'skills/research'), join(a, 'research'))
  link(join(devWt, 'skills/research'), join(b, 'research'))
  link(join(devWt, 'skills/demo-only'), join(a, 'demo-only'))

  // Copy created by devWt
  const copyDir = join(b, 'grill-x')
  mkdirSync(copyDir)
  const copyMarker = join(copyDir, '.helio-origin.json')
  const copyJson = JSON.stringify({
    managedBy: 'helio-skills', sourceRepo: devWt, skill: 'grill-x',
    sourceCommit: sha, copiedAt: new Date().toISOString()
  })
  writeFileSync(copyMarker, copyJson)

  // Non-managed entries
  link(join(otherClone, 'skills/research'), join(a, 'other-link'))
  const otherCopy = join(a, 'other-copy')
  mkdirSync(otherCopy)
  writeFileSync(join(otherCopy, '.helio-origin.json'), JSON.stringify({
    managedBy: 'helio-skills', sourceRepo: otherClone, skill: 'other-copy',
    sourceCommit: sha, copiedAt: new Date().toISOString()
  }))
  link(join(mainRepo, 'skills/research'), join(a, 'wrong-name'))
  link(join(devWt, 'drafts/draft-skill'), join(a, 'draft-skill'))
  const tempGone = join(project, 'temp-gone')
  mkdirSync(tempGone)
  link(tempGone, join(a, 'broken'))
  rmSync(tempGone, { recursive: true })
  const badMarker = join(a, 'bad-marker')
  mkdirSync(badMarker)
  writeFileSync(join(badMarker, '.helio-origin.json'), JSON.stringify({ managedBy: 'helio-skills', sourceRepo: devWt, skill: 'wrong' }))
  writeFileSync(join(a, 'plain-file'), 'hello')

  const beforeA = readdirSync(a)
  const beforeB = readdirSync(b)
  const linkBeforeA = readlinkSync(join(a, 'research'))
  const linkBeforeB = readlinkSync(join(b, 'research'))
  const wtListBefore = git(mainRepo, 'worktree', 'list', '--porcelain')

  // Check status output from BOTH mainRepo and devWt
  for (const wt of [mainRepo, devWt]) {
    const out = runFrom(wt, 'status')
    assert.ok(out.includes(`research link main (${mainRepo})`), out)
    assert.ok(out.includes(`research link feat/demo (${devWt})`), out)
    assert.ok(out.includes(`demo-only link feat/demo (${devWt})`), out)
    assert.ok(out.includes(`grill-x copy up-to-date feat/demo (${devWt})`), out)
    assert.ok(out.includes('other-link external-link'), out)
    assert.ok(out.includes('other-copy unmanaged'), out)
    assert.ok(out.includes('wrong-name external-link'), out)
    assert.ok(out.includes('draft-skill external-link'), out)
    assert.ok(out.includes('broken broken-link'), out)
    assert.ok(out.includes('bad-marker unmanaged'), out)
    assert.ok(out.includes('plain-file file'), out)
  }

  // Check summary() output (wizard/TTY view) separates hosts with different sources and shows branch + path
  const mainDisplay = await import(pathToFileURL(join(mainRepo, 'cli/display.mjs')))
  const mainState = await import(pathToFileURL(join(mainRepo, 'cli/state.mjs')))
  const env = mainState.target({ target: project })
  const text = mainDisplay.summary(env)
  assert.ok(text.includes(`main (${mainRepo})`), text)
  assert.ok(text.includes(`feat/demo (${devWt})`), text)
  assert.equal(text.match(/research/g).length, 2, '不同来源的同名宿主不应合并')

  // Verify completely read-only
  assert.deepEqual(readdirSync(a), beforeA)
  assert.deepEqual(readdirSync(b), beforeB)
  assert.equal(readlinkSync(join(a, 'research')), linkBeforeA)
  assert.equal(readlinkSync(join(b, 'research')), linkBeforeB)
  assert.equal(read(copyMarker), copyJson)
  assert.equal(read(exclude), excludeBefore)
  assert.equal(git(mainRepo, 'worktree', 'list', '--porcelain'), wtListBefore)
  assert.ok(!existsSync(join(project, '.custom-missing')))
})

test('拒绝相对路径副本来源标记，且单个失效路径标记不中断扫描或其他可执行项', async t => {
  const { dir, mainRepo, devWt, otherClone, project, home, sha, a, b } = setupWorktrees(t)
  git(project, 'init', '-q')
  mkdirSync(a, { recursive: true })
  mkdirSync(b, { recursive: true })

  const runIn = (cwd, ...args) => {
    try {
      const stdout = execFileSync(process.execPath, [join(mainRepo, 'cli/index.mjs'), ...args], {
        cwd, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, HOME: home, USERPROFILE: home, NO_COLOR: '1' }
      })
      return { status: 0, stdout, stderr: '' }
    } catch (error) {
      return { status: error.status, stdout: error.stdout || '', stderr: error.stderr || '' }
    }
  }

  const writeCopy = (host, name, sourceRepo, body = 'body-' + name) => {
    const d = join(host, name)
    mkdirSync(d, { recursive: true })
    writeFileSync(join(d, 'SKILL.md'), body)
    const raw = JSON.stringify({
      managedBy: 'helio-skills', sourceRepo, skill: name,
      sourceCommit: sha, copiedAt: '2026-01-01T00:00:00.000Z'
    }, null, 2) + '\n'
    writeFileSync(join(d, '.helio-origin.json'), raw)
    return { dir: d, raw, body }
  }

  // Positive control: valid devWt absolute path; Negative control: otherClone absolute path
  link(join(mainRepo, 'skills/to-spec'), join(a, 'to-spec'))
  writeCopy(b, 'skill-craft', devWt)
  writeCopy(b, 'other-clone-copy', otherClone)

  // #5 Relative sourceRepo markers: '.' and '../main-repo'
  const relDot = writeCopy(a, 'rel-dot', '.')
  const relParent = writeCopy(a, 'rel-parent', '../main-repo')

  // #6 Invalid absolute path markers: NUL byte, path under regular file, nonexistent dir
  const plainFile = join(project, 'plain.txt')
  writeFileSync(plainFile, 'not-a-dir')
  const nulCopy = writeCopy(a, 'grill-x', mainRepo + '\0bad', 'keep-nul')
  const notDirCopy = writeCopy(a, 'session-log', join(plainFile, 'sub'), 'keep-notdir')
  const missingCopy = writeCopy(a, 'research', join(dir, 'nonexistent-wt'), 'keep-missing')

  // Check from both mainRepo and project as cwd with absolute --target
  for (const cwd of [mainRepo, project]) {
    const res = runIn(cwd, 'status', '--target', project)
    assert.equal(res.status, 0, res.stderr)
    assert.ok(res.stdout.includes(`to-spec link main (${mainRepo})`), res.stdout)
    assert.ok(res.stdout.includes(`skill-craft copy up-to-date feat/demo (${devWt})`), res.stdout)
    assert.ok(res.stdout.includes('other-clone-copy unmanaged'), res.stdout)
    assert.ok(res.stdout.includes('rel-dot unmanaged'), res.stdout)
    assert.ok(res.stdout.includes('rel-parent unmanaged'), res.stdout)
    assert.ok(res.stdout.includes('grill-x unmanaged'), res.stdout)
    assert.ok(res.stdout.includes('session-log unmanaged'), res.stdout)
    assert.ok(res.stdout.includes('research unmanaged'), res.stdout)
  }

  // Wizard summary() also displays valid items and marks invalid ones as 非托管目录
  const mainDisplay = await import(pathToFileURL(join(mainRepo, 'cli/display.mjs')))
  const mainState = await import(pathToFileURL(join(mainRepo, 'cli/state.mjs')))
  const summaryText = mainDisplay.summary(mainState.target({ target: project }))
  assert.ok(summaryText.includes('to-spec') && summaryText.includes('非托管目录'), summaryText)

  // Shortcut install hitting both invalid-marker dirs (grill-x, session-log, research) and missing to-tickets
  const syncRes = runIn(project, '--category', 'engineering', '--yes', '--target', project)
  assert.equal(syncRes.status, 1)
  assert.ok(syncRes.stderr.includes('grill-x') && syncRes.stderr.includes('session-log') && syncRes.stderr.includes('research'), syncRes.stderr)
  // Invalid dirs untouched
  assert.equal(read(join(nulCopy.dir, 'SKILL.md')), nulCopy.body)
  assert.equal(read(join(nulCopy.dir, '.helio-origin.json')), nulCopy.raw)
  assert.equal(read(join(notDirCopy.dir, 'SKILL.md')), notDirCopy.body)
  assert.equal(read(join(notDirCopy.dir, '.helio-origin.json')), notDirCopy.raw)
  assert.equal(read(join(missingCopy.dir, 'SKILL.md')), missingCopy.body)
  assert.equal(read(join(missingCopy.dir, '.helio-origin.json')), missingCopy.raw)
  assert.equal(read(join(relDot.dir, '.helio-origin.json')), relDot.raw)
  assert.equal(read(join(relParent.dir, '.helio-origin.json')), relParent.raw)
  // Valid missing item to-tickets was still installed
  assert.equal(realpathSync(join(a, 'to-tickets')), join(mainRepo, 'skills/to-tickets'))
  assert.equal(realpathSync(join(b, 'to-tickets')), join(mainRepo, 'skills/to-tickets'))
})

test('开发独有副本仅随原提交子树变化，历史缺失显示版本未知', async t => {
  const { mainRepo, devWt, a, runFrom } = setupWorktrees(t)
  commit(devWt)
  runFrom(devWt, '--host', a, '--category', 'general', '--mode', 'copy', '--yes')
  const file = join(a, 'demo-only/SKILL.md')
  writeFileSync(file, 'local')
  writeFileSync(join(devWt, 'skills/to-spec/SKILL.md'), 'other')
  commit(devWt)
  writeFileSync(join(devWt, 'skills/demo-only/SKILL.md'), 'dirty')
  assert.match(runFrom(mainRepo, 'status'), /demo-only copy up-to-date/)
  commit(devWt)
  assert.match(runFrom(mainRepo, 'status'), /demo-only copy outdated/)
  const marker = join(a, 'demo-only/.helio-origin.json')
  writeFileSync(marker, JSON.stringify({ ...JSON.parse(read(marker)), sourceCommit: '0'.repeat(40) }))
  assert.match(runFrom(mainRepo, 'update', '--yes'), /版本未知，跳过 .*demo-only/)
  assert.equal(read(file), 'local')
})
