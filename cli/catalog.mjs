import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isPreManifestTree } from './git.mjs'

export const source = dirname(dirname(fileURLToPath(import.meta.url)))

export function validSkillName(name) {
  return typeof name === 'string' &&
    name.length > 0 &&
    !name.includes('/') &&
    !name.includes('\\') &&
    !name.includes('\0') &&
    name !== '.' &&
    name !== '..'
}

export function validSkillEntry(root, name) {
  if (!validSkillName(name)) return false
  try {
    const skillsDir = join(root, 'skills')
    if (!lstatSync(skillsDir, { throwIfNoEntry: false })?.isDirectory()) return false
    const skillsReal = realpathSync(skillsDir)
    const entryPath = join(skillsDir, name)
    if (!lstatSync(entryPath, { throwIfNoEntry: false })?.isDirectory()) return false
    if (relative(realpathSync(entryPath), join(skillsReal, name)) !== '') return false
    return Boolean(lstatSync(join(entryPath, 'SKILL.md'), { throwIfNoEntry: false })?.isFile())
  } catch {
    return false
  }
}

export function skillEntryIdentity(root, name) {
  if (!validSkillEntry(root, name)) return
  const entryPath = join(root, 'skills', name)
  const dirInfo = lstatSync(entryPath)
  const mdInfo = lstatSync(join(entryPath, 'SKILL.md'))
  return {
    dir: [dirInfo.dev, dirInfo.ino, dirInfo.birthtimeMs],
    entry: [mdInfo.dev, mdInfo.ino, mdInfo.birthtimeMs]
  }
}

export function loadCatalog(root = source, { allowLegacyFlat = false } = {}) {
  const manifestPath = join(root, 'catalog.json')
  let raw
  try {
    raw = readFileSync(manifestPath, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT' && allowLegacyFlat) {
      if (!isPreManifestTree(root))
        throw Error('来源缺少 catalog.json，且无法证实为引入清单前的历史工作树：' + root)
      const skillsDir = join(root, 'skills')
      if (!lstatSync(skillsDir, { throwIfNoEntry: false })?.isDirectory())
        throw Error('缺少 skills 目录：' + root)
      const names = readdirSync(skillsDir, { withFileTypes: true })
        .map(d => d.name)
        .filter(name => validSkillEntry(root, name))
        .sort()
      return {
        mode: 'flat',
        categories: [],
        names,
        select(tags) {
          if (tags.includes('all')) return [...names]
          throw Error('历史无清单工作树不支持按分类选择')
        },
        raw: null
      }
    }
    throw error
  }
  const parsed = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.categories) ||
      !parsed.skills || typeof parsed.skills !== 'object' || Array.isArray(parsed.skills))
    throw Error('无效的 catalog.json 结构')
  const { categories, skills } = parsed
  const ids = new Set()
  for (const item of categories) {
    if (!item || typeof item !== 'object') throw Error('无效分类项')
    const { id, label, description } = item
    if (![id, label, description].every(v => typeof v === 'string' && v.trim()) ||
        id === 'all' || ids.has(id) || id.includes(',')) throw Error('无效或重复分类 ' + id)
    ids.add(id)
  }
  const skillsDir = join(root, 'skills')
  if (!lstatSync(skillsDir, { throwIfNoEntry: false })?.isDirectory())
    throw Error('缺少 skills 目录：' + root)
  const dirs = new Set(readdirSync(skillsDir, { withFileTypes: true })
    .filter(d => d.isDirectory()).map(d => d.name))
  const names = Object.keys(skills)
  for (const name of names) {
    if (!validSkillName(name)) throw Error('无效 skill 名 ' + name)
    if (!dirs.delete(name)) throw Error('缺少 skill 目录 ' + name)
    if (!validSkillEntry(root, name)) throw Error('来源 skill 已失效 ' + name)
    const tags = skills[name]?.categories
    if (!Array.isArray(tags) || !tags.length) throw Error('缺少分类 ' + name)
    for (const tag of tags) if (!ids.has(tag)) throw Error(name + ' 未定义分类 ' + tag)
  }
  if (dirs.size) throw Error('未登记 ' + [...dirs].join(', '))
  function select(tags) {
    for (const tag of tags) if (tag !== 'all' && !ids.has(tag)) throw Error('未知分类 ' + tag)
    return names.filter(name => tags.includes('all') || skills[name].categories.some(t => tags.includes(t)))
  }
  return { mode: 'manifest', categories, names, select, raw }
}
