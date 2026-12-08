# 分支内 `.specs/` 与只读孤儿分支 `meta/specs` 归档模式

我们放弃原有的“常驻 `.worktree/_specs/` + 本地 junction 挂载 `.spec/` + Commit SHA 双向索引”方案，改为在开发分支内直接跟踪 `.specs/` 目录（集中存放该需求的 spec、research、prototype 及多轮 QA 迭代产物），在合入 `main` 前通过独立脚本一次性归档到只读孤儿分支 `meta/specs` 并从代码分支删除，最终通过 Squash Merge 合入 `main`。该模式由双层门禁兜底：GitHub 仓库配置限制仅允许 Squash Merge 并通过 CI 阻断含 `.specs/` 的 PR，同时在本地 `.githooks/pre-commit` 中禁止直接向 `main` 提交 `.specs/`。

## Considered Options

- **常驻挂载 + `archive/` + Commit SHA 双向索引**：跨分支同步与三步闭环过重，维护 `link-spec.mjs`、junction 及 SHA 生命周期的成本远高于收益。
- **Git Tag 归档（无孤儿分支）**：虽零分支维护，但各需求快照割裂，既不便在 GitHub 网页横向翻阅，也无法通过单条 `git grep` 跨历史需求全文检索，且会永久锚定开发分支的中间二进制对象。

## Consequences

- `main` 分支工作树与提交历史保持纯净，且 Git 内容寻址去重配合 Squash Merge + 删除开发分支可避免过程文件双份冗余。
- `meta/specs` 仅作为已完成（或有调研价值的 `dropped`）需求的只读历史存档库，不再承担未建分支待办池职责；未建分支草稿放本地 `.scratch/<topic>/`，长期排期放 GitHub Issues。
- 本模式强依赖 Squash Merge 约束；若绕过门禁使用普通 Merge Commit，历史过程文件会残留在 `main` 的提交历史中。
