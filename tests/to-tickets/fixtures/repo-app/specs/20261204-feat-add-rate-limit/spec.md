# 按路由配置 Rate Bucket 限流与超限审计

## Problem Statement

当前所有路由共用每个租户单一的默认每分钟限额，且请求被拒绝时未在 **Event Ledger** 中留下任何 **Audit Entry**，导致运营无法按关键接口收紧限流，也无法排查超限事件。

## Solution

扩展限流与审计能力：支持按 `(tenantId, routeKey)` 配置独立的 **Rate Bucket** 限额，在请求被拒绝时追加 **Audit Entry** 到 **Event Ledger**，并提供按租户查询近期超限记录的只读接口。

## Implementation Decisions

1. **前置整理（Prefactoring）**：现有 `handleRequest` 将配置解析、窗口计算与事件记录耦合在一起；先在不改变外部行为的前提下拆出纯函数的窗口计算与限额解析，使后续增量切片保持独立。
2. **按路由限额配置**：允许传入按 `(tenantId, routeKey)` 索引的限额覆盖，未命中时回退到租户默认限额，再回退到全局默认 `100`。
3. **超限审计记录**：当请求因超出 **Rate Bucket** 限额被拒绝时，遵循 [ADR-0001](../../docs/adr/0001-append-only-event-log.md) 追加一条 `type: "rate_limit.rejected"` 的 **Audit Entry**（包含 `tenantId`、`routeKey`、`windowStart`、`timestampMs`、`limit`），绝不修改既有事件。
4. **超限记录查询接口**：提供只读查询函数，支持按 `tenantId` 与可选时间范围返回按时间升序排列的 `rate_limit.rejected` 列表。

## Testing Decisions

- 使用 `node --test test/` 针对限流决策、按路由覆盖、超限审计写入与查询分别验证端到端行为。

## Out of Scope

- 分布式共享存储与滑动窗口算法；
- 限额配置的 HTTP 管理界面或动态热更新。
