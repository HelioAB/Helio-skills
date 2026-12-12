#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { loadCatalog } from './catalog.mjs'
import { status, target } from './state.mjs'
import { apply, update } from './actions.mjs'
import { batch } from './sync.mjs'

async function main() {
  if (process.argv.slice(2).some(arg => /^--scope(=|$)/.test(arg)))
    throw Error('--scope 已移除。项目默认使用当前目录，可用 --target 指定项目。全局安装请手动管理')
  const string = { type: 'string' }
  const { values, positionals } = parseArgs({
    options: {
      ignore: string, mode: string, category: string, yes: { type: 'boolean' },
      target: string, host: { ...string, multiple: true }
    },
    allowPositionals: true
  })
  const catalog = loadCatalog()
  if (process.argv.length === 2) {
    if (!process.stdin.isTTY) throw Error('交互向导需要终端，快捷安装请指定 --category 和 --yes')
    const { wizard } = await import('./wizard.mjs')
    return wizard(catalog)
  }
  const [action = 'sync'] = positionals
  if (positionals.length > 1) throw Error('参数过多')
  if (action === 'validate') return console.log('清单有效', catalog.names.length)
  if (action === 'update' && (values.category || values.mode || values.ignore))
    throw Error('update 刷新选定宿主内的所有过期副本，仅支持 --target、--host 和 --yes')
  const env = target(values)
  if (!values.yes && !process.stdin.isTTY && ['sync','uninstall','update'].includes(action))
    throw Error('非交互操作请使用 --yes')
  if (action === 'update') return update(env, catalog, values.yes)
  if (action === 'status') {
    if (!process.stdout.isTTY) return status(env)
    const { summary } = await import('./display.mjs')
    return console.log(env.root + '\n' + summary(env))
  }
  if (!['sync', 'uninstall'].includes(action)) throw Error('未知操作 ' + action)
  if (!values.category) throw Error('请指定 --category')
  const names = catalog.select(values.category.split(','))
  const mode = action === 'uninstall' ? 'remove' : values.mode ?? 'link'
  if (!['link', 'copy'].includes(values.mode ?? 'link')) throw Error('无效模式')
  if (!['exclude','gitignore','skip'].includes(values.ignore ?? 'exclude')) throw Error('无效忽略方式')
  const changes = batch(env, names, mode)
  await apply(env, changes, values.ignore, values.yes)
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
