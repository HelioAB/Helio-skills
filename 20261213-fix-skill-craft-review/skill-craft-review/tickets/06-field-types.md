---
id: "06"
title: "校验 metadata 与 allowed-tools 类型"
depends_on: ["02"]
---

# 06: 校验 metadata 与 allowed-tools 类型

## What to build

让静态检查和审查报告分别指出两个 Open Spec 字段的类型错误，并让创建指引、量表和兼容性说明给出一致的合法写法。

## References

- [Spec](../spec.md)
- [ADR-0002](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [x] metadata 必须为字符串到字符串的映射。分别验证错误容器、非字符串键和非字符串值，覆盖流式与缩进式映射，带引号的数字字符串不误报。
- [x] allowed-tools 接受空格分隔的字符串。单独传入数组时报告该字段的 Major，单独传入 metadata: wrong 时报告对应的 Major。
- [x] 规格第 3 节双错样例同时呈现两条 Major，各自定位到相应字段，无 Blocker 时退出 0。正向对照中的两个字段均无类型错误。
- [x] 隔离回归逐项断言规则、级别、行号和退出码，审查报告保留非阻断发现并说明修正方式。
