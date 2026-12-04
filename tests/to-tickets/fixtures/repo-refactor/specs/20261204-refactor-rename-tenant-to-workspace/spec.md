# 全库将 `tenantId` / `getTenantContext` 重命名为 `workspaceId` / `getWorkspaceContext`

## Problem Statement

产品领域模型已将“租户（tenant）”统一更名为“工作区（workspace）”。当前共享核心符号 `getTenantContext` 与字段名 `tenantId` 贯穿 `packages/core`、`packages/billing`、`packages/cli` 和 `packages/webhook` 全部四个包，属于全库爆炸半径的机械重构，无法通过单一功能切片一步切换并保持全仓绿灯。

## Solution

采用 **Expand–Contract** 策略完成平滑重命名：

1. **Expand**：在 `packages/core` 中新增 `getWorkspaceContext` 与 `workspaceId` 支持，同时兼容既有 `getTenantContext` 与 `tenantId`，保持所有调用方与测试绿灯。
2. **分批迁移调用方**：按包分别迁移 `packages/billing`、`packages/cli`、`packages/webhook` 至 `getWorkspaceContext` 与 `workspaceId`（可并行推进）。
3. **Contract**：全部调用方迁移完毕后，移除旧的 `getTenantContext` 与 `tenantId` 兼容代码。

## Out of Scope

- 修改外部已发布历史数据表中的旧列名（由独立数据迁移处理）。
