---
id: "03"
title: "仅裁剪最后一次真实用户请求及其后缀"
depends_on: []
---

# 03: 仅裁剪最后一次真实用户请求及其后缀

## What to build

统一三个后端的 Current Turn 判定。以主对话最后一次真实请求为界，保证本轮工具调用的写入时机不影响历史事件的可见性。 在 tests/session-log/ 中复用既有 CLI 子进程夹具，隔离宿主目录、环境变量与输出，仅读取测试日志。

## References

- [Spec](../spec.md)
- [审查复现](../feedback/2026-12-13-session-log-review.md)
- [领域术语](../../docs/domains/session-log/GLOSSARY.md)

## Acceptance criteria

- [ ] 三个后端的夹具均含旧调用、中间请求和本轮请求。本轮调用未写入、已写入及连续调用时，默认结果始终保留旧轮和中间轮。没有真实请求时保留全文。
- [ ] Claude 斜杠命令附带的元数据、宿主注入、工具结果及旁支消息均不单独开启主对话轮次。
- [ ] 评审中的 Codex 用例默认保留 #2、#7、#10，--include-current 还可见 #12，其他筛选条件仍生效。
- [ ] user、grep、get 与导出采用相同边界。按原编号和行号可回查保留事件，默认排除的事件在全量模式可读，过滤不重排编号。
