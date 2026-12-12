import { prepare } from '../../cli/sync.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fixture, link } from './fixture.mjs'
import { summary } from '../../cli/display.mjs'
import { preview } from '../../cli/wizard.mjs'
import { origin, target } from '../../cli/state.mjs'

test('相同宿主合并，普通文件隐藏，差异分开展示', t => {
  const { project, a, b } = fixture(t)
  const env = target({ target: project })
  for (const host of [a, b]) {
    mkdirSync(host, { recursive: true })
    link(origin('research'), join(host, 'research'))
  }
  writeFileSync(join(a, '.DS_Store'), '')
  const text = summary(env)
  assert.equal(text.match(/research/g).length, 1)
  assert.ok(!text.includes(project))
  assert.doesNotMatch(text, /DS_Store/)
  assert.match(text, /agents.*claude/)
  mkdirSync(join(a, 'local'))
  assert.equal(summary(env).match(/research/g).length, 2)
  assert.match(summary(env), /非托管目录.*local/)
})

test('预览区分模式转换、卸载和不变项', t => {
  const { project, a } = fixture(t)
  mkdirSync(a, { recursive: true })
  link(origin('research'), join(a, 'research'))
  const show = mode => preview(prepare(target({ target: project }), [{ host: a, name: 'research', mode }], 'skip'))
  assert.equal(show('link'), '')
  assert.match(show('copy'), /链接 → 独立副本.*research/)
  assert.match(show('remove'), /链接 → 卸载.*research/)
})
