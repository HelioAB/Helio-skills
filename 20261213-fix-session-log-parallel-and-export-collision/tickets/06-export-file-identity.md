---
id: "06"
title: "按完整会话 ID 或路径哈希隔离导出文件"
depends_on: []
---

# 06: 按完整会话 ID 或路径哈希隔离导出文件

## What to build

让整包和部分导出使用稳定的文件前缀，避免不同会话互相覆盖。同步更新导出帮助及原先假定八位短名的回归断言。 在 tests/session-log/ 中复用既有 CLI 子进程夹具，隔离宿主目录、环境变量与输出，仅读取测试日志。

## References

- [Spec](../spec.md)
- [审查复现](../feedback/2026-12-13-session-log-review.md)
- [领域术语](../../docs/domains/session-log/GLOSSARY.md)
- [ADR-0004](../../docs/domains/session-log/adr/0004-export-file-identity.md)

## Acceptance criteria

- [ ] 默认项目目录 session-logs/ 和 --out 均扁平写入 <完整会话 ID>-<视图>.md。两个以 019abcd0 开头的不同 ID 按正反顺序导出都能共存。
- [ ] 同会话重跑使用原前缀，--views 只更新选中的文件。另一会话、未选视图和已有八位短名文件保持原样。
- [ ] 无 ID 时使用规范化日志路径的稳定哈希。不同目录下的同名文件可共存，同一路径追加内容或改用等价路径后前缀不变，移动日志后前缀改变。
- [ ] 多个 ID 无法确定唯一归属时，在写入前以非零退出码拒绝导出，stderr 说明原因，输出目录无新增或改写文件。
