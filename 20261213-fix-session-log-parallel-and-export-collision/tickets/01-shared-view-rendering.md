---
id: "01"
title: "复用后端视图渲染并保持 CLI 行为"
depends_on: []
---

# 01: 复用后端视图渲染并保持 CLI 行为

## What to build

为单次读取导出做准备。让后端独立入口和导出器能够对已加载的同一份会话数据生成多个视图，保持现有命令行为。本次不改变定位、裁剪、文件命名或 JSON 语义。 在 tests/session-log/ 中复用既有 CLI 子进程夹具，隔离宿主目录、环境变量与输出，仅读取测试日志。

## References

- [Spec](../spec.md)
- [审查复现](../feedback/2026-12-13-session-log-review.md)
- [领域术语](../../docs/domains/session-log/GLOSSARY.md)
- [ADR-0001](../../docs/domains/session-log/adr/0001-shared-lib-with-per-backend-entrypoints.md)

## Acceptance criteria

- [ ] 三种后端的独立入口及既有别名仍可用。对固定日志，重构前后的公开命令输出、诊断和退出码一致，含缺失文件、无效命令与无效事件引用。
- [ ] 相同输入分别生成五个视图，结果与相同选项下的独立 CLI 输出一致。切换生成顺序或重复生成不改变内容，导出对话仍隐藏工具与元数据。
- [ ] 在隔离环境运行既有回归用例，确认整包、指定视图和包含当前轮的导出行为保持不变。
