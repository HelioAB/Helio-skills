import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cpSync, existsSync, writeFileSync, realpathSync } from 'node:fs'
import { fixture, git, commit, read } from './fixture.mjs'

test('Manage 按宿主与 skill 保留目标状态，新增别项不补齐缺失目录，详情单改属性保留原值', async t => {
  const { repo, project, a, b, skill, run } = fixture(t)
  cpSync(new URL('../../node_modules/', import.meta.url), join(repo, 'node_modules'), { recursive: true })
  git(repo, 'init', '-q', '-b', 'main')
  commit(repo)
  const load = file => import(pathToFileURL(join(repo, 'cli', file + '.mjs')))
  const { prepare, execute } = await load('sync')
  const { scanBaseline, target, scan } = await load('state')
  const { worktrees, requireMainWorktree } = await load('git')
  const { createManageModel, manageDetail, buildManageItems } = await load('picker')
  const mainCatalog = (await load('catalog')).loadCatalog()
  const sources = worktrees()
  const mainSource = requireMainWorktree(sources)
  const env = target({ target: project })

  // Host a has general as links; host b has grill-x as local-edited copy
  run('--host', a, '--category', 'general', '--yes')
  run('--host', b, '--category', 'general', '--mode', 'copy', '--yes')
  const localFile = join(b, 'grill-x', 'SKILL.md')
  writeFileSync(localFile, 'local')

  // Remove research from host b so research is partial (only in host a)
  execute(prepare(env, [{ host: b, name: 'research', installed: false }]), () => {})
  assert.ok(!existsSync(join(b, 'research')))

  // In Manage: add to-spec via Space -> must NOT auto-fill research in host b or touch grill-x copy
  const model1 = createManageModel(mainCatalog, scanBaseline(env, sources), env, sources, mainSource)
  model1.toggleSkill('to-spec')
  execute(prepare(env, buildManageItems(model1)), () => {})
  assert.equal(realpathSync(join(a, 'research')), skill('research'))
  assert.ok(!existsSync(join(b, 'research')))
  assert.equal(read(localFile), 'local')
  assert.equal(realpathSync(join(a, 'to-spec')), skill('to-spec'))
  assert.equal(realpathSync(join(b, 'to-spec')), skill('to-spec'))

  // In Manage Detail: change research (partial) to copy -> converts host a only, still does NOT fill host b
  const model2 = createManageModel(mainCatalog, scanBaseline(env, sources), env, sources, mainSource)
  const detail = manageDetail(model2, 'research')
  detail.key('down')
  detail.key('space') // copy
  assert.equal(detail.save().changed, true)
  execute(prepare(env, buildManageItems(model2)), () => {})
  assert.equal(scan(env).find(e => e.host === a && e.name === 'research')?.kind, 'copy')
  assert.ok(!existsSync(join(b, 'research')))
  assert.equal(read(localFile), 'local')
})
