import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, rmdirSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { source } from '../../cli/catalog.mjs'
import { fixture, git, link, read } from './fixture.mjs'

test('双宿主链接、增量及安全卸载', t => {
  const { run, a, b, skill, project } = fixture(t)
  const args = ['--category','engineering,learning','--target',project,'--mode','link','--yes']
  run(...args)
  const file = join(skill('research'),'SKILL.md')
  const path = join(a,'research')
  const before = lstatSync(path)
  assert.ok(before.isSymbolicLink())
  assert.equal(realpathSync(path), skill('research'))
  assert.match(run(...args), /没有变更/)
  assert.equal(lstatSync(path).ino, before.ino)
  writeFileSync(file,'edited')
  for (const host of [a,b]) {
    assert.equal(readdirSync(host).length, 6)
    assert.equal(read(join(host,'research','SKILL.md')), 'edited')
  }
  run('--category','all','--yes')
  assert.equal(readdirSync(a).length, 7)
  run('uninstall',...args)
  assert.deepEqual(readdirSync(a), ['skill-craft'])
  assert.ok(!existsSync(path))
  assert.equal(read(file),'edited')
})

test('--yes 保留外部链接和真实目录，拒绝源目录作为宿主', t => {
  const { run, a, b, home, repo, skill } = fixture(t)
  mkdirSync(a,{recursive:true})
  link(home,join(a,'skill-craft'))
  mkdirSync(join(b,'skill-craft'),{recursive:true})
  for (const dir of [home, join(b,'skill-craft')]) writeFileSync(join(dir,'keep'),'safe')
  for (const action of ['sync','uninstall']) {
    assert.throws(() => run(action,'--category','meta-skill','--yes'), /保留非托管项/)
    for (const host of [a,b]) assert.equal(read(join(host,'skill-craft','keep')),'safe')
  }
  assert.throws(() => run('uninstall','--target',repo,'--host',join(repo,'skills'),'--category','all','--yes'), /重叠/)
  assert.ok(existsSync(skill('skill-craft')))
})

test('非托管项均保留，其他操作继续执行', t => {
  const { a, home, run, skill } = fixture(t)
  mkdirSync(a, { recursive: true })
  writeFileSync(join(home,'keep'),'original')
  link(home, join(a,'skill-craft'))
  writeFileSync(join(a,'research'),'file')
  mkdirSync(join(a,'grill-x'))
  const gone = join(home,'gone')
  mkdirSync(gone)
  link(gone,join(a,'session-log'))
  rmdirSync(gone)
  assert.throws(() => run('--category','all','--yes'), e =>
    ['research','skill-craft','grill-x','session-log'].every(n => e.stderr.includes(join(a,n))))
  assert.equal(realpathSync(join(a,'skill-craft')),home)
  assert.equal(read(join(a,'research')),'file')
  assert.equal(read(join(home,'keep')), 'original')
  assert.equal(realpathSync(join(a,'to-spec')),skill('to-spec'))
  assert.match(run('status'),/session-log broken-link/)
})

test('link 计划末项在预览后被同类替换、切分支、移走来源、撤销清单或移除入口时首项不落盘', async t => {
  const cases = ['same-kind-replace', 'switch-branch', 'remove-source', 'revoke-catalog', 'remove-entry']
  for (const kind of cases) {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'wizard-link-guard-')))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const mainRepo = join(dir, 'main-repo')
    const devWt = join(dir, 'dev-wt')
    const project = join(dir, 'project')
    for (const p of [mainRepo, project]) mkdirSync(p)
    for (const name of ['cli', 'catalog.json', 'node_modules']) {
      cpSync(join(source, name), join(mainRepo, name), { recursive: true })
    }
    const cat = JSON.parse(read(join(mainRepo, 'catalog.json')))
    for (const name of Object.keys(cat.skills)) {
      mkdirSync(join(mainRepo, 'skills', name), { recursive: true })
      writeFileSync(join(mainRepo, 'skills', name, 'SKILL.md'), 'main:' + name)
    }
    git(mainRepo, 'init', '-q', '-b', 'main')
    git(mainRepo, 'add', 'cli', 'catalog.json', 'skills')
    git(mainRepo, 'commit', '-qm', 'init')
    git(mainRepo, 'worktree', 'add', '-q', '-b', 'feat/link-guard', devWt, 'main')
    cpSync(join(source, 'node_modules'), join(devWt, 'node_modules'), { recursive: true })

    const load = file => import(pathToFileURL(join(mainRepo, 'cli', file + '.mjs')))
    const { requireMainWorktree, worktrees } = await load('git')
    const { loadCatalog } = await load('catalog')
    const { target } = await load('state')
    const { prepare, execute } = await load('sync')

    const sources = worktrees()
    const mainSource = requireMainWorktree(sources)
    const devSource = sources.find(w => w.branch === 'feat/link-guard')
    const mainCat = loadCatalog(mainSource.path)
    const devCat = loadCatalog(devSource.path)
    const env = target({ target: project, host: ['.agents/skills'] })
    const [a] = env.hosts

    if (kind === 'same-kind-replace') {
      execute(prepare(env, [
        { host: a, name: 'to-spec', installed: true, mode: 'link', source: mainSource, catalog: mainCat }
      ]), () => {})
    }

    const plan = prepare(env, [
      { host: a, name: 'research', installed: true, mode: 'link', source: mainSource, catalog: mainCat },
      { host: a, name: 'to-spec', installed: true, mode: 'link', source: devSource, catalog: devCat }
    ])

    if (kind === 'same-kind-replace') {
      unlinkSync(join(a, 'to-spec'))
      link(join(mainRepo, 'skills/to-spec'), join(a, 'to-spec'))
    } else if (kind === 'switch-branch') {
      git(devWt, 'checkout', '-q', '-b', 'feat/other-link')
    } else if (kind === 'remove-source') {
      git(mainRepo, 'worktree', 'remove', '--force', devWt)
    } else if (kind === 'revoke-catalog') {
      rmSync(join(devWt, 'catalog.json'))
    } else if (kind === 'remove-entry') {
      rmSync(join(devWt, 'skills/to-spec/SKILL.md'))
    }

    assert.throws(() => execute(plan, () => {}), /重新预览|重新选择/, kind)
    assert.equal(existsSync(join(a, 'research')), false, kind)
  }
})
