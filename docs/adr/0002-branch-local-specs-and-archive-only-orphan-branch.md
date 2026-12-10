# 分支内 `.specs/` 与只读孤儿分支 `meta/specs` 归档模式

我们放弃原有的“常驻 `.worktree/_specs/` + 本地 junction 挂载 `.spec/` + Commit SHA 双向索引”方案，改为在开发分支内直接跟踪 `.specs/` 目录（集中存放该需求的 spec、research、prototype 及多轮 QA 迭代产物），在合入 `main` 前通过独立脚本一次性归档到只读孤儿分支 `meta/specs` 并从代码分支删除。该模式默认纯本地：`meta/specs` 只建在本地、不推送，归档脚本默认本地模式，不产生任何远端副作用；没有远端的本地仓库同样适用。

门禁不再作为模式的强依赖前提，而是可选的加固，其中 GitHub 侧改为按项目显式开启：仓库的“仅允许 Squash Merge”限制与阻断含 `.specs/` 的 PR 的 CI 属于显式开启项，不开启也能完成归档。本地 `.githooks/pre-commit`（禁止直接向 `main` 提交 `.specs/`）是纯本地动作，默认安装，是无远端仓库唯一的兜底。Helio-skills 仓库自身选择开启全部加固：Squash Merge 限制、CI 门禁与本地 pre-commit。归档与门禁能力由`init-doc-lifecycle` 提供。

## Considered Options

- **常驻挂载 + `archive/` + Commit SHA 双向索引**：跨分支同步与三步闭环过重，维护 `link-spec.mjs`、junction 及 SHA 生命周期的成本远高于收益。
- **Git Tag 归档（无孤儿分支）**：虽零分支维护，但各需求快照割裂，既不便在 GitHub 网页横向翻阅，也无法通过单条 `git grep` 跨历史需求全文检索，且会永久锚定开发分支的中间二进制对象。
- **门禁默认全开**：对每个项目都配置 GitHub 合并策略并安装 CI，保护最周全；但引入远端副作用，对不采用 GitHub 或不需要门禁的项目是越界的默认值。

## Consequences

- `main` 分支工作树与提交历史保持纯净，且 Git 内容寻址去重配合 Squash Merge + 删除开发分支可避免过程文件双份冗余。
- `meta/specs` 仅作为已完成（或有调研价值的 `dropped`）需求的只读历史存档库，不再承担未建分支待办池职责；未建分支草稿放本地 `.scratch/<topic>/`，长期排期放 GitHub Issues。
- 未开启 Squash Merge 限制的项目若使用普通 Merge Commit，历史过程文件会残留在 `main` 的提交历史中；这是该项目自担的后果，本模式不替它兜底。
- `meta/specs` 默认不推送，换机器时历史归档不会自动跟随，需要时由用户显式推送。
