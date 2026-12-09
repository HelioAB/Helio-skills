---
id: "01"
title: "抽离共享核心并保持 claude-code 零回归"
depends_on: []
---

# 01: 抽离共享核心并保持 claude-code 零回归

## What to build

作为行为保持的 **Prefactoring**，在维持 `session-log`「一宿主一独立脚本入口」与零外部依赖（Node >= 18）的前提下，将公共 CLI 参数解析、时间/字节/token 格式化、统一七命令（`summary`、`transcript`、`user`、`tools`、`usage`、`get`、`grep`）的文本与 `--json` 渲染以及 **Current-Turn Suffix Trim** 抽离为可复用的共享核心模块，并重构 `claude-code` **Backend** 消费该共享核心。

重构后，`claude-code` **Backend** 仅保留定位器解析、原始日志结构解析与事件归一化职责；对调用方而言，其命令行界面、选项语义、stdout/stderr 输出、退出码及既有导出行为保持完全不变。

## References

- [Spec](../spec.md)
- [session-log GLOSSARY](../../docs/domains/session-log/GLOSSARY.md)
- [session-log ADR-0001](../../docs/domains/session-log/adr/0001-shared-lib-with-per-backend-entrypoints.md)

## Acceptance criteria

- [ ] 共享核心封装公共 CLI 解析、格式化、七命令文本/`--json` 渲染与 **Current-Turn Suffix Trim**，不引入任何第三方依赖。
- [ ] `claude-code` **Backend** 改为基于共享核心实现，且保持原有独立入口调用方式不变。
- [ ] 既有隔离式 CLI 测试套件（`node skills/session-log/tests/run.mjs`）全部通过，所有 `claude-code` golden 输出与既有断言保持 100% 一致。
