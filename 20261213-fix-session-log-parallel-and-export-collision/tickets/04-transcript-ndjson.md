---
id: "04"
title: "让三个后端的对话支持逐事件 NDJSON"
depends_on: []
---

# 04: 让三个后端的对话支持逐事件 NDJSON

## What to build

让调用方通过 transcript --json 逐行消费可见事件。同步明确 CLI 帮助中逐行输出与单对象输出的区别。 在 tests/session-log/ 中复用既有 CLI 子进程夹具，隔离宿主目录、环境变量与输出，仅读取测试日志。

## References

- [Spec](../spec.md)
- [审查复现](../feedback/2026-12-13-session-log-review.md)
- [领域术语](../../docs/domains/session-log/GLOSSARY.md)

## Acceptance criteria

- [ ] 三个后端的 stdout 每个可见事件一行，均能独立解析为 JSON，编号与顺序和文本视图一致。空结果无输出，诊断、分隔线及隐藏计数不混入数据。
- [ ] 分别及组合验证角色、旁支、元数据、命令和工具过滤。--no-tools 同时隐藏调用和结果，保留同一事件内可见的对话内容。
- [ ] user、tools、usage、grep 的 JSON 输出仍逐行可解析，summary --json 和 get 分别整体解析为一个对象。普通文本输出维持原有格式。
