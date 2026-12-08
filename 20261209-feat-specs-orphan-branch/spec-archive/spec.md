# 分支内 `.specs/` 与只读孤儿分支 `meta/specs` 归档工作流及跨项目初始化能力

## Problem Statement

当前仓库通过常驻 `.worktree/_specs/`、本地 junction 挂载（`.spec/`）与 `scripts/link-spec.mjs` 在孤儿分支 `meta/specs` 上同步阶段性 Spec，不仅在日常开发期引入了跨分支编辑、软链维护和未同步提醒负担，在归档治理时还会衍生目录视觉污染、断链风险与 Commit SHA 哈希循环依赖。同时，个人维护的多个项目均需要一套低摩擦、可复用的过程文档归档与主干防污染纪律，而目前缺少跨项目统一初始化与自动门禁机制。

## Solution

将开发期过程产物（Spec、research、prototype 及多轮 QA 迭代记录）直接放入开发分支的 `.specs/` 目录随代码演进，合入 `main` 前通过独立脚本一次性归档到只读孤儿分支 `meta/specs` 并从代码分支删除，再通过 Squash Merge 合入 `main`，由云端与本地双层门禁自动兜底纪律。同时将一次性项目初始化与校准能力作为新子模块并入 `init-project` 技能，以便在后续所有项目中一键复用，并在本仓库彻底拆除旧挂载设施。

## Expected Behaviors

1. **探索与建分支前**：未建分支前的 `grill` / `research` / `prototype` 临时产物存放在 `.scratch/<topic>/`（gitignored）；需要跨设备或长期排期的未建分支待办放在 GitHub Issues，`meta/specs` 不再承担待办池职责。
2. **分支内开发与多轮 QA 迭代**：切出 `feat/*` 或 `fix/*` 分支后，将本次需求的 Spec、research 与 prototype 全部放入 `.specs/` 并正常随代码提交；单轮需求可直接平铺，未通过 QA 需追加调研/原型/规格时按轮次组织（如 `r1/`、`r2/` 或 `r1-`/`r2-` 前缀）。
3. **Merge 前一键归档与清理**：在开发分支运行 `node scripts/archive-spec.mjs` 后，脚本自动完成校验、通过系统临时目录创建临时 worktree 写入 `meta/specs` 并推送、随后立即销毁临时 worktree，并在当前开发分支执行 `git rm -r .specs/` 且提交。
4. **防呆与灵活参数**：归档脚本在 `main` 分支、工作区存在未提交改动或缺少 `.specs/` 目录时必须拒绝执行；目标归档目录名默认按项目既有格式自动推导并支持传参覆盖，PR 号与 `--dropped` 标记均为可选且完全支持离线运行。
5. **中途放弃（`dropped`）分支处理**：有调研价值的放弃分支可通过归档脚本附带 `--dropped` 标记归档到 `meta/specs` 供后续参考；无留存价值的直接删除分支。
6. **双层自动门禁**：
   - 云端：GitHub 仓库限制仅允许 Squash Merge，且 GitHub Actions workflow 检测到目标为 `main` 的 PR 中仍包含 `.specs/` 时阻断合并。
   - 本地：`.githooks/pre-commit` 禁止在 `main` 分支直接提交 `.specs/`，同时在 `feat/*` / `fix/*` 分支放行 `.specs/`，且不破坏本仓库原有的 `CLAUDE.md` 指针检查。
7. **跨项目一键初始化与校准**：在任意项目触发 `init-project` 的新子模块时，可完成 `meta/specs` 孤儿分支初始化、`.githooks/pre-commit` 配置与 `core.hooksPath .githooks` 启用、GitHub Actions 门禁文件生成、GitHub 仓库 Squash Merge 限制配置（可用时）、`scripts/archive-spec.mjs` 复制写入，以及按目标项目实际情况更新 `.gitignore` 与 `AGENTS.md`。
8. **本仓库旧设施彻底清理**：移除旧 `.spec/` 挂载脚本、旧 `pre-push` 提醒与 `.rgignore` 放行规则，同时保持 `meta/specs` 分支已有历史目录完整不变。

## Implementation Decisions

### 1. 跨项目初始化子模块（`init-project` 扩展）

- **Contract Anchor Paths**：
  - `D:\11__Deliverables\D-001__init-project-env\SKILL.md`：在能力路由表中注册新触发场景（Spec 归档与主干门禁初始化/校准），保持渐进式按需加载架构。
  - `D:\11__Deliverables\D-001__init-project-env\references\`：新增子模块说明文档，定义适用前提、脚本参数、幂等校准行为及人工收尾项（如离线时手动在 GitHub 开启仅允许 Squash Merge）。
  - `D:\11__Deliverables\D-001__init-project-env\scripts\`：新增确定性初始化脚本与 `archive-spec.mjs` 模板文件。
- **分发模式**：初始化脚本将 `archive-spec.mjs` 复制到目标项目的 `scripts/archive-spec.mjs`，保证单项目仓库自足；后续脚本升级时重新运行 `init-project` 校准覆盖。

### 2. 归档脚本契约（`scripts/archive-spec.mjs`）

- **写入机制**：使用 Git 临时 worktree（在系统临时目录创建 `meta/specs` worktree → 拷贝 `.specs/` 到目标目录 → commit 并 push → 在 `finally` 块中移除临时 worktree 并清理临时目录），绝不在项目内创建常驻 `.worktree/_specs/`。
- **目录命名与元数据**：不写死单一目录命名格式，默认结合当前分支名沿用项目既有格式，同时提供显式覆盖参数；commit message 仅记录最小追溯线索（来源分支、可选 PR 号、可选 `dropped` 标记），不维护双向 Commit SHA。
- **前置校验与失败安全**：
  - 禁止在 `main`（或默认主干分支）上运行；
  - 禁止在工作区/暂存区存在未提交改动时运行；
  - 禁止在 `.specs/` 不存在或为空时运行；
  - 仅在 `meta/specs` 提交（及推送，除非显式指定仅本地提交）成功后，才对当前分支执行 `git rm -r .specs/` 并提交，避免数据丢失。

### 3. 双层纪律门禁

- **GitHub Actions workflow（Contract Anchor Path：`.github/workflows/`）**：在面向 `main` 的 `pull_request` 事件上检查变更或 HEAD 树中是否存在 `.specs/`，存在即以非零状态失败并输出清晰提示（指引先运行 `node scripts/archive-spec.mjs`）。
- **本地 Hook（Contract Anchor Path：`.githooks/pre-commit`）**：通过 `git config core.hooksPath .githooks` 启用；当当前分支为 `main` 且暂存区包含 `.specs/` 路径时阻断提交。在本仓库中需保留既有 `CLAUDE.md` 固定指针校验。
- **仓库合并策略**：通过 GitHub 仓库设置关闭 Merge Commit 与 Rebase Merge，仅保留 Squash Merge，确保 `main` 历史纯净且被删除开发分支的中间二进制对象可被 GC 回收。

### 4. 本仓库迁移与清理

- **Contract Anchor Paths**：
  - 修改 `AGENTS.md`：更新目录结构与开发流程为新工作流（保留 `CLAUDE.md` 固定指针不变）。
  - 修改 `.gitignore`：移除 `.spec` 与 `.spec/` 忽略条目（`.specs/` 需在开发分支被 Git 追踪）。
  - 修改或清理 `.rgignore`：移除针对旧 `.spec/` junction 的放行条目。
  - 修改 `.githooks/pre-commit`：追加 `main` 分支禁止提交 `.specs/` 的拦截逻辑。
  - 删除 `scripts/link-spec.mjs` 与 `.githooks/pre-push`（旧挂载未同步提醒）。
  - 新增 `scripts/archive-spec.mjs` 与 `.github/workflows/` 门禁文件。
- **历史兼容**：`meta/specs` 孤儿分支上既有的历史目录原样保留，不做物理 `archive/` 迁移，也不改写提交历史。

## Testing Decisions

- **验证原则**：聚焦可观测的外部 Git 状态与门禁行为（分支树内容、远端归档结果、退出码、临时目录清理），不耦合脚本内部函数实现细节。
- **核心自动化接缝（本地隔离临时 Git 仓库端到端冒烟测试）**：在临时目录搭建 `bare remote + working clone` 环境，依次执行初始化脚本与 `scripts/archive-spec.mjs`，验证：
  1. 正常 `feat/*` 归档：`meta/specs` 远端落地目标目录且内容完整，当前分支 `.specs/` 已删除并提交，系统临时目录无残留 worktree，`git worktree list` 仅剩主工作区；
  2. 防呆拦截：在 `main` 分支执行、工作区有未提交改动、或 `.specs/` 不存在时返回非零退出码且不改动任何分支；
  3. 可选参数：自定义目录名覆盖、`--pr` 与 `--dropped` 均在离线环境下正确生成目录名与 commit message；
  4. 本地 Hook 行为：在 `main` 分支暂存 `.specs/` 文件提交被 `.githooks/pre-commit` 阻断；在 `feat/*` 分支提交 `.specs/` 正常放行；本仓库 `CLAUDE.md` 指针不变式继续生效。
- **非代码静态与迁移验收**：
  1. 核对 `.github/workflows/` 门禁配置对含 `.specs/` 与不含 `.specs/` PR 的判定逻辑；
  2. 核对本仓库 `scripts/link-spec.mjs`、`.githooks/pre-push`、`.rgignore`、`.gitignore` 与 `AGENTS.md` 改造完整无残留矛盾；
  3. 核对 `init-project` 的 `SKILL.md` 路由表与新增 `references/` 文档描述与脚本行为一致。

## Out of Scope

- 不维护代码分支与 `meta/specs` 之间的双向 Commit SHA 索引或 PR 正文自动回写。
- 不保留常驻 `.worktree/_specs/` 目录，也不提供新的本地目录软链/junction 挂载机制。
- 不对 `meta/specs` 做物理 `archive/` 子目录迁移，也不在 `meta/specs` 内维护未建分支的 `backlog/`。
- 不做 PR 合并后由 GitHub Actions 反向回删 `main` 上 `.specs/` 的二次提交自动化。
- 不改变 `/to-spec` 作为本地纯转换器的定位（不内置 GitHub Issue 发布或外部 tracker 交互）。

## Further Notes

- 相关全局 ADR：
  - `docs/adr/0001-local-first-spec-and-external-publishing.md`（本地优先规格文档与外部化 Issue 发布边界）
  - `docs/adr/0002-branch-local-specs-and-archive-only-orphan-branch.md`（分支内 `.specs/` 与只读孤儿分支 `meta/specs` 归档模式）
- 相关领域术语表：`docs/domains/to-spec/GLOSSARY.md`（`Spec`、`Durable Decision`、`Prior-Rejection Check`、`Verification Boundary`、`Contract Anchor Path`）。
- 归档前建议人工或脚本留意排除原型目录中的大体积无关产物（如 `node_modules/`、大录屏），以保持同仓 `.git` 对象库轻量。
