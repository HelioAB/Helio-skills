---
id: "01"
title: "为 to-spec 增加自动模式（auto mode）"
depends_on: []
---

# 01: 为 to-spec 增加自动模式（auto mode）

## What to build

为 `to-spec`（Contract Anchor Path: `skills/to-spec/SKILL.md`）增加显式触发的自动模式（auto mode），同时保持无参默认交互行为 100% 不变：

- **显式触发契约与元数据**：
  - 仅当调用参数包含独立词 `auto` 或 `--auto`（大小写不敏感、位置不限，不与路径或文件名子串混淆）时激活自动模式；不得从自然语言上下文隐式激活。
  - 更新 YAML frontmatter `description` 以简要说明支持 `auto` / `--auto` 自动模式，同时保留 `/to-spec` 与 `$to-spec` 双端显式调用示例及 `disable-model-invocation: true`（不改动 `agents/openai.yaml`）。
- **前置探索与硬停门禁保持不变**：
  - 自动模式下仍完整执行上下文与仓库探索、**Redundancy Check**、**Prior-Rejection Check** 与 **Decision Gap** 检查。
  - 命中 **Redundancy Check** 或 **Prior-Rejection Check** 时，仍暂停展示证据并等待用户决定 abort 或 override。
  - 命中 **Decision Gap** 时，仍立即中止并列出缺口，绝不自行补猜或转入访谈。
- **自动推导、覆盖保护与直写落盘**：
  - 在无异常/阻塞门禁命中时，跳过常规人工确认，按既有规则自动推导 **Verification Boundary** 与目标路径。
  - 若调用参数与 `AGENTS.md` 均未指定固定输出路径，自动按仓库既有 `specs/` 命名风格实例化路径，无惯例时默认 `specs/<feature-slug>/spec.md`，绝不写入 `.scratch/`。
  - 若解析出的目标 `spec.md` 已存在，仍强制暂停并请求覆盖确认，绝不静默覆盖。
- **落盘后透明汇报**：
  - 写盘后在最终回复中显式汇报所选 **Verification Boundary**、写入路径以及只读持久文档提醒（Read-Only Persistent Doc Reminder）。

## References

- [Spec](../spec.md)
- [ADR-0002: Multi-Host Explicit Invocation Policy](../../../docs/adr/0002-multi-host-explicit-invocation-policy.md)
- [to-spec Glossary](../../../docs/domains/to-spec/GLOSSARY.md)
- [to-spec ADR-0001: Read-Only Persistent Docs](../../../docs/domains/to-spec/adr/0001-readonly-persistent-docs.md)

## Acceptance criteria

- [ ] `node scripts/check-triggers.mjs` 执行通过，`skills/to-spec/SKILL.md` 的 frontmatter `description` 包含 `auto` / `--auto` 说明以及 `/to-spec`、`$to-spec` 双端调用示例，且保留 `disable-model-invocation: true`。
- [ ] `skills/to-spec/SKILL.md` 明确定义仅由独立词 `auto` / `--auto`（大小写不敏感、位置不限）触发自动模式，禁止自然语言隐式激活，且未传参时默认交互流程保持完全不变。
- [ ] 自动模式常规路径明确跳过 **Verification Boundary** 与输出路径的常规确认、直接写入 `spec.md`，并在最终回复中透明汇报 **Verification Boundary**、写入路径与只读持久文档提醒。
- [ ] 自动模式下 **Redundancy Check**、**Prior-Rejection Check**、**Decision Gap** 以及已有 `spec.md` 的覆盖保护均明确标注为硬停门禁，不得跳过。
- [ ] 未指定输出路径时的自动回退规则明确优先匹配仓库 `specs/` 风格、否则默认 `specs/<feature-slug>/spec.md`，且明确禁止写入 `.scratch/`。
- [ ] 不修改 `docs/domains/to-spec/`、`agents/openai.yaml` 及 `scripts/check-triggers.mjs`。
