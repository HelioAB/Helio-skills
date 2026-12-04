# 审计日志多格式导出

## Problem Statement

租户管理员需要从 **Event Ledger** 导出 **Audit Entry** 用于合规留档，当前仅规划了基础 schema 与 CSV 导出，需要进一步支持 JSON Lines 导出与按时间范围过滤。

## Solution

在既有审计导出能力上补齐 JSON Lines（`.jsonl`）导出格式与 `fromMs` / `toMs` 时间范围过滤，保持导出只读且遵循 [ADR-0001](../../docs/adr/0001-append-only-event-log.md)。

## Implementation Decisions

1. **既有能力**：审计条目输出字段 schema 与基础 CSV 导出已在早期票据中定义。
2. **JSON Lines 导出**：每条 **Audit Entry** 序列化为单行 JSON，按 `seq` 升序输出。
3. **时间范围过滤**：CSV 与 JSON Lines 导出均支持可选的闭区间 `[fromMs, toMs]` 过滤；当 `fromMs > toMs` 时抛出明确参数错误。

## Out of Scope

- 异步后台导出任务与对象存储上传。
