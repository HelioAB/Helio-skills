---
id: "02"
title: "扩展 init-project 跨项目 Spec 归档与双层门禁初始化子模块"
depends_on: ["01"]
---

# 02: 扩展 init-project 跨项目 Spec 归档与双层门禁初始化子模块

## What to build

在 `init-project` 技能中新增 Spec 归档与主干门禁初始化/校准子模块，保持渐进式按需加载架构，使任意项目可通过单次触发完成初始化或幂等校准：

- **能力路由与参考文档**：在 `init-project` 的 `SKILL.md` 能力路由表中注册新触发场景，并在 `references/` 下补充子模块文档，明确适用前提、脚本参数、幂等校准行为及离线/无权限时的人工收尾步骤（如在 GitHub 仓库设置中手动开启仅允许 Squash Merge）。
- **确定性初始化与幂等校准脚本**：
  - 初始化只读孤儿分支 `meta/specs`（若已存在则原样保留，不破坏已有历史目录）；
  - 将 `archive-spec.mjs` 模板复制到目标项目的 `scripts/archive-spec.mjs`（重复校准时可覆盖升级），确保单项目仓库自足；
  - 生成面向 `main` 的 GitHub Actions PR 门禁 workflow，当 PR 变更或 HEAD 树中仍包含 `.specs/` 时以非零状态失败并提示先运行 `node scripts/archive-spec.mjs`；
  - 配置 `.githooks/pre-commit` 并启用 `git config core.hooksPath .githooks`：在 `main` 分支暂存区包含 `.specs/` 时阻断提交，在 `feat/*` / `fix/*` 分支放行 `.specs/`，且完整保留目标仓库既有 `pre-commit` 检查逻辑，重复运行不产生重复片段；
  - 在 `gh` / 网络可用时配置 GitHub 仓库仅允许 Squash Merge（关闭 Merge Commit 与 Rebase Merge），不可用时清晰输出人工收尾指引而不静默失败；
  - 按目标项目现状更新 `.gitignore`（确保 `.specs/` 可被追踪）与 `AGENTS.md` 中的工作流说明。
- **隔离临时仓库端到端冒烟测试**：覆盖首次初始化、重复校准幂等性、以及本地 `.githooks/pre-commit` 在 `main` 阻断 / `feat/*` 放行 / 既有 hook 逻辑保留等外部可观测行为。

## References

- [Spec](../spec.md)
- [ADR-0001](../../../docs/adr/0001-local-first-spec-and-external-publishing.md)
- [ADR-0002](../../../docs/adr/0002-branch-local-specs-and-archive-only-orphan-branch.md)

## Acceptance criteria

- [ ] `init-project` 的 `SKILL.md` 路由表与新增 `references/` 文档准确描述触发场景、脚本参数、幂等校准行为与人工收尾项，且与脚本实际行为一致。
- [ ] 在隔离临时仓库（bare remote + working clone）执行初始化脚本后，自动完成 `meta/specs` 初始化、`scripts/archive-spec.mjs` 分发、GitHub Actions 门禁文件生成、`.githooks/pre-commit` 配置与 `core.hooksPath` 启用，且重复执行保持幂等不产生重复配置。
- [ ] 本地 hook 端到端测试通过：在 `main` 分支暂存 `.specs/` 文件提交被阻断，在 `feat/*` 分支提交 `.specs/` 正常放行，且目标仓库原有的 `pre-commit` 检查逻辑继续生效。
- [ ] GitHub Actions 门禁配置在 PR 含 `.specs/` 时判定失败并给出归档提示、不含 `.specs/` 时放行；在无网络或无 `gh` 权限时，Squash Merge 配置优雅降级为明确的人工收尾提示。
