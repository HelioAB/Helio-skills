---
id: "07"
title: "精简入口并走查查询、导出与上下文恢复"
depends_on: ["02", "03", "04", "05", "06"]
---

# 07: 精简入口并走查查询、导出与上下文恢复

## What to build

使使用者仅凭 session-log 入口和 CLI 帮助即可选择后端、定位日志并按需恢复历史。用已交付的命令验证文档示例与组合行为。

## References

- [Spec](../spec.md)
- [审查复现](../feedback/2026-12-13-session-log-review.md)
- [领域术语](../../docs/domains/session-log/GLOSSARY.md)
- [ADR-0002](../../docs/domains/session-log/adr/0002-claude-code-current-session-identity.md)
- [ADR-0003](../../docs/domains/session-log/adr/0003-single-read-export-bundle.md)
- [ADR-0004](../../docs/domains/session-log/adr/0004-export-file-identity.md)
- [显式调用约定](../../docs/adr/0002-multi-host-explicit-invocation-policy.md)

## Acceptance criteria

- [ ] description 仅声明 Claude Code、Codex、Antigravity 的解析、搜索、导出及按需恢复能力，保留 /session-log 和 $session-log 显式调用示例。未知宿主得到支持范围提示。
- [ ] 入口保留宿主与别名、日志识别、定位、裁剪、读写边界、命令选择和导入导出流程。移除内部字段、配对与用量映射的重复解释，仅对有排障价值的参考资料注明查阅时机。
- [ ] 仅凭入口走查并行会话查询、恢复后显式读取旧日志并按原编号取回上下文、指定视图导出。核对过期环境 ID 限制、全量开关、JSON 契约、完整文件名、哈希回退和旧短名保留说明。
- [ ] 在 A、B 交替写入且 ID 前八位相同的场景，核对 current 导出、显式路径导出和部分重跑的文件归属、裁剪范围与诊断。确认示例和 CLI 帮助一致。
- [ ] 技能结构校验、node scripts/check-triggers.mjs 及完整隔离 CLI 回归均通过。
