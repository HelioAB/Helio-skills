---
id: "04"
title: "限定脚本验证和自检重试范围"
depends_on: []
---

# 04: 限定脚本验证和自检重试范围

## What to build

让 Create、Refine 和 Review 后续修复共享验证边界。执行前判断副作用，已有授权须覆盖真实操作及目标。

## References

- [Spec](../spec.md)
- [ADR-0001](../../../docs/domains/skill-craft/adr/0001-skill-craft-scope-boundary.md)

## Acceptance criteria

- [x] 本地转换脚本在隔离样本上运行，产生可检查的临时结果。纯 Review 保持只读，后续修复仅覆盖用户明确采纳的项目。
- [x] 仅获编辑授权时，模拟发布场景不触发真实发布、通知或数据删除。优先使用可靠的 dry-run、模拟服务或临时资源，报告区分模拟范围和未验证行为。
- [x] 没有安全验证方式时继续其他检查，列明遗漏及原因。操作可能已生效时不盲目重试。
- [x] 用重复发现和越权修复两个场景验证，问题重复且没有新证据或修复超出授权时均停止重试，说明原因及剩余问题。
