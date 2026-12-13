---
id: "05"
title: "让一次导出的所有视图共享同一份日志数据"
depends_on: ["01"]
---

# 05: 让一次导出的所有视图共享同一份日志数据

## What to build

通过共享的视图渲染能力，一次导出只定位、读取并确定裁剪边界各一次。依据本次完整读取确定归属，再用同一裁剪结果生成全部或指定视图。 在 tests/session-log/ 中复用既有 CLI 子进程夹具，隔离宿主目录、环境变量与输出，仅读取测试日志。

## References

- [Spec](../spec.md)
- [审查复现](../feedback/2026-12-13-session-log-review.md)
- [领域术语](../../docs/domains/session-log/GLOSSARY.md)
- [ADR-0001](../../docs/domains/session-log/adr/0001-shared-lib-with-per-backend-entrypoints.md)
- [ADR-0003](../../docs/domains/session-log/adr/0003-single-read-export-bundle.md)

## Acceptance criteria

- [ ] 在读取完成后受控追加含唯一标记的请求、回复、工具调用与用量，核对摘要计数和相关视图都对应追加前的数据。下一次全量导出可见新增记录。
- [ ] 对 current 和显式路径验证默认裁剪、--include-current 及 --views 子集。导出过程中即使项目最新候选发生变化，文件归属与各视图仍来自同一会话。
- [ ] 默认输出 summary、transcript、user、tools、usage。成功时 stdout 只逐行列出实际写入路径，定位、推断、裁剪与必要警告在 stderr 可见。
- [ ] 除夹具受控追加外，源日志不变。无需文件锁、清单、多文件事务或跨次一致性保证。
