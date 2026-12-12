import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fixture, git, commit, read } from './fixture.mjs'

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
