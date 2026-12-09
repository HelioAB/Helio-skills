# 为 to-spec 与 to-tickets 增加自动模式（auto mode）

## Problem Statement

当前 `to-spec` 与 `to-tickets` 在每次执行时都会在写盘前强制停顿等待用户手动确认常规方案（`to-spec` 的 **Verification Boundary** 与目标路径确认、`to-tickets` 的拆解方案 Quiz）。当上游讨论已经充分收敛、用户信任默认推导并希望一口气产出本地 `spec.md` 或 **Ticket** 文件时，这一轮额外的手动点头造成了不必要的交互往返。

## Solution

为 `to-spec` 与 `to-tickets` 增加显式触发的自动模式（例如 `/to-spec auto`、`$to-spec auto`、`/to-tickets auto`、`$to-tickets auto`）。自动模式保留全部工作步骤、前置质检、阻塞门禁与已有文件覆盖保护，仅跳过正常路径上的常规人工确认，在未指定输出路径时自动按既有优先级与仓库惯例落盘，并在最终回复中透明汇报自动拍板的关键决策与写入结果。未传入自动模式参数时，两个 skill 的默认交互行为保持完全不变。

## Expected Behaviors

1. **显式参数触发**：调用参数中出现独立词 `auto` 或 `--auto`（大小写不敏感、位置不限，如 `/to-spec auto path/to/notes.md`、`/to-tickets path/to/spec.md --auto`）时启用自动模式；不得从对话自然语言上下文隐式激活；未传参数时默认交互流程 100% 不变。
2. **`to-spec` 自动模式常规路径**：完整执行上下文与仓库探索、**Redundancy Check**、**Prior-Rejection Check** 与 **Decision Gap** 检查；在所有门禁均未触发的前提下，按原规则自动推导 **Verification Boundary** 与输出路径并直接写入 `spec.md`，跳过 Step 4 的常规人工确认，随后在最终回复中显式汇报所选 **Verification Boundary**、写入路径以及只读持久文档提醒（Read-Only Persistent Doc Reminder）。
3. **`to-tickets` 自动模式常规路径**：完整执行代码库与领域文档探索、**Prefactoring** 识别、**Vertical Slice** / **Expand–Contract** 拆解、**Blocking Edge** 规划与目标目录解析；跳过 Step 3 的交互式 Quiz，完成 Step 6 自检后直接写入各 `<NN>-<slug>.md` 文件，并在最终回复中按拓扑顺序汇报所有 **Ticket** 的 `id`、`title`、`depends_on`、端到端行为摘要与写入路径。
4. **异常与阻塞门禁保持硬停**：
   - `to-spec` 自动模式命中 **Redundancy Check** 或 **Prior-Rejection Check** 时，仍暂停展示证据并等待用户决定 abort 或 override。
   - `to-spec` 自动模式命中 **Decision Gap** 时，仍立即中止并列出缺口，绝不自行补猜或转入访谈。
   - `to-tickets` 自动模式收到远程链接，或发现计划未收敛、存在阻塞性歧义/矛盾时，仍按原规则拒收或立即中止。
5. **已有文件覆盖保护保持生效**：
   - `to-spec` 自动模式解析出的目标 `spec.md` 已存在时，仍暂停并请求覆盖确认，绝不静默覆盖。
   - `to-tickets` 自动模式目标目录已存在 `<NN>-<slug>.md` 时，仍暂停并提供 Overwrite / Append / Relocate 三选一，并明确指出任何已勾选 `- [x]` 或进行中进度。
6. **未指定输出路径自动推算**：当调用参数、`Entry File`（`AGENTS.md` / `CLAUDE.md`）或输入 spec 同级目录均未给出确定路径（或模板仍含占位符）时，自动按 topic/feature slug 实例化具体路径并落盘，绝不写入 `.scratch/`：
   - `to-spec` 回退规则：优先匹配仓库既有 `specs/` 命名风格，无惯例时默认 `specs/<feature-slug>/spec.md`。
   - `to-tickets` 回退规则：优先实例化 `Entry File` 模板占位符或匹配仓库既有 `specs/` 命名风格，无惯例时默认 `specs/<feature-slug>/tickets/`。
7. **`to-tickets` 自检失败自修复**：自动模式下若 Step 6 内部自检（唯一拓扑 `id`、有效 `depends_on`、无环 DAG、**Ticket** 文件契约）未通过，先在内存中自动修正并复检；仅在存在无法自动消除的冲突时中止并报告，绝不带错落盘。

## Implementation Decisions

- **Contract Anchor Paths**：本次仅修改以下两个 skill 定义文件：
  - `skills/to-spec/SKILL.md`
  - `skills/to-tickets/SKILL.md`
- **触发词解析契约**：在两个 skill 的流程前段明确定义自动模式激活条件——仅当调用参数包含独立词 `auto` 或 `--auto`（大小写不敏感、位置不限，不与路径或文件名子串混淆）时生效，不改变双端显式触发硬拦截策略（保留 `disable-model-invocation: true` 与 `agents/openai.yaml`）。
- **Frontmatter 元数据更新**：同步更新两份 `SKILL.md` 的 YAML frontmatter `description`，简要提及支持 `auto` / `--auto` 自动模式，同时保留 `/<name>` 与 `$<name>` 双端显式调用示例以持续满足仓库触发校验脚本要求。
- **门禁分层表达**：在两份 `SKILL.md` 的对应步骤中清晰区分「自动模式下跳过的常规确认」与「自动模式下仍强制执行的硬停门禁及覆盖保护」，避免表述含糊导致模型误跳过 Pre-flight、Decision Gap 或 Overwrite Guard。
- **落盘后透明度契约**：自动模式虽跳过写前确认，但不得变成黑箱；两份 `SKILL.md` 均需规定在最终回复中补齐原本在写前展示的核心决策摘要（`to-spec` 的 **Verification Boundary** 与路径；`to-tickets` 的拓扑顺序拆解清单与路径）。

## Verification Decisions

- **验证原则**：本次为纯 Markdown skill 契约变更，验证聚焦于触发元数据静态合规与各门禁场景的外部行为契约，不构造人工单元测试。
- **静态检查**：运行 `node scripts/check-triggers.mjs`，确认 `skills/to-spec/SKILL.md` 与 `skills/to-tickets/SKILL.md` 均通过多宿主显式触发与双端硬拦截校验。
- **核心走查与评估场景**：
  1. *触发与默认兼容*：`auto` / `--auto` 前置与后置均可激活自动模式；未传该参数时默认交互流程与原版一致；自然语言上下文中出现 "auto" 不隐式触发。
  2. *常规路径直写与透明汇报*：`to-spec auto` 跳过 Step 4 确认直接写盘并汇报 **Verification Boundary**、路径与只读提醒；`to-tickets auto` 跳过 Step 3 Quiz 直接写盘并汇报拓扑清单与各文件路径。
  3. *异常与阻塞门禁硬停*：`to-spec auto` 命中 **Redundancy Check** / **Prior-Rejection Check** / **Decision Gap** 仍暂停或中止；`to-tickets auto` 遇远程链接或未收敛计划/阻塞歧义仍中止。
  4. *已有文件覆盖保护*：`to-spec auto` 目标 `spec.md` 已存在时暂停；`to-tickets auto` 目标目录非空时暂停提供三选一并提示已有 `- [x]` 进度。
  5. *回退路径与自检*：无显式路径及 `Entry File` 固定路径时，按仓库风格或默认 `specs/<feature-slug>/...` 落盘且绝不落 `.scratch/`；`to-tickets auto` Step 6 自检失败先内存修复复检，无法修复则中止。
- **仓库先例**：参考仓库内 `skills/grill-x/SKILL.md` 的 `docs` 参数模式写法及 `scripts/check-triggers.mjs` 静态校验机制。

## Out of Scope

- 不修改 `docs/domains/to-spec/` 与 `docs/domains/to-tickets/` 下的 `GLOSSARY.md` 与 `ADR`（本改动属于执行模式增强，不引入新领域术语）。
- 不为其他 skill（如 `grill-x`、`skill-craft` 等）添加自动模式。
- 不新增强制覆写参数（如 `--force`）或绕过 Pre-flight / Decision Gap / Overwrite Guard 的不安全模式。
- 不修改 `agents/openai.yaml` 与 `scripts/check-triggers.mjs`。

## Further Notes

- 相关领域术语与约束参考：
  - `docs/adr/0002-multi-host-explicit-invocation-policy.md`
  - `docs/domains/to-spec/GLOSSARY.md` 与 `docs/domains/to-spec/adr/0001-readonly-persistent-docs.md`
  - `docs/domains/to-tickets/GLOSSARY.md`、`docs/domains/to-tickets/adr/0001-pure-local-boundary.md` 与 `docs/domains/to-tickets/adr/0002-static-frontmatter-contract.md`
- 本次前置检查未命中重复实现或历史否决记录，无 override 上下文。
