import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fixture, commit, git, read } from './fixture.mjs'

test('独立副本、来源、二次确认与双向切换', async t => {
  const { repo, project, skill, a, b, run } = fixture(t)
  const name = 'skill-craft'
  const dir = join(a,name)
  const src = skill(name)
  mkdirSync(join(src,'nested'))
  writeFileSync(join(src,'nested','.hidden'),'original')
  git(repo,'init','-q')
  const sha = commit(repo)
  const args = ['--category','meta-skill','--yes']
  run(...args)
  run(...args,'--mode','copy')
  const marker = '.helio-origin.json'
  const m = JSON.parse(read(join(dir,marker)))
  assert.deepEqual(m,{ managedBy:'helio-skills', sourceRepo:repo, skill:name, sourceCommit:sha, copiedAt:m.copiedAt })
  assert.ok(Number.isFinite(Date.parse(m.copiedAt)))
  assert.ok(!existsSync(join(src,marker)))
  const file = join(dir,'nested','.hidden')
  assert.equal(read(file),'original')
  writeFileSync(file,'local')
  assert.equal(read(join(src,'nested','.hidden')),'original')
  assert.throws(() => run('uninstall',...args), /保留副本/)
  assert.equal(read(file),'local')
  const { prepare, execute } = await import(pathToFileURL(join(repo,'cli/sync.mjs')))
  const apply = (host,mode) => execute(prepare({root:project,hosts:[host]}, [{host,name,mode}], 'skip'))
  await apply(a,'link')
  assert.equal(realpathSync(dir),src)
  await apply(b,'remove')
  assert.ok(!existsSync(join(b,name)))
  assert.equal(read(join(src,'nested','.hidden')),'original')
  mkdirSync(join(b,name))
  writeFileSync(join(b,name,marker),'{}')
  assert.throws(() => run(...args,'--mode','copy'), /保留非托管项/)
  assert.equal(read(join(b,name,marker)),'{}')
})
