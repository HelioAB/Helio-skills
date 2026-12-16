import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const source = dirname(dirname(fileURLToPath(import.meta.url)))

export function loadCatalog(root = source) {
  const { categories, skills } = JSON.parse(readFileSync(join(root, 'catalog.json'), 'utf8'))
  const ids = new Set()
  for (const { id, label, description } of categories) {
    if (![id, label, description].every(v => typeof v === 'string' && v.trim()) ||
        id === 'all' || ids.has(id) || id.includes(',')) throw Error('无效或重复分类 ' + id)
    ids.add(id)
  }
  const dirs = new Set(readdirSync(join(root, 'skills'), { withFileTypes: true })
    .filter(d => d.isDirectory()).map(d => d.name))
  const names = Object.keys(skills)
  for (const name of names) {
    if (!dirs.delete(name)) throw Error('缺少 skill 目录 ' + name)
    const tags = skills[name].categories
    if (!Array.isArray(tags) || !tags.length) throw Error('缺少分类 ' + name)
    for (const tag of tags) if (!ids.has(tag)) throw Error(name + ' 未定义分类 ' + tag)
  }
  if (dirs.size) throw Error('未登记 ' + [...dirs].join(', '))
  function select(tags) {
    for (const tag of tags) if (tag !== 'all' && !ids.has(tag)) throw Error('未知分类 ' + tag)
    return names.filter(name => tags.includes('all') || skills[name].categories.some(t => tags.includes(t)))
  }
  return { mode: 'manifest', categories, names, select }
}
