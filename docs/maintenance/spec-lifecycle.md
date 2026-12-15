# 过程材料管理

## 选择存放位置

- 未建分支的草稿、调研和原型放在本地 `.scratch/<topic>/`，不纳入 Git。长期排期使用 GitHub Issues。
- 开发分支的 Spec、工单、research、prototype 和多轮 QA 记录随代码在 `.specs/` 中演进。例如本轮工单可放 `.specs/<topic>/tickets/`。
- `meta/specs` 是只读历史归档孤儿分支。归档脚本向其中追加快照，保留原有历史目录，不搬入 `archive/`。

## 合入 main 前归档

用户咨询归档方法时，说明归档目录如何命名、脚本会写入和删除哪些内容、是否推送以及怎样离线查询，不执行命令。

执行前确认用户授权涵盖相应提交、删除和远端操作。当前分支须为开发分支，工作区和暂存区干净，`.specs/` 非空，归档分支可用且未被其他 [worktree](worktree.md) 占用。

**默认命令 `node scripts/archive-spec.mjs` 会尝试从 origin 获取归档分支，并推送归档提交。** [归档 ADR](../adr/0002-branch-local-specs-and-archive-only-orphan-branch.md) 描述的纯本地模式需在当前[脚本](../../scripts/archive-spec.mjs)中显式指定。

1. 脚本在系统临时目录创建 worktree，检出 `meta/specs`，把整个 `.specs/` 的内容复制到新的归档目录，提交并按所选模式推送。
2. 脚本清理临时 worktree。归档提交和所需推送成功后，才从当前开发分支删除 `.specs/` 并创建清理提交。脚本不推送开发分支。
3. 完成归档和清理后，再按用户指示通过 Squash Merge 合入 `main`。本仓库只允许这种合并方式。

默认目录名为 `YYYYMMDD-<branch-slug>`，日期取本地时间。分支名中除英文字母、数字、点、下划线和连字符外的字符替换为连字符，连续连字符合并并去掉首尾连字符。例如 `feat/add-foo` 对应 `20261209-feat-add-foo`。

| 选项 | 用途 |
| --- | --- |
| `--dry-run` | 校验输入并预览计划，不写 Git 状态，也不验证推送能否成功 |
| `--local-only` 或 `--no-push` | 跳过获取和推送，仍在本地提交归档、删除过程文件并提交清理 |
| `--dir <name>` 或 `--name <name>` | 覆盖目录名，目标已存在时需另选名称 |
| `--pr <number>` | 在归档提交信息中记录 PR 编号 |
| `--dropped` | 标记已放弃但值得归档的需求 |
| `--remote <name>` | 指定远端，默认 `origin` |
| `--specs-branch`、`--specs-dir`、`--main-branch` | 分别指定归档分支、过程目录和受保护主干，默认使用 `meta/specs`、`.specs` 和自动识别的主干 |

## 门禁与离线查询

启用 [Hooks](worktree.md) 后，[pre-commit](../../.githooks/pre-commit) 在 `main` 拦截暂存的 `.specs/` 新增、复制、修改和重命名，开发分支可提交过程文件。目标为 `main` 的 PR 还会由 [specs-guard.yml](../../.github/workflows/specs-guard.yml) 检查 HEAD 文件树和相对基线的差异，发现残留过程文件时阻断。

本地已有归档分支时，用 `git ls-tree -r --name-only meta/specs` 查找实际路径，再用 `git show meta/specs:<dir>/spec.md` 离线阅读。若快照保留了主题子目录，使用 `git show meta/specs:<dir>/<topic>/spec.md`。查询无需检出分支。
