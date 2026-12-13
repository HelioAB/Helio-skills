---
id: "03"
title: "区分规范、宿主限制与工程建议"
depends_on: []
---

# 03: 区分规范、宿主限制与工程建议

## What to build

让作者和审查者能从诊断及指引判断每条规则的依据，避免把特定宿主限制或阅读习惯当作 Open Spec 要求。

## References

- [Spec](../spec.md)
- [ADR-0002](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [x] 同名目录中的 claude-notes 和描述中的 reports < 500 words 单独或组合出现均不报通用违规。仅在有明确宿主依据时提示 Info，原保留字和尖括号回归预期同步修正。
- [x] 单层引用与超过 100 行设置目录均标为工程建议。创建、改进、量表和诊断按可发现性与阅读成本说明影响和例外，兼容性说明与规则分级一致。
- [x] 保持自身双端显式调用策略，已知单端扩展仍报 Info。新建目标默认不带扩展，检查不引入仓库私有豁免。
- [x] 用隔离样例核对规则、级别、位置及退出码，只有非阻断发现时退出 0，报告仍展示这些发现。
