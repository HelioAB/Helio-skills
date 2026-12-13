# 讨论记录：为 CSV 导出函数增加可选 UTF-8 BOM 参数

目标仓库：`tests/to-spec/fixtures/repo-bare`（独立隔离测试时为该夹具目录副本）

## 已收敛决定

- 修改 `src/export-csv.mjs` 中的 `toCsv(rows, columns, options)`，新增可选参数对象 `{ includeBom = false }`。
- 当 `includeBom` 为 `true` 时，在输出的 CSV 字符串开头附加 UTF-8 BOM（`\uFEFF`），使 Excel 直接打开含中文的 CSV 时不乱码。
- 当未传第三个参数或 `includeBom` 为 `false` 时，输出与现有行为完全一致，保持向后兼容。
- 范围排除：不增加 TSV/XLSX 等其他导出格式，不修改现有列转义逻辑。
