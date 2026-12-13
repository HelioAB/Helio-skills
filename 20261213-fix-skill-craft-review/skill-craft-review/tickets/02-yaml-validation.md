---
id: "02"
title: "阻止错误 YAML 通过静态检查"
depends_on: []
---

# 02: 阻止错误 YAML 通过静态检查

## What to build

让调用者能区分语法错误、校验未完成和校验通过。保留 frontmatter 边界、源码位置与 CLI 契约，确保独立分发可用。

## References

- [Spec](../spec.md)
- [ADR-0002](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [x] 先评估成熟解析器的随包分发、许可证与独立运行条件，记录取舍。若保留零依赖方案，明确支持范围，遇到无法判定的语法给出可操作诊断，入口和量表均要求披露未完成项。
- [x] 规格第 2 节未加引号的描述在第 3 行报 Blocker，退出码为 1。整段描述加引号后通过，合法 URL、块标量、注释和 CRLF 均有隔离回归，行号准确。
- [x] 流式和缩进式映射均能区分带引号的数字字符串键和数值键，供字段检查使用。原有合法多行输入和错误定位用例继续通过。
- [x] 只复制 skill-craft 到临时目录即可运行检查，文本与 JSON 输出、帮助及无效参数的退出行为保持兼容。
