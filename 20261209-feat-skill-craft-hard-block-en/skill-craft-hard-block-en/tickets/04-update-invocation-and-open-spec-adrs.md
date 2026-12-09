---
id: "04"
title: "就地更新显式触发策略与纯 Open Spec 基准两份 ADR"
depends_on: ["01"]
---

# 04: 就地更新显式触发策略与纯 Open Spec 基准两份 ADR

## What to build

在 `skill-craft` 完成双端硬拦截升级后，就地更新仓库内受影响的两份架构决策记录（ADR），消除持久化文档与当前实现之间的口径分歧，同时保持仓库级持久化文档为中文：

- 在全局多宿主显式触发策略 ADR 中，将 `skill-craft` 从“保持零扩展纯 Open Spec 形态”分组调整至“双端硬拦截”高风险/易误触发分组，并记录在 `/to-spec` 场景下实测发生误触发的调整原因。
- 在 `skill-craft` 局部纯 **Open Spec** 基准 ADR 中，修订 Consequences 口径，明确区分“对其他目标 skill 的校验与产出仍严格保持纯 **Open Spec** 基准（不默认产出**单端扩展**）”与“`skill-craft` 自身为杜绝误触发启用双端硬拦截（自检携带预期 `Info` 提示）”。

## References

- [Spec](../spec.md)
- [ADR-0002: 多宿主显式触发与分级硬拦截策略](../../../docs/adr/0002-multi-host-explicit-invocation-policy.md)
- [ADR-0002: 以纯 Open Spec 为唯一规范基准](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)
- [skill-craft 术语表](../../../docs/domains/skill-craft/GLOSSARY.md)

## Acceptance criteria

- [ ] 全局多宿主显式触发策略 ADR 已就地更新：`skill-craft` 归入双端硬拦截分组并说明 `/to-spec` 误触发原因，不再描述其保持零扩展形态或声明局部 ADR 无需修改。
- [ ] `skill-craft` 局部纯 **Open Spec** 基准 ADR 已就地更新：Consequences 明确区分目标 skill 的纯 **Open Spec** 基准与 `skill-craft` 自身的双端硬拦截（含自检预期 `Info` 提示）。
- [ ] 两份 ADR 均保持中文表述、与 `GLOSSARY.md` 术语口径一致，且相互引用无矛盾。
