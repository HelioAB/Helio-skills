---
id: "02"
title: "按环境 ID 定位 Claude Code 当前会话"
depends_on: []
---

# 02: 按环境 ID 定位 Claude Code 当前会话

## What to build

让同一项目内的并行会话可以安全查询和导出自己的日志。区分 current 的定位依据与显式路径是否有资格默认裁剪，在帮助中说明恢复会话时的限制。 在 tests/session-log/ 中复用既有 CLI 子进程夹具，隔离宿主目录、环境变量与输出，仅读取测试日志。

## References

- [Spec](../spec.md)
- [审查复现](../feedback/2026-12-13-session-log-review.md)
- [领域术语](../../docs/domains/session-log/GLOSSARY.md)
- [ADR-0002](../../docs/domains/session-log/adr/0002-claude-code-current-session-identity.md)

## Acceptance criteria

- [ ] 环境 ID 指向 A，A、B 交替更新且 B 更新时，current 查询和导出都只包含 A 的标记，不因修改时间改选 B。
- [ ] 显式 A 默认裁剪，显式 B 保留末轮。模拟 --resume 或 --continue 恢复 B 但环境 ID 仍指向 A，验证上述行为不变，无需新增身份覆盖参数。
- [ ] 未设置 ID 时，current 采用项目最新候选并默认裁剪，查询在 stderr 说明推断依据。显式读取同一文件保留末轮。
- [ ] 设置了无法匹配的 ID 时，current 返回非零退出码并提示定位失败，不读取或导出其他会话。
