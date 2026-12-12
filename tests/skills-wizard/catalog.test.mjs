import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { loadCatalog } from '../../cli/catalog.mjs'

test('真实分类与并集', () => {
  const { select } = loadCatalog()
  assert.deepEqual(select(['engineering']), ['grill-x','to-spec','to-tickets','session-log','research'])
  assert.deepEqual(select(['learning']), ['grill-x','research','flashcard-extract'])
  assert.deepEqual(select(['general']), ['grill-x','session-log','research'])
  assert.deepEqual(select(['meta-skill']), ['skill-craft'])
  assert.equal(new Set(select(['engineering','learning'])).size, 6)
  assert.equal(select(['all']).length, 7)
})

test('双向校验和动态 all', t => {
  const root = mkdtempSync(join(tmpdir(), 'catalog-'))
  t.after(() => rmSync(root, { recursive: true }))
  mkdirSync(join(root, 'skills', 'sample'), { recursive: true })
  function load(skills) {
    const categories = [{ id: 'new', label: '新', description: '示例' }]
    writeFileSync(join(root, 'catalog.json'), JSON.stringify({ categories, skills }))
    return loadCatalog(root)
  }
  assert.throws(() => load({}), /sample/)
  assert.throws(() => load({ ghost: {} }), /ghost/)
  assert.throws(() => load({ sample: { categories: ['wrong'] } }), /sample.*wrong/)
  assert.deepEqual(load({ sample: { categories: ['new'] } }).select(['all']), ['sample'])
})
