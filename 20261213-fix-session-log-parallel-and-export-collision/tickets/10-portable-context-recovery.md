---
id: "10"
title: "让上下文恢复指引适用于不同 Shell"
depends_on: []
---

# 10: 让上下文恢复指引适用于不同 Shell

## What to build

让使用者在 POSIX Shell 和 PowerShell 中都能限制读取范围，按需恢复历史上下文。入口用操作目标说明如何选取开头、末尾和统计行数，允许使用当前环境的等效工具。

## References

- [领域术语](../../docs/domains/session-log/GLOSSARY.md)

## Acceptance criteria

- [ ] 恢复流程不要求安装 Unix 工具。使用者能区分选取部分输出、统计输出行数和按事件编号回查原文三种操作。
- [ ] 分别走查 POSIX Shell 和 PowerShell 对同一多事件夹具的操作。选取首尾各两条 NDJSON 记录并统计总行数，两种环境得到相同的事件编号和行数。
- [ ] 从选取的记录中按原事件编号取回指定内容，不向上下文载入完整日志。诊断信息不进入记录计数，源日志保持不变。
