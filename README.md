# Helio-skills

The skills I personally use in real projects. One skill per directory under `skills/`.

## 目录

- `skills/<name>/` — 已升格、在真实项目中反复使用的 skill。
- `drafts/<name>/` — 开发中的 skill；`_dev/`、`_sources/` 入库作为升格证据，升格时整目录迁入 `skills/`。
- `CHANGELOG.md` — 仓库内唯一持久摘要。

## 在其他项目使用 skill

在本仓库根目录用 Node.js 18 或更高版本执行 `npm install`。可执行 `npm link` 注册全局命令，随后在目标项目运行 `helio-skills`。也可从目标项目直接执行 `node /path/to/Helio-skills/cli/index.mjs`。两种入口都从提供命令的本地克隆读取 skill。

在本仓库根目录执行以下命令，可在临时目录试用向导（macOS / Linux，无需全局注册）。子 shell 退出后会回到原目录，临时目录保留供检查。

```sh
cli="$PWD/cli/index.mjs"
demo="$(mktemp -d)" && (cd "$demo" && node "$cli")
# 再次进入同一个试用目录
(cd "$demo" && node "$cli")
```

命令可以全局注册，skill 只在目标项目内查看和分发。默认项目是启动目录。旧命令中的 `--scope project` 直接删去，指定其他项目用 `--target <dir>`。`--scope global` 已移除，全局查看请用对应 Agent，全局安装请手动管理。两种旧参数都会报错。

1. 选择「查看状态」「安装或调整 skill」或「更新独立副本」，核对项目路径。默认勾选 `.agents/skills` 和 `.claude/skills`，可单选或自定义。相对路径从项目根解析，绝对路径和目录链接也必须留在项目内。
2. 安装时用 ↑↓ 移动，空格补齐整类或取消全选，回车进入分类逐项选择。「全部 skill」操作相同。分类内空格切换，回车保存，Esc 撤销本次修改。外层 Esc 返回宿主选择，选「完成选择」继续。Ctrl+C 退出。
3. 各分类共享勾选，◻、◩、◼ 分别表示未选、部分和全选。初始选择是所选宿主中清单内托管项的并集。勾选会补齐缺失项，**取消勾选即可卸载**，可以全部取消。移除链接只删除入口。
4. 默认仅新增项使用所选方式。有转换时可主动统一所有勾选项。适用时先选 Git 忽略方式，再预览整批变更，确认默认选否。删除副本、转为链接或更新会丢失副本的本地修改，即使版本显示「最新」也可能有修改。非托管冲突保留并显示路径。

- **Link** 为默认模式。项目内编辑直接修改源仓库，源仓库更新后链接立即生效。
- **Copy** 创建独立副本。同模式重跑保留本地修改。`status` 按源仓库已提交的 skill 子目录判断版本，无法读取历史时显示 `unknown`。`update` 用当前本地源目录覆盖过期副本，刷新前请保留需要的本地修改。
- 项目级默认将具体路径加入 Git 本地 `info/exclude`，linked worktree 共享此文件。`--ignore gitignore` 改用仓库根目录的 `.gitignore`，`--ignore skip` 不改动忽略文件。

```sh
helio-skills validate
helio-skills status
helio-skills --category engineering,learning --yes
helio-skills --target ../demo --category general --mode copy --yes
helio-skills update --target ../demo
helio-skills uninstall --category meta-skill --host .agents/skills
helio-skills status --target ../demo --host custom
```

快捷安装和 `uninstall` 只处理指定分类，分类 ID 见 [catalog.json](catalog.json)，`all` 动态选择全部。快捷安装按指定模式处理该分类，默认链接。可重复传入 `--host` 替换默认宿主列表。`--yes` 跳过常规确认，包括 `update` 的覆盖确认。卸载副本或转为链接仍需在终端确认整批操作。用 `npm test` 运行离线测试，macOS / Linux 上可另用 Python 3.11+ 执行 `python3 tests/skills-wizard/acceptance.py` 走查真实 PTY。

## 开发流程

纯手动 git：分支、提交、PR、合并都由本人直接控制。原有的 workitem / graduation / iteration 自动化流程与两个门槛已于 2026-11-23 移除，自动化流程将重新设计。

在沙盒里试用 skill 时，可用 `node scripts/link-skill.mjs` 把 `.claude/skills/<skill>` 指向 worktree，结束后指回 `main`。
