import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeFileSync, realpathSync } from 'node:fs'
import { fixture, git, commit, read } from './fixture.mjs'

test('按宿主补齐，保留本地副本，可无新增时统一', async t => {
  const { repo, project, a, b, skill, run } = fixture(t)
  git(repo,'init','-q')
  commit(repo)
  const load = file => import(pathToFileURL(join(repo,'cli',file+'.mjs')))
  const { desired, prepare, execute } = await load('sync')
  const { scan, target } = await load('state')
  const catalog = (await load('catalog')).loadCatalog()
  const env = target({ target:project })
  const sync = (env, changes) => execute(prepare(env,changes))
  const plan = (mode, names = ['research']) => desired(env,catalog,scan(env),names,mode)
  run('--host',a,'--category','general','--yes')
  const first = plan('copy')
  assert.equal(first.conversions,1)
  await sync(env, first.additionsOnly)
  assert.equal(realpathSync(join(a,'research')),skill('research'))
  const file = join(b,'research','SKILL.md')
  writeFileSync(file,'local')
  await sync(env,plan('link',['research','to-spec']).additionsOnly)
  assert.equal(read(file),'local')
  const last = plan('copy',['research','to-spec'])
  assert.equal(last.conversions,3)
  await sync(env,last.all)
  assert.equal(read(file),'local')
  assert.equal(scan(env).filter(e => e.kind === 'copy').length,4)
  assert.equal(plan('copy',[]).conversions,0)
})
