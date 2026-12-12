import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, readdirSync, rmdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fixture, link, read } from './fixture.mjs'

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
