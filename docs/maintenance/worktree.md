# 分支、Worktree 与本地链接

## 开发分支

主仓库根目录常驻唯一代码主干 `main`。需求和修复均从 `main` 创建独立的 `feat/*` 或 `fix/*` 分支。将分支名中的 `/` 换成 `-`，放入主仓库下 Git 忽略的 `.worktree/<branch-slug>/`。

例如，用户明确要求从本地 main 创建 `feat/add-foo` 时，在主仓库根目录执行 `git worktree add -b feat/add-foo .worktree/feat-add-foo main`。

不要常驻检出 `meta/specs`。同一分支被占用会导致[归档脚本](spec-lifecycle.md)无法在系统临时目录检出该分支。

## Hooks 与自动挂载

在仓库中用 `git config core.hooksPath .githooks` 启用本地 Hooks。新建 worktree 前就要启用，事后启用可手动同步。

- [post-checkout](../../.githooks/post-checkout) 只在首次检出分支时运行同步逻辑，普通分支切换或文件检出不会触发同步。需要 Node.js、`skills/` 和可用的链接脚本。Hook 调用 `node scripts/link-skill.mjs sync .`，将新工作树自身的 `skills/*` 挂到其 `.claude/skills/` 和 `.agents/skills/`，不挂载草稿。
- [pre-commit](../../.githooks/pre-commit) 校验 `CLAUDE.md` 固定指针，执行[过程文件门禁](spec-lifecycle.md)和 [Skill 触发检查](skill-lifecycle.md)。

## 手动管理链接

[链接脚本](../../scripts/link-skill.mjs) 在 Windows 使用目录 junction，在 POSIX 系统使用 symlink。两个宿主的链接目录均由 Git 忽略。以下命令只在用户明确要求相应操作时执行。

| 命令 | 作用范围 |
| --- | --- |
| `node scripts/link-skill.mjs sync [<worktree-path>]` | 将目标工作树的已升格 Skill 挂到该工作树，省略路径时使用当前工作树 |
| `node scripts/link-skill.mjs clean [<worktree-path>]` | 移除目标工作树的全部 Skill 链接，保留真实文件和目录 |
| `node scripts/link-skill.mjs status` | 默认查看主工作树的链接及目标状态 |
| `node scripts/link-skill.mjs remove <skill>` | 默认移除主工作树中该 Skill 的链接 |

指定单个宿主目录可追加 `--link-dir <dir>`。删除开发 worktree 前建议先用 `clean` 清理该工作树的链接，避免 Windows 递归删除时穿透 junction。若只移除单个链接，用 `remove` 配合 `--link-dir` 明确指定开发工作树内的宿主目录。
