import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fixture, git, commit, read } from './fixture.mjs'

for (const location of ['exclude','gitignore']) {
  for (const worktree of [true,false]) {
    test(location + (worktree ? ' linked worktree' : ' 普通仓库'), async t => {
      const { run, repo, project, home } = fixture(t)
      git(repo,'init','-q')
      commit(repo)
      git(project,'init','-q')
      git(project,'commit','--allow-empty','-qm','initial')
      const root = worktree ? join(home,'wt') : project
      if (worktree) git(project,'worktree','add','-q','--detach',root)
      const file = location === 'exclude' ? resolve(root,git(root,'rev-parse','--git-path','info/exclude')) : join(root,'.gitignore')
      const bytes = Buffer.from('# 我的规则\r\n*.bak\r\nlast')
      writeFileSync(file,bytes)
      const args = ['--target',root,'--yes','--ignore',location]
      const install = [...args,'--category','general,meta-skill','--mode',worktree ? 'copy' : 'link']
      run(...install)
      const original = read(file)
      run(...install)
      assert.equal(read(file),original)
      assert.equal(original.split('>>> helio-skills').length,2)
      for (const host of ['.agents','.claude']) {
        git(root,'check-ignore','-q',host+'/skills/research')
        assert.throws(() => git(root,'check-ignore','-q',host+'/skills/local'))
      }
      const load = name => import(pathToFileURL(join(repo,'cli',name+'.mjs')))
      const { prepare,execute,batch } = await load('sync')
      const env = (await load('state')).target({ target:root })
      async function remove(category) {
        if (!worktree) return run('uninstall',...args,'--category',category)
        const changes = batch(env,(await load('catalog')).loadCatalog().select([category]),'remove')
        execute(prepare(env,changes,location))
      }
      await remove('general')
      assert.doesNotMatch(read(file),/research/)
      git(root,'check-ignore','-q','.agents/skills/skill-craft')
      await remove('meta-skill')
      assert.deepEqual(readFileSync(file),bytes)
    })
  }
}

test('非 Git、旧参数、跳过不写入，子目录默认 exclude', t => {
  const { run, home, project } = fixture(t)
  const args = ['--yes','--category','general']
  run(...args,'--ignore','gitignore')
  assert.ok(!existsSync(join(project,'.gitignore')))
  git(home,'init','-q')
  assert.throws(() => run(...args,'--scope','global','--ignore','gitignore'), /已移除/)
  assert.ok(!existsSync(join(home,'.gitignore')))
  git(project,'init','-q')
  const file = join(project,'.git/info/exclude')
  const before = read(file)
  run(...args,'--ignore','skip')
  assert.equal(read(file),before)
  run(...args,'--target',join(project,'子目录 [x]'))
  git(project,'check-ignore','-q','子目录 [x]/.agents/skills/research')
})
