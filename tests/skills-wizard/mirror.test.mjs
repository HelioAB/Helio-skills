import test from 'node:test'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { join } from 'node:path'
import { syncBuiltinESMExports } from 'node:module'
import { fixture, commit, git, read, link } from './fixture.mjs'

async function setup(t) {
  const f = fixture(t)
  const { repo, project, run } = f
  git(repo, 'init', '-qb', 'main')
  commit(repo)
  run('--category', 'general', '--mode', 'copy', '--yes')
  const { prepare, execute } = await import(pathToFileURL(join(repo, 'cli/sync.mjs')))
  const { target } = await import(pathToFileURL(join(repo, 'cli/state.mjs')))
  return { ...f, plan: () => prepare(target({ target: project }), [], { mirror: true }),
    apply: plan => execute(plan, () => {}) }
}

test('镜像预览复核源与目标的嵌套内容、集合、身份和目录位置', async t => {
  const { a, b, plan, apply } = await setup(t)
  const first = join(b, 'grill-x/SKILL.md')
  fs.writeFileSync(first, 'keep')
  const nested = host => join(host, 'session-log/nested')
  for (const host of [a, b]) {
    fs.mkdirSync(nested(host))
    const file = join(nested(host), 'data')
    fs.writeFileSync(file, 'abc')
    const before = plan()
    fs.writeFileSync(file, 'xyz')
    assert.throws(() => apply(before))
    assert.equal(read(first), 'keep')
  }
  for (const path of [join(b, 'session-log'), a, b]) {
    const before = plan()
    fs.renameSync(path, path + '-saved')
    if (path === b) link(a, path)
    if (path !== a && path !== b) fs.cpSync(path + '-saved', path, { recursive: true })
    assert.throws(() => apply(before))
    fs.rmSync(path, { force: true, recursive: true })
    fs.renameSync(path + '-saved', path)
    assert.equal(read(first), 'keep')
  }
})

test('源扫描或 Git 枚举失败禁止空源卸载，替换失败恢复原副本', async t => {
  const { a, b, plan, apply } = await setup(t)
  const first = join(b, 'grill-x')
  fs.writeFileSync(join(first, 'SKILL.md'), 'keep')
  const rename = fs.renameSync, list = fs.readdirSync
  const path = process.env.PATH
  fs.renameSync(a, a + '-saved')
  fs.rmSync(join(b, 'session-log'), { recursive: true })
  fs.writeFileSync(join(b, 'local'), 'mine')
  assert.throws(plan)
  fs.mkdirSync(a)
  assert.equal(plan().changes.length, 2)
  try {
    process.env.PATH = a
    assert.throws(plan)
    process.env.PATH = path
    fs.readdirSync = (dir, ...args) => {
      if (dir === a) throw Error('read failed')
      return list(dir, ...args)
    }
    syncBuiltinESMExports()
    assert.throws(plan, /read failed/)
    fs.readdirSync = list
    fs.rmdirSync(a)
    rename(a + '-saved', a)
    fs.renameSync = (from, to) => {
      if (from.endsWith('new') && to === first) throw Error('rename failed')
      return rename(from, to)
    }
    syncBuiltinESMExports()
    assert.throws(() => apply(plan()), /rename failed/)
  } finally {
    process.env.PATH = path
    fs.renameSync = rename
    fs.readdirSync = list
    syncBuiltinESMExports()
  }
  assert.equal(read(join(first, 'SKILL.md')), 'keep')
  assert.equal(read(join(a, 'grill-x/SKILL.md')), 'grill-x')
})

test('目标按需创建，冲突保留，副本内链接不展开', async t => {
  const { a, b, home, plan, apply, skill } = await setup(t)
  fs.rmSync(b, { recursive: true })
  for (const name of ['to-spec', 'to-tickets']) link(skill(name), join(a, name))
  assert.equal(plan().changes.length, 5)
  assert.ok(!fs.existsSync(b))
  fs.mkdirSync(b)
  fs.writeFileSync(join(b, 'grill-x'), 'mine')
  fs.mkdirSync(join(b, 'research'))
  link(home, join(b, 'to-spec'))
  link(join(home, 'missing'), join(b, 'to-tickets'))
  link(home, join(a, 'session-log/external'))
  const preview = plan()
  assert.deepEqual(preview.conflicts.map(e => e.kind).sort(), ['broken-link', 'external-link', 'file', 'unmanaged'])
  apply(preview)
  assert.equal(read(join(b, 'grill-x')), 'mine')
  assert.deepEqual(fs.readdirSync(join(b, 'research')), [])
  assert.ok(fs.lstatSync(join(b, 'session-log/external')).isSymbolicLink())
  assert.equal(plan().conflicts.length, 4)
  assert.equal(plan().changes.length, 0)
})
