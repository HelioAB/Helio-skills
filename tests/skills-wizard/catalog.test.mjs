import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { loadCatalog, validSkillEntry, validSkillName } from '../../cli/catalog.mjs'
import { isPreManifestTree, mainWorktree, requireMainWorktree, worktrees } from '../../cli/git.mjs'
import { scanHostReliable } from '../../cli/state.mjs'
import { git, link } from './fixture.mjs'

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
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'skills', 'sample'), { recursive: true })
  writeFileSync(join(root, 'skills', 'sample', 'SKILL.md'), 'sample')
  function load(skills) {
    const categories = [{ id: 'new', label: '新', description: '示例' }]
    writeFileSync(join(root, 'catalog.json'), JSON.stringify({ categories, skills }))
    return loadCatalog(root)
  }
  assert.throws(() => load({}), /sample/)
  assert.throws(() => load({ ghost: {} }), /ghost/)
  assert.throws(() => load({ sample: { categories: ['wrong'] } }), /sample.*wrong/)
  const loaded = load({ sample: { categories: ['new'] } })
  assert.equal(loaded.mode, 'manifest')
  assert.equal(typeof loaded.raw, 'string')
  assert.deepEqual(loaded.select(['all']), ['sample'])

  // Missing SKILL.md is rejected
  rmSync(join(root, 'skills', 'sample', 'SKILL.md'))
  assert.throws(() => load({ sample: { categories: ['new'] } }), /来源 skill 已失效/)

  // Symlink impostor in skills/ is rejected
  const external = mkdtempSync(join(tmpdir(), 'catalog-ext-'))
  t.after(() => rmSync(external, { recursive: true, force: true }))
  writeFileSync(join(external, 'SKILL.md'), 'impostor')
  rmSync(join(root, 'skills', 'sample'), { recursive: true })
  link(external, join(root, 'skills', 'sample'))
  assert.equal(validSkillEntry(root, 'sample'), false)
  assert.throws(() => load({ sample: { categories: ['new'] } }), /缺少 skill 目录|来源 skill 已失效/)
})

test('清单引入前提交、现代树删清单、浅克隆、坏清单与草稿对照', t => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'catalog-history-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))

  // 1. Pre-manifest commit (never had catalog.json in HEAD or ancestors)
  const repo = join(dir, 'repo')
  mkdirSync(join(repo, 'skills', 'legacy-a'), { recursive: true })
  writeFileSync(join(repo, 'skills', 'legacy-a', 'SKILL.md'), 'legacy-a')
  mkdirSync(join(repo, 'skills', 'no-entry'), { recursive: true })
  mkdirSync(join(repo, 'drafts', 'draft-only'), { recursive: true })
  writeFileSync(join(repo, 'drafts', 'draft-only', 'SKILL.md'), 'draft')
  git(repo, 'init', '-q', '-b', 'main')
  git(repo, 'add', '.')
  git(repo, 'commit', '-qm', 'pre-manifest')
  const preSha = git(repo, 'rev-parse', 'HEAD')

  assert.equal(isPreManifestTree(repo), true)
  assert.throws(() => loadCatalog(repo), /ENOENT/)
  const flat = loadCatalog(repo, { allowLegacyFlat: true })
  assert.equal(flat.mode, 'flat')
  assert.equal(flat.raw, null)
  assert.deepEqual(flat.categories, [])
  assert.deepEqual(flat.names, ['legacy-a'])
  assert.deepEqual(flat.select(['all']), ['legacy-a'])
  assert.throws(() => flat.select(['general']), /不支持按分类/)
  assert.equal(validSkillName('../drafts/draft-only'), false)
  assert.equal(validSkillEntry(repo, 'draft-only'), false)
  assert.equal(validSkillEntry(repo, 'no-entry'), false)

  // 2. Shallow clone of pre-manifest repo refuses downgrade (insufficient history)
  const shallow = join(dir, 'shallow')
  git(dir, 'clone', '-q', '--depth', '1', pathToFileURL(repo).href, shallow)
  assert.equal(isPreManifestTree(shallow), false)
  assert.throws(() => loadCatalog(shallow, { allowLegacyFlat: true }), /无法证实/)

  // 3. Non-git directory refuses downgrade
  const nonGit = join(dir, 'non-git')
  mkdirSync(join(nonGit, 'skills', 'legacy-a'), { recursive: true })
  writeFileSync(join(nonGit, 'skills', 'legacy-a', 'SKILL.md'), 'legacy-a')
  assert.equal(isPreManifestTree(nonGit), false)
  assert.throws(() => loadCatalog(nonGit, { allowLegacyFlat: true }), /无法证实/)
  assert.throws(() => worktrees(nonGit, { strict: true }))

  // 4. Modern tree with manifest, then deleted manifest -> refuses downgrade
  rmSync(join(repo, 'skills', 'no-entry'), { recursive: true })
  writeFileSync(join(repo, 'catalog.json'), JSON.stringify({
    categories: [{ id: 'core', label: '核心', description: '核心分类' }],
    skills: { 'legacy-a': { categories: ['core'] } }
  }))
  git(repo, 'add', '.')
  git(repo, 'commit', '-qm', 'add-manifest')
  assert.equal(loadCatalog(repo, { allowLegacyFlat: true }).mode, 'manifest')

  // Delete catalog.json in working tree
  rmSync(join(repo, 'catalog.json'))
  assert.equal(isPreManifestTree(repo), false)
  assert.throws(() => loadCatalog(repo, { allowLegacyFlat: true }), /无法证实/)

  // Even after committing deletion of catalog.json, ancestor history has it -> refuses downgrade
  git(repo, 'add', '-A')
  git(repo, 'commit', '-qm', 'delete-manifest')
  assert.equal(isPreManifestTree(repo), false)
  assert.throws(() => loadCatalog(repo, { allowLegacyFlat: true }), /无法证实/)

  // 5. Bad manifest & unreadable manifest (directory) never fall back to flat
  writeFileSync(join(repo, 'catalog.json'), '{bad json')
  assert.throws(() => loadCatalog(repo, { allowLegacyFlat: true }))
  rmSync(join(repo, 'catalog.json'))
  mkdirSync(join(repo, 'catalog.json'))
  assert.throws(() => loadCatalog(repo, { allowLegacyFlat: true }))
  rmSync(join(repo, 'catalog.json'), { recursive: true })

  // 6. Worktree checked out at pre-manifest commit still allows flat fallback
  const oldWt = join(dir, 'old-wt')
  git(repo, 'worktree', 'add', '-q', '-b', 'legacy-branch', oldWt, preSha)
  const oldFlat = loadCatalog(oldWt, { allowLegacyFlat: true })
  assert.equal(oldFlat.mode, 'flat')
  assert.deepEqual(oldFlat.names, ['legacy-a'])

  // 7. mainWorktree / requireMainWorktree & scanHostReliable hooks
  const wts = worktrees(repo, { strict: true })
  assert.equal(mainWorktree(wts)?.path, repo)
  assert.equal(requireMainWorktree(wts).branch, 'main')
  assert.equal(mainWorktree(wts.filter(w => w.branch !== 'main')), undefined)
  assert.throws(() => requireMainWorktree(wts.filter(w => w.branch !== 'main')), /main/)

  const emptyHost = join(dir, 'empty-host')
  mkdirSync(emptyHost)
  assert.deepEqual(scanHostReliable(emptyHost, wts), [])
  assert.throws(() => scanHostReliable(join(dir, 'missing-host'), wts), /不存在/)
  const fileHost = join(dir, 'file-host')
  writeFileSync(fileHost, 'not-a-dir')
  assert.throws(() => scanHostReliable(fileHost, wts), /不是目录/)
})
