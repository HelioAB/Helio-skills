import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync, readdirSync, readlinkSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fixture, git, link, read } from './fixture.mjs'

test('status 只读区分宿主、作用域与来源', t => {
  const { a, b, home, repo, run, skill } = fixture(t)
  assert.match(run('status'), /目录不存在/)
  mkdirSync(a, { recursive: true })
  link(skill('research'), join(a,'research'))
  link(home, join(a,'external'))
  const gone = join(home,'gone')
  mkdirSync(gone)
  link(gone, join(a,'broken'))
  rmSync(gone, { recursive: true })
  for (const name of ['grill-x','local']) mkdirSync(join(a,name))
  const marker = join(a,'grill-x','.helio-origin.json')
  const json = JSON.stringify({ managedBy:'helio-skills', sourceRepo:repo, skill:'grill-x',
    sourceCommit:'a'.repeat(40), copiedAt:new Date().toISOString() })
  writeFileSync(marker,json)
  const before = readdirSync(a)
  const dest = readlinkSync(join(a,'research'))
  const out = run('status')
  for (const line of ['research link','external external-link','broken broken-link','grill-x copy','local unmanaged'])
    assert.ok(out.includes(line), out)
  assert.match(run('status','--target',home), /目录不存在/)
  assert.deepEqual(readdirSync(home), [])
  assert.deepEqual(readdirSync(a), before)
  assert.equal(readlinkSync(join(a,'research')), dest)
  assert.equal(read(marker), json)
  assert.ok(!existsSync(b))
})

test('所有入口先校验整组宿主，拒绝旧参数和越界，不泄露外部目录', t => {
  const { project, home, run, a } = fixture(t)
  git(project,'init','-q')
  const exclude = join(project,'.git/info/exclude')
  const before = read(exclude)
  mkdirSync(join(home,'secret'))
  link(home,join(project,'alias'))
  for (const scope of ['project','global'])
    assert.throws(() => run('status','--scope='+scope), /已移除/)
  for (const action of ['status','sync','update','uninstall']) {
    for (const path of [home,'../home','alias','alias/new/deep']) {
      const args = action === 'update' ? [] : ['--category','all']
      assert.throws(() => run(action,...args,'--yes','--host',a,'--host',path),
        e => /越出目标项目/.test(e.message) && !e.stdout.includes('secret'))
    }
  }
  assert.deepEqual(readdirSync(home),['secret'])
  assert.equal(read(exclude),before)
  assert.ok(!existsSync(a))
  run('--target',project,'--host','custom','--category','general','--yes')
  assert.match(run('status','--host',join(project,'custom')), /research link/)
})
