# 工作区初始化迁出至独立 CLI（standalone-workspace-init）的迁移与交接规格

## Problem Statement

根据 `docs/adr/0004-extract-workspace-init-cli.md`，工作区初始化能力（Git 仓库初始化、Agent 骨架文件、Codex 项目配置与交互式向导）已决定从个人 skills 原仓库迁出至独立 CLI 项目 `standalone-workspace-init`，原仓库仅保留个人文档生命周期类 skills 并假定目标项目已具备 Git 仓库。

如果缺乏清晰、自包含的迁移与交接规格来统筹复制校验、跨会话交接材料、原仓库职责声明与原仓库清理，后续拆票与新独立项目会话将面临三类风险：
1. 新项目会话在无法回读原讨论对话的情况下，遗漏或混淆旧实现中已确认的缺陷细节与审计定位；
2. 将原仓库旧术语表（`docs/GLOSSARY.md`）中的历史约定误当作新独立 CLI 的既定产品需求；
3. 原仓库的职责边界声明与旧资产清理不同步，导致归属不清或残留旧实现。

## Solution

建立面向后续拆票与跨会话交接的迁移规格，完整覆盖四项任务范围：
1. **复制与校验**：将工作区初始化的核心逻辑、测试与领域文档复制到独立 CLI 项目 `standalone-workspace-init`，并完成脱离原仓库上下文后的复制完整性校验；
2. **面向新独立项目会话的迁移交接材料**：产出自包含的迁移交接材料，使新项目会话在不回读本次讨论的前提下，准确掌握旧实现的全部已确认审查发现（含审计溯源定位）以及尚未拍板的产品问题；
3. **原仓库职责声明**：依据 `docs/adr/0004-extract-workspace-init-cli.md` 在原仓库明确声明工作区初始化已迁出，以及原仓库保留的职责边界与前提约定；
4. **原仓库清理**：在复制、校验与交接材料确认就绪后，清理原仓库中已迁出的工作区初始化资产，同时保留只读历史架构决策与审计记录。

## Expected Behaviors

1. **复制与独立性校验完成**：工作区初始化的核心逻辑、测试与领域文档完整复制到 `standalone-workspace-init`，并在脱离原仓库及父 Git 仓库的独立环境中通过基本完整性校验。
2. **交接材料支持冷会话独立阅读**：新独立项目会话仅凭迁移交接材料（不回读原讨论对话）即可准确理解全部已确认旧实现缺陷、对应审计定位以及待决产品问题。
3. **Git 身份误判两项独立失败场景完整保留**：交接材料将「仅设置作者身份导致提交者身份缺失而提交失败」与「嵌套初始化时借用父仓库局部身份导致独立运行时解析失效」作为两项独立失败场景分别清晰表述，并标注审计溯源位置，不合并、不弱化。
4. **回滚反馈两项独立风险完整保留**：交接材料将「后续项目步骤失败后先前生效的 Codex 配置变更仍残留在磁盘上」与「从备份快照恢复文件时异常被捕获并忽略，导致快照存在不能证明恢复成功」作为两项独立风险分别清晰表述，并标注审计溯源位置，不合并、不弱化。
5. **首次提交默认值保持明确未决**：交接材料明确说明「骨架首次提交（`Skeleton Initial Commit`）」仅为原仓库术语表（`docs/GLOSSARY.md`）中的旧实现历史约定；新独立 CLI 是否默认执行首次提交**尚未决定**，交由新项目继续讨论，不被自动升级为新 CLI 的既定需求。
6. **原仓库职责边界明确声明**：原仓库文档清晰声明工作区初始化归属已迁至 `standalone-workspace-init`，原仓库仅保留个人文档生命周期类 skills 且预期目标项目已拥有 Git 仓库。
7. **原仓库旧资产清理无残留**：在复制、校验与交接完成后，原仓库中已迁出的工作区初始化实现与专属资产被清理干净，且不破坏只读历史记录（ADR、审计记录与历史术语表）的可追溯性。

## Implementation Decisions

### 1. 归属边界与四项任务范围

以 `docs/adr/0004-extract-workspace-init-cli.md` 为归属契约，本次迁移与交接拆分为四项职责清晰的交付范围：

- **任务范围 1 — 复制与校验**：将初始化核心逻辑、测试与领域文档整体迁入 `standalone-workspace-init`，并核验迁入内容完整、无隐式依赖原仓库目录结构或父 Git 仓库环境。
- **任务范围 2 — 面向新独立项目会话的迁移交接材料**：编写自包含交接材料，供新项目会话直接消费，完整承载下述审查发现与未决产品问题。
- **任务范围 3 — 原仓库职责声明**：在原仓库明确记录工作区初始化能力已迁出至 `standalone-workspace-init`；原仓库仅保留个人文档生命周期类 skills，且假定目标项目已存在 Git 仓库。
- **任务范围 4 — 原仓库清理**：以任务范围 1（复制与校验）和任务范围 2（迁移交接材料）完成为前置条件，从原仓库清理已迁出的工作区初始化实现及相关资产，避免双端并行维护。

### 2. 交接材料必须完整保留的旧实现审查发现

迁移交接材料必须基于 `docs/review/legacy-init-audit.md` 准确还原以下两类共四项独立问题，保留各自成因、影响与审计定位，不得笼统概括或混为一谈：

1. **Git 身份误判**（溯源：`docs/review/legacy-init-audit.md` 第 1 节；审计定位：旧 `init-git` 校验辅助逻辑第 42–68 行与嵌套仓库集成测试夹具）
   - **独立失败场景 A（仅设置作者身份 / Author-only identity）**：旧校验逻辑仅检查作者身份配置（`user.name`/`user.email` 或 `GIT_AUTHOR_*`），并将其视为可提交的充分条件；在仅配置了作者身份的环境中，提交者身份（committer identity）仍可能缺失，导致实际执行提交时意外失败。
   - **独立失败场景 B（借用父仓库局部身份 / Borrowed parent repo local identity）**：在已有父 Git 仓库内嵌套初始化新仓库时，`git config` 查询在测试中借用了父仓库的局部身份；一旦脱离父仓库独立初始化，身份解析即失效。

2. **回滚反馈**（溯源：`docs/review/legacy-init-audit.md` 第 2 节；审计定位：旧 `orchestrator` 项目步骤失败路径第 110–138 行与 `snapshot-restore` 异常捕获第 204–219 行）
   - **独立风险 A（部分状态残留 / Partial state after project step failure）**：当后续项目初始化步骤失败时，此前步骤已经生效的 Codex 配置变更仍保留在磁盘上，并未回退。
   - **独立风险 B（恢复异常被吞没 / Ignored restore exceptions）**：从备份快照恢复文件时抛出的异常被捕获并忽略，因此磁盘上存在快照文件并不能证明文件已成功回滚/恢复。

### 3. 继承的旧约定与未决产品问题约束

- **首次提交默认值（未决）**：旧术语表（`docs/GLOSSARY.md`）记录了旧 skill 中的「骨架首次提交（`Skeleton Initial Commit`）」约定（生成初始工作区骨架文件后自动创建首次 Git 提交）。
- 交接材料必须将其显式标记为**待新项目讨论决策的未决产品问题**，明确说明该术语仅代表旧实现历史约定，**严禁**在迁移、交接或拆票过程中将其自动升级为新独立 CLI 的既定默认行为。

### 4. 契约锚定文档（Contract Anchor Paths）

- `docs/adr/0004-extract-workspace-init-cli.md`：工作区初始化迁出与原仓库职责保留的架构决策依据（只读）。
- `docs/review/legacy-init-audit.md`：旧实现 Git 身份误判与回滚反馈的审查事实与定位依据（只读）。
- `docs/GLOSSARY.md`：「骨架首次提交（`Skeleton Initial Commit`）」历史约定及其未决说明的术语依据（只读）。
- `specs/workspace-init-cli-migration/spec.md`：本迁移与交接规格文档路径。

## Verification Decisions

- **有效验证的标准**：本次交付以跨仓库迁移、交接文档与职责边界清理为核心，验证重点在于外部交接契约的准确性与自包含性、复制结果的独立完整性以及原仓库边界清理的彻底性，而非为尚未开发的新 CLI 功能编写单元测试。
- **确认的验证方式、核心走查场景、静态检查与验收边界**：
  1. **迁移复制与独立性校验**：核验 `standalone-workspace-init` 中复制的初始化核心逻辑、测试与领域文档完整一致，并在脱离父 Git 仓库的独立目录环境中确认不存在对原仓库上下文或父仓库局部 Git 身份的隐式依赖。
  2. **冷会话交接材料走查（Cold-Session Walkthrough）**：模拟无法访问原讨论对话的新项目会话，逐项核验迁移交接材料：
     - Git 身份误判的「仅设置作者身份」与「借用父仓库局部身份」两项独立失败场景是否分列清晰、无混淆，且准确溯源至 `docs/review/legacy-init-audit.md` 第 1 节（`init-git` 校验辅助逻辑第 42–68 行与嵌套仓库测试夹具）；
     - 回滚反馈的「项目步骤失败后 Codex 配置部分状态残留」与「快照恢复异常被吞没导致快照存在不证明恢复成功」两项独立风险是否分列清晰、无混淆，且准确溯源至 `docs/review/legacy-init-audit.md` 第 2 节（`orchestrator` 项目步骤失败路径第 110–138 行与 `snapshot-restore` 异常捕获第 204–219 行）；
     - 「骨架首次提交（`Skeleton Initial Commit`）」是否明确区分为旧术语表历史约定，并将新 CLI 首次提交默认行为明确标记为未决问题，未被误写为既定需求。
  3. **原仓库职责声明核对**：静态对照 `docs/adr/0004-extract-workspace-init-cli.md`，核验原仓库职责声明准确表述了能力迁出归属（`standalone-workspace-init`）、原仓库保留范围（仅个人文档生命周期类 skills）与前提条件（目标项目已具备 Git 仓库）。
  4. **原仓库清理静态检查**：检查原仓库中已迁出的工作区初始化资产已清理且无悬空引用，同时只读历史记录（`docs/adr/0004-extract-workspace-init-cli.md`、`docs/review/legacy-init-audit.md`、`docs/GLOSSARY.md`）保持完整未被误删或篡改。
- **仓库内已有参考基准**：`docs/adr/0004-extract-workspace-init-cli.md`、`docs/review/legacy-init-audit.md` 与 `docs/GLOSSARY.md` 为本规格的只读事实基准（目标仓库不包含工作区初始化运行代码或现成测试套件）。

## Out of Scope

- 不在本次迁移工作中设计、实现或重构新的独立 CLI（`standalone-workspace-init`）功能代码（包括不在迁移阶段直接修复上述 Git 身份误判或回滚反馈缺陷，仅负责将其完整交接给新项目）。
- 不在迁移阶段替新独立 CLI 项目拍板「骨架首次提交（`Skeleton Initial Commit`）」的默认行为。
- 不修改目标仓库中既有的只读持久文档（`docs/adr/0004-extract-workspace-init-cli.md`、`docs/GLOSSARY.md`、`docs/review/legacy-init-audit.md`）。

## Further Notes

- 关联持久与审计参考文档：
  - `docs/adr/0004-extract-workspace-init-cli.md`（归属与迁出决策）
  - `docs/review/legacy-init-audit.md`（旧实现缺陷审计定位）
  - `docs/GLOSSARY.md`（历史术语「骨架首次提交 / `Skeleton Initial Commit`」）
- 后续拆票执行顺序建议：先完成「复制与校验」及「迁移交接材料」并完成冷会话走查验收，再并行或顺次落地「原仓库职责声明」与「原仓库清理」，确保原仓库清理前所有上下文与资产均已安全迁出。
