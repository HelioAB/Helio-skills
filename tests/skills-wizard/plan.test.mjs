import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { source } from '../../cli/catalog.mjs'
import { fixture, git, commit, read, link } from './fixture.mjs'

async function setup(t) {
  const { project, repo, a, b, run } = fixture(t)
  git(repo,'init','-q')
  commit(repo)
  git(project,'init','-q')
  run('--category','meta-skill','--yes')
  const { prepare, execute, batch } = await import(pathToFileURL(join(repo,'cli/sync.mjs')))
  const env = { root:project, hosts:[a,b] }
  const plan = () => prepare(env,batch(env,['skill-craft'],'copy'),'gitignore')
  return { a, b, project, plan, execute }
}

test('确认期间目标或忽略规则改变，整批停止', async t => {
  const { a, b, project, plan, execute } = await setup(t)
  const ignore = join(project,'.gitignore')
  const first = plan()
  fs.writeFileSync(ignore,'keep')
  assert.throws(() => execute(first),/目标已变化/)
  const next = plan()
  const path = join(b,'skill-craft')
  fs.unlinkSync(path)
  fs.writeFileSync(path,'new')
  assert.throws(() => execute(next),/目标已变化/)
  assert.equal(read(path),'new')
  assert.equal(read(ignore),'keep')
  assert.ok(fs.lstatSync(join(a,'skill-craft')).isSymbolicLink())
})

test('替换时重命名失败恢复原链接和源文件', async t => {
  const { a, plan, execute } = await setup(t)
  const dest = join(a,'skill-craft')
  const before = fs.realpathSync(dest)
  const rename = fs.renameSync
  try {
    fs.renameSync = (from,to) => {
      if (to === dest && from.endsWith('new')) throw Error('模拟写入失败')
      rename(from,to)
    }
    syncBuiltinESMExports()
    assert.throws(() => execute(plan()),/模拟写入失败/)
  } finally {
    fs.renameSync = rename
    syncBuiltinESMExports()
  }
  assert.deepEqual(fs.readdirSync(a),['skill-craft'])
  assert.equal(fs.realpathSync(dest),before)
  assert.equal(read(join(before,'SKILL.md')),'skill-craft')
})

test('跨工作树操作拦截直接或间接落入受保护源目录的宿主，正常宿主可用', async t => {
  const dir = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'wizard-protect-')))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const mainRepo = join(dir, 'main-repo')
  const devWt = join(dir, 'dev-wt')
  fs.mkdirSync(mainRepo)
  for (const name of ['cli', 'catalog.json', 'node_modules']) {
    fs.cpSync(join(source, name), join(mainRepo, name), { recursive: true })
  }
  for (const name of Object.keys(JSON.parse(read(join(mainRepo, 'catalog.json'))).skills)) {
    fs.mkdirSync(join(mainRepo, 'skills', name), { recursive: true })
    fs.writeFileSync(join(mainRepo, 'skills', name, 'SKILL.md'), 'main:' + name)
  }
  git(mainRepo, 'init', '-q', '-b', 'main')
  git(mainRepo, 'add', 'cli', 'catalog.json', 'skills')
  git(mainRepo, 'commit', '-qm', 'init')
  git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/demo', devWt, 'main')
  fs.cpSync(join(source, 'node_modules'), join(devWt, 'node_modules'), { recursive: true })

  const load = (wt, file) => import(pathToFileURL(join(wt, 'cli', file + '.mjs')))
  const { worktrees } = await load(mainRepo, 'git')
  const { target } = await load(mainRepo, 'state')
  const { prepare, execute, batch } = await load(mainRepo, 'sync')
  const sources = worktrees()
  const mainSource = sources.find(w => w.branch === 'main')
  const devSource = sources.find(w => w.branch === 'feat/demo')

  // 1. Target = mainRepo, custom host = skills/to-tickets, source = devWt -> blocked for link, copy, remove
  const badMainEnv = target({ target: mainRepo, host: ['skills/to-tickets'] })
  for (const mode of ['link', 'copy', 'remove']) {
    assert.throws(
      () => prepare(badMainEnv, batch(badMainEnv, ['to-spec'], mode, mode === 'remove' ? undefined : devSource), 'skip'),
      /宿主与源或其他宿主重叠/
    )
  }
  assert.ok(!fs.existsSync(join(mainRepo, 'skills/to-tickets/to-spec')))

  // 2. Mixed valid + invalid host stops whole batch before any write
  const mixedEnv = target({ target: mainRepo, host: ['.agents/skills', 'skills/to-tickets'] })
  assert.throws(
    () => prepare(mixedEnv, batch(mixedEnv, ['to-spec'], 'link', devSource), 'skip'),
    /宿主与源或其他宿主重叠/
  )
  assert.ok(!fs.existsSync(join(mainRepo, '.agents/skills')))

  // 3. Swap main and devWt: target = devWt, host = skills/to-tickets, source = mainSource -> blocked
  const badDevEnv = target({ target: devWt, host: ['skills/to-tickets'] })
  assert.throws(
    () => prepare(badDevEnv, batch(badDevEnv, ['to-spec'], 'link', mainSource), 'skip'),
    /宿主与源或其他宿主重叠/
  )

  // 4. Symlinked directory entering skills/ -> blocked
  link(join(mainRepo, 'skills'), join(mainRepo, 'alias-skills'))
  const aliasEnv = target({ target: mainRepo, host: ['alias-skills/to-tickets'] })
  assert.throws(
    () => prepare(aliasEnv, batch(aliasEnv, ['to-spec'], 'link', devSource), 'skip'),
    /宿主与源或其他宿主重叠/
  )

  // 5. Normal .agents/skills inside mainRepo still works
  const okEnv = target({ target: mainRepo, host: ['.agents/skills'] })
  const okPlan = prepare(okEnv, batch(okEnv, ['to-spec'], 'link', devSource), 'skip')
  execute(okPlan, () => {})
  assert.equal(fs.realpathSync(join(mainRepo, '.agents/skills/to-spec')), join(devWt, 'skills/to-spec'))
})
