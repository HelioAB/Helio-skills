# `spec-archive` 测试套件与验收指南

本目录对应 [spec.md](file:///D:/11__Deliverables/D-003__HelioAB-Personally-Use-Skills/.worktree/add-prototype-skill/.specs/spec-archive/spec.md) 的自动化端到端测试与非代码静态/迁移验收清单。

## 目录结构

```text
tests/spec-archive/
├── README.md   # 本说明与人工/云端验收清单
└── run.mjs     # 零依赖 Node (>=18) 自动化测试套件（隔离临时仓库 E2E + 静态迁移检查）
```

## 运行自动化测试（实现完成后执行）

```pwsh
# 运行全部 4 组测试
node tests/spec-archive/run.mjs

# 按组运行
node tests/spec-archive/run.mjs --e2e     # scripts/archive-spec.mjs 临时仓端到端测试
node tests/spec-archive/run.mjs --hooks   # .githooks/pre-commit 门禁测试
node tests/spec-archive/run.mjs --init    # init-project 初始化脚本 E2E 与幂等校准
node tests/spec-archive/run.mjs --repo    # 本仓库改造清理与 init-project 接线静态检查
```

### 可选环境变量覆盖

`spec.md` 未强约束的参数名或路径在 `run.mjs` 顶部集中声明，如实现选用了不同名称，可通过环境变量覆盖后再跑：

| 环境变量 | 默认值 | 说明 |
|---|---|---|
| `ARCHIVE_SCRIPT` | `<repo>/scripts/archive-spec.mjs` | 归档脚本路径 |
| `INIT_PROJECT_DIR` | `D:\11__Deliverables\D-001__init-project-env` | `init-project` 技能目录 |
| `INIT_SCRIPT` | 自动探测 `INIT_PROJECT_DIR/scripts/*spec*.mjs` | 初始化脚本路径 |
| `ARCHIVE_NAME_FLAG` | `--name` | 覆盖目标归档目录名的参数 |
| `ARCHIVE_PR_FLAG` | `--pr` | 传入 PR 号的参数 |
| `ARCHIVE_DROPPED_FLAG` | `--dropped` | 标记中途放弃分支的参数 |
| `ARCHIVE_NO_PUSH_FLAG` | `--no-push` | 离线仅本地提交的参数 |

## 自动化测试覆盖矩阵

| 分组 | 用例 | 对应 Spec 要求 |
|---|---|---|
| `e2e` | 正常 `feat/*` 归档（含多轮子目录 `r1/`、`r2/`） | 写入远端 `meta/specs`、保留既有历史目录、删除并提交本地 `.specs/`、commit message 含来源分支、`git worktree list` 仅剩主工作区、无 `.worktree/_specs/`、临时目录无残留 |
| `e2e` | `main` 分支拦截 | 在 `main` 分支执行返回非零退出码且不改动任何分支 |
| `e2e` | 脏工作区拦截 | 未暂存修改、已暂存未提交、未跟踪文件均返回非零退出码且不改动任何分支 |
| `e2e` | 缺少或空 `.specs/` 拦截 | `.specs/` 不存在或为空目录时返回非零退出码且不改动任何分支 |
| `e2e` | 推送失败安全 | `meta/specs` push 失败时返回非零退出码，本地 `.specs/` 保持完整不丢失，且 `finally` 清理临时 worktree |
| `e2e` | 可选参数与离线模式 | 无 remote 离线环境下支持自定义目录名、`--pr`、`--dropped`，正确写入目录名与 commit message |
| `hooks` | `.githooks/pre-commit` 主干防污染 | `main` 暂存 `.specs/` 被阻断；`main` 普通文件放行；`feat/*` 暂存 `.specs/` 放行 |
| `hooks` | `CLAUDE.md` 指针不变式 | 篡改 `CLAUDE.md` 时提交仍被阻断 |
| `init` | 跨项目初始化与幂等校准 | 在全新临时仓初始化 `meta/specs`、`.githooks/pre-commit`、`core.hooksPath`、Actions 门禁、`scripts/archive-spec.mjs`，跑通归档，再二次运行验证不破坏已有 `meta/specs` 历史与自定义 hook 规则 |
| `repo` | Actions 门禁与本仓迁移静态检查 | 核对 `.github/workflows/`、`scripts/link-spec.mjs`、`.githooks/pre-push`、`.rgignore`、`.gitignore`、`AGENTS.md`、`CLAUDE.md` 及 `init-project` 路由表与文档 |

## 人工与云端收尾验收清单

以下项目依赖真实 GitHub 仓库或人工语义审阅，请在自动化测试全部通过后逐项核对：

- [ ] **GitHub 合并策略**：在 GitHub 仓库 Settings 中确认已关闭 Merge Commit 与 Rebase Merge，仅保留 **Squash Merge**。
- [ ] **GitHub Actions 真实 PR 验证**：
  - [ ] 发起一个包含 `.specs/` 文件的测试 PR 指向 `main`，确认 CI 门禁失败并输出指引运行 `node scripts/archive-spec.mjs`。
  - [ ] 运行归档脚本删除 `.specs/` 并推送后，确认同一 PR 的 CI 门禁转为通过。
- [ ] **本仓库 `meta/specs` 历史完整性**：执行 `git ls-tree --name-only meta/specs`，确认既有历史目录全部原样保留，未发生物理迁移或历史改写。
- [ ] **`init-project` 文档一致性**：人工对照阅读 `D:\11__Deliverables\D-001__init-project-env\SKILL.md` 与新增 `references/*.md`，确认参数说明、幂等行为和离线人工收尾项（手动开启 Squash Merge）与脚本实际行为完全一致。
