# 为 CSV 导出函数增加可选 UTF-8 BOM 参数

## Problem Statement

当前 `toCsv(rows, columns)` 导出的 CSV 字符串不包含 UTF-8 BOM。在需要用 Excel 直接打开包含中文内容的 CSV 文件时，缺少 BOM 会导致中文乱码。

## Solution

为 `src/export-csv.mjs` 中的 `toCsv(rows, columns, options)` 增加可选的第三个参数对象 `{ includeBom = false }`。调用方显式传入 `{ includeBom: true }` 时，在导出的 CSV 字符串开头附加 UTF-8 BOM（`\uFEFF`）；未传第三个参数或 `includeBom` 为 `false` 时，保持与现有输出完全一致，确保向后兼容。

## Expected Behaviors

1. 调用 `toCsv(rows, columns, { includeBom: true })` 时，返回字符串以 UTF-8 BOM（`\uFEFF`）开头，其后紧跟原有 CSV 表头与数据行内容（包括含中文字符的内容）。
2. 调用 `toCsv(rows, columns)`（省略第三个参数）、`toCsv(rows, columns, {})` 或 `toCsv(rows, columns, { includeBom: false })` 时，返回字符串开头不包含 `\uFEFF`，输出结果与变更前完全一致。
3. 无论 `includeBom` 为 `true` 还是 `false`，现有列转义逻辑（逗号、双引号、换行符及空值处理）与行拼接方式均保持不变。

## Implementation Decisions

- **函数签名与契约锚点**：修改 `src/export-csv.mjs` 中导出的 `toCsv` 函数签名，从 `toCsv(rows, columns)` 扩展为 `toCsv(rows, columns, options)`，其中 `options` 为可选参数对象，默认结构为 `{ includeBom = false }`。
- **BOM 附加行为**：仅当 `includeBom` 为 `true` 时，在最终生成的 CSV 字符串最前端前置单个 UTF-8 BOM 字符（`\uFEFF`）；不修改字符串其余部分。
- **向后兼容与边界约束**：
  - 未传第三个参数或 `includeBom` 为 `false` 时，不得改变任何输出字符，也不得前置 `\uFEFF`。
  - 不改动现有的表头拼接、空值兜底、单元格转义及行分隔逻辑。

## Testing Decisions

- **测试原则**：仅验证 `toCsv` 的外部输入/输出行为与向后兼容契约，不耦合内部实现细节。
- **验证接缝（单一接缝）**：直接以 `src/export-csv.mjs` 导出的公开函数 `toCsv(rows, columns, options)` 作为唯一测试接缝，覆盖以下核心场景：
  - **正向场景（启用 BOM）**：传入 `{ includeBom: true }`（包含中文字符的表格数据，以及仅有表头、空 `rows` 的边界场景）时，返回结果以 `\uFEFF` 开头，去掉首字符 `\uFEFF` 后与不带 BOM 的输出逐字符一致。
  - **向后兼容与负向条件（默认/禁用 BOM）**：未传第三个参数、传入 `{}` 或传入 `{ includeBom: false }` 时，返回结果不得以 `\uFEFF` 开头，且与原有输出完全一致。
  - **转义回归**：在启用与未启用 `includeBom` 两种情况下，包含逗号、双引号、换行符及 `null`/`undefined` 空值的字段仍按现有规则正确转义。
- **仓库既有先例**：当前目标仓库尚无既有测试文件或测试框架配置。

## Out of Scope

- 不增加 TSV、XLSX 等其他导出格式。
- 不修改现有列转义逻辑。
