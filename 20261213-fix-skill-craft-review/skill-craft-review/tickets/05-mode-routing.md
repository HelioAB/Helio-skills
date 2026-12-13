---
id: "05"
title: "精简模式路由并补齐创建兜底"
depends_on: []
---

# 05: 精简模式路由并补齐创建兜底

## What to build

让用户从统一入口进入对应模式，创建目标含糊且 grill-x 不可用时也能直接补充背景。

## References

- [Spec](../spec.md)
- [ADR-0001](../../../docs/domains/skill-craft/adr/0001-skill-craft-scope-boundary.md)

## Acceptance criteria

- [x] 路由与重复索引合并后，逐项验证 Create、Refine、Review 及仅传路径的输入。仅传路径默认只读，按需加载对应指引与量表。
- [x] 只有检测到或讨论单端扩展时才加载 portability.md，普通目标不加载。所有必要引用仍可从入口发现。
- [x] 用清晰需求、缺工程参数和目标含糊三类输入走查。grill-x 不可用且目标含糊时列出影响方案的关键问题，允许直接补充背景，不引入多轮访谈。
- [x] Create 确认含路径的结构方案后才写入，Refine 确认最小改动清单后才修改。
