---
id: "01"
title: "实现 Spec 归档脚本模板与离线端到端测试"
depends_on: []
---

# 01: 实现 Spec 归档脚本模板与离线端到端测试

## What to build

在 `init-project` 技能中实现独立、可离线运行的 Spec 归档脚本模板（`archive-spec.mjs`），用于在开发分支合入 `main` 前一键将 `.specs/` 归档到只读孤儿分支 `meta/specs` 并清理当前分支：

- **临时 worktree 归档与原子性清理**：在系统临时目录中为 `meta/specs` 创建临时 worktree，将当前分支的 `.specs/` 拷贝至目标归档目录并提交；默认推送至远端（支持显式指定仅本地提交以便完全离线运行）；无论成功或失败均在 `finally` 中彻底移除临时 worktree 并清理临时目录，绝不在项目目录内创建常驻 worktree。仅在 `meta/specs` 提交（及所需推送）成功后，才对当前开发分支执行 `git rm -r .specs/` 并提交，防止归档失败导致过程文档丢失。
- **防呆校验**：在 `main`（或默认主干分支）运行、工作区或暂存区存在未提交改动、或 `.specs/` 目录不存在/为空时，拒绝执行并返回非零退出码，且不对任何分支产生修改。
- **目录命名与最小追溯元数据**：不写死单一目录命名格式，默认结合当前分支名沿用项目既有格式自动推导目标归档目录名，同时支持通过参数显式覆盖；commit message 仅记录最小追溯线索（来源分支、可选 `--pr` 编号、可选 `--dropped` 标记），不维护双向 Commit SHA。
- **隔离临时仓库端到端冒烟测试**：基于临时目录中的 `bare remote + working clone` 验证正常归档、防呆拦截、可选参数与离线模式下的可观测外部 Git 状态与临时资源清理。

## References

- [Spec](../spec.md)
- [ADR-0002](../../../docs/adr/0002-branch-local-specs-and-archive-only-orphan-branch.md)

## Acceptance criteria

- [ ] 在隔离临时仓库的 `feat/*` 分支运行归档脚本后，远端 `meta/specs` 落地目标目录且内容完整，当前分支 `.specs/` 已删除并提交，系统临时目录无残留且 `git worktree list` 仅剩主工作区。
- [ ] 在 `main` 分支执行、工作区/暂存区存在未提交改动、或 `.specs/` 不存在/为空时，脚本均返回非零退出码且不改动任何分支或提交历史。
- [ ] 支持显式覆盖目标归档目录名，并支持 `--pr`、`--dropped` 及离线仅本地提交模式；在无网络环境下能正确生成目标目录名与包含来源分支、可选 PR 号及 `dropped` 标记的 commit message。
- [ ] 归档提交或推送失败时，当前开发分支的 `.specs/` 保持原样未被删除，且临时 worktree 已被清理。
