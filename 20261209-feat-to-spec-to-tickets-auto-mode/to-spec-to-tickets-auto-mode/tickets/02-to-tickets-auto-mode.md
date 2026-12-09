---
id: "02"
title: "为 to-tickets 增加自动模式（auto mode）"
depends_on: []
---

# 02: 为 to-tickets 增加自动模式（auto mode）

## What to build

为 `to-tickets`（Contract Anchor Path: `skills/to-tickets/SKILL.md`）增加显式触发的自动模式（auto mode），同时保持无参默认交互行为 100% 不变：

- **显式触发契约与元数据**：
  - 仅当调用参数包含独立词 `auto` 或 `--auto`（大小写不敏感、位置不限，不与路径或文件名子串混淆）时激活自动模式；不得从自然语言上下文隐式激活。
  - 更新 YAML frontmatter `description` 以简要说明支持 `auto` / `--auto` 自动模式，同时保留 `/to-tickets` 与 `$to-tickets` 双端显式调用示例及 `disable-model-invocation: true`（不改动 `agents/openai.yaml`）。
- **输入门禁与拆解流程保持完整**：
  - 自动模式下收到远程链接/外部 issue，或发现计划未收敛、存在阻塞性歧义/矛盾时，仍按原规则拒收或立即中止。
  - 完整执行代码库与领域文档探索、**Prefactoring** 识别、**Vertical Slice** / **Expand–Contract** 拆解、**Blocking Edge** 规划与目标目录解析。
- **跳过常规 Quiz、自动路径实例化与覆盖保护**：
  - 自动模式下跳过交互式拆解 Quiz。
  - 当调用参数、输入 spec 同级目录及 **Entry File** 均未给出固定路径（或模板仍含占位符）时，自动实例化 **Entry File** 模板占位符或匹配仓库既有 `specs/` 命名风格，无惯例时默认 `specs/<feature-slug>/tickets/`，绝不写入 `.scratch/`。
  - 若目标目录已存在 `<NN>-<slug>.md` 文件，仍强制暂停并提供 Overwrite / Append / Relocate 三选一，并明确指出任何已勾选 `- [x]` 或进行中进度。
- **自检自修复、直写落盘与透明汇报**：
  - 写盘前内部自检（唯一拓扑 `id`、有效 `depends_on`、无环 DAG、**Ticket** 文件契约）未通过时，先在内存中自动修正并复检；仅在存在无法自动消除的冲突时中止并报告，绝不带错落盘。
  - 自检通过后直接写入各 `<NN>-<slug>.md` 文件，并在最终回复中按拓扑顺序汇报所有 **Ticket** 的 `id`、`title`、`depends_on`、端到端行为摘要与写入路径。

## References

- [Spec](../spec.md)
- [ADR-0002: Multi-Host Explicit Invocation Policy](../../../docs/adr/0002-multi-host-explicit-invocation-policy.md)
- [to-tickets Glossary](../../../docs/domains/to-tickets/GLOSSARY.md)
- [to-tickets ADR-0001: Pure-Local Boundary](../../../docs/domains/to-tickets/adr/0001-pure-local-boundary.md)
- [to-tickets ADR-0002: Static Frontmatter Contract](../../../docs/domains/to-tickets/adr/0002-static-frontmatter-contract.md)

## Acceptance criteria

- [ ] `node scripts/check-triggers.mjs` 执行通过，`skills/to-tickets/SKILL.md` 的 frontmatter `description` 包含 `auto` / `--auto` 说明以及 `/to-tickets`、`$to-tickets` 双端调用示例，且保留 `disable-model-invocation: true`。
- [ ] `skills/to-tickets/SKILL.md` 明确定义仅由独立词 `auto` / `--auto`（大小写不敏感、位置不限）触发自动模式，禁止自然语言隐式激活，且未传参时默认交互流程保持完全不变。
- [ ] 自动模式常规路径明确跳过交互式 Quiz、完成自检后直接写入 `<NN>-<slug>.md`，并在最终回复中按拓扑顺序汇报所有 **Ticket** 的 `id`、`title`、`depends_on`、端到端行为摘要与写入路径。
- [ ] 自动模式下远程链接拒收、未收敛计划/阻塞歧义中止，以及目标目录非空时的 Overwrite / Append / Relocate 三选一（含 `- [x]` 或进行中进度提示）均明确标注为硬停门禁，不得跳过。
- [ ] 未指定确定输出目录时的回退规则明确优先实例化 **Entry File** 占位符或匹配仓库 `specs/` 风格、否则默认 `specs/<feature-slug>/tickets/`，且明确禁止写入 `.scratch/`。
- [ ] 自动模式下内部自检失败时明确要求先在内存中自动修正并复检，仅在存在无法消除的冲突时中止报告、绝不带错落盘。
- [ ] 不修改 `docs/domains/to-tickets/`、`agents/openai.yaml` 及 `scripts/check-triggers.mjs`。
