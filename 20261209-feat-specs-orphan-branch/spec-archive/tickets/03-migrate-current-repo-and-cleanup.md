---
id: "03"
title: "本仓库落地新归档工作流并拆除旧 .spec/ 挂载设施"
depends_on: ["02"]
---

# 03: 本仓库落地新归档工作流并拆除旧 .spec/ 挂载设施

## What to build

使用 `init-project` 的新子模块在本仓库落地分支内 `.specs/` 与 `meta/specs` 归档工作流，并彻底拆除旧的 `.spec/` 本地 junction 挂载与未同步提醒设施：

- **新工作流与双层门禁落地**：为本仓库写入 `scripts/archive-spec.mjs` 与 `.github/workflows/` PR 门禁文件，向 `.githooks/pre-commit` 追加 `main` 分支禁止提交 `.specs/` 的拦截逻辑（保持原有 `CLAUDE.md` 固定指针校验完整不变），并确认或配置本仓库 GitHub 仅允许 Squash Merge。
- **旧挂载设施彻底拆除**：删除 `scripts/link-spec.mjs` 与 `.githooks/pre-push`，从 `.gitignore` 移除 `.spec` / `.spec/` 忽略条目，移除 `.rgignore` 中针对旧 `.spec/` junction 的放行规则（若无其余有效规则则清理该文件），并更新 `AGENTS.md` 中的目录结构与开发流程为新工作流（保持 `CLAUDE.md` 固定指针不变）。
- **历史兼容与完整验收**：确保 `meta/specs` 孤儿分支上既有的历史目录原样保留（不做物理 `archive/` 迁移，不改写提交历史），并完成本地 hook 行为与静态迁移验收，确认仓库内无新旧工作流残留矛盾。

## References

- [Spec](../spec.md)
- [ADR-0002](../../../docs/adr/0002-branch-local-specs-and-archive-only-orphan-branch.md)

## Acceptance criteria

- [ ] 本仓库已就位 `scripts/archive-spec.mjs` 与 `.github/workflows/` `.specs/` 门禁文件，且 GitHub 仓库已配置仅允许 Squash Merge（或已明确记录待人工开启项）。
- [ ] 本仓库 `.githooks/pre-commit` 在 `main` 分支阻断暂存 `.specs/` 的提交、在开发分支放行 `.specs/`，且 `CLAUDE.md` 固定指针不变式继续生效。
- [ ] `scripts/link-spec.mjs` 与 `.githooks/pre-push` 已删除，`.gitignore`、`.rgignore` 与 `AGENTS.md` 已完成改造，不再残留旧 `.spec/` 挂载或 `.worktree/_specs/` 流程矛盾，且 `CLAUDE.md` 未被修改。
- [ ] `meta/specs` 孤儿分支已有历史目录与提交历史保持完整不变。
