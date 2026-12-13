# 为 CSV 导出函数增加可选 UTF-8 BOM 参数

## Problem Statement

当使用现有 CSV 导出函数 `toCsv` 导出包含中文字符的 CSV 内容并直接用 Excel 打开时，由于输出字符串缺少 UTF-8 BOM（`\uFEFF`），Excel 无法正确识别 UTF-8 编码，导致中文显示乱码。同时，既有调用方依赖当前不带 BOM 的输出格式，不能破坏现有兼容性。

## Solution

为 `toCsv(rows, columns, options)` 增加可选的第三个配置对象参数 `{ includeBom = false }`。当调用方需要面向 Excel 导出含中文的 CSV 时，可显式传入 `{ includeBom: true }`，在输出字符串开头附加 UTF-8 BOM（`\uFEFF`）；当未传第三个参数或传入 `{ includeBom: false }` 时，输出与现有行为完全一致，保持完全向后兼容。

## Expected Behaviors

1. 调用 `toCsv(rows, columns, { includeBom: true })` 时，返回的 CSV 字符串以 `\uFEFF` 开头，其余内容与不带 BOM 的输出完全一致。
2. 调用 `toCsv(rows, columns)`（省略第三个参数）时，返回结果与现有实现完全一致，开头不包含 `\uFEFF`。
3. 调用 `toCsv(rows, columns, { includeBom: false })` 或传入空配置对象 `{}` 时，返回结果与省略第三个参数时完全一致，开头不包含 `\uFEFF`。
4. 无论是否开启 `includeBom`，表头生成、缺失或空值字段处理以及包含逗号、双引号、换行符字段的转义行为均与现有实现保持一致。

## Implementation Decisions

- **接口契约**：扩展公共导出函数签名至 `toCsv(rows, columns, options)`，其中 `options` 为可选参数对象，支持布尔字段 `includeBom`，默认值为 `false`。
- **BOM 附加规则**：仅当 `includeBom` 为 `true` 时，在最终生成的 CSV 字符串最前端拼接 UTF-8 BOM（`\uFEFF`）；不改变 CSV 正文与表头的编码或内容结构。
- **向后兼容性**：不改变前两个参数 `rows` 与 `columns` 的语义；省略 `options` 或 `includeBom` 为 `false` 时，返回字符串与变更前逐字符一致。
- **既有逻辑不变**：保持现有字段空值回退和逗号、双引号、换行符的 CSV 转义逻辑不做改动。

## Testing Decisions

- **测试原则**：围绕公共接口 `toCsv(rows, columns, options)` 的外部输入输出契约编写测试，断言返回的 CSV 字符串是否满足 BOM 前缀与向后兼容要求，不耦合内部实现细节。
- **确认的测试接缝**：单一公共接口接缝——直接调用 CSV 导出模块导出的 `toCsv(rows, columns, options)`。
- **核心验证场景**：
  - 省略第三个参数调用 `toCsv(rows, columns)`，断言输出不含 `\uFEFF` 且与既有格式一致。
  - 传入 `{ includeBom: false }` 与 `{}`，断言输出与省略第三个参数时完全一致。
  - 传入 `{ includeBom: true }` 且数据包含中文字符及需转义字符（逗号、双引号、换行、空值），断言输出以 `\uFEFF` 开头，且去掉首字符后的内容与未开启 BOM 时完全一致。
- **仓库先例**：目标仓库目前无既有测试文件或测试先例，直接针对 `toCsv` 公共导出接缝补充独立单元测试即可。

## Out of Scope

- 不增加 TSV、XLSX 等其他导出格式。
- 不修改现有列转义逻辑、分隔符或换行符格式。

## Further Notes

- 目标仓库未配置 `AGENTS.md`、术语表（`GLOSSARY.md` / `GLOSSARY-MAP.md`）及 ADR，本规格基于已收敛的讨论决定与现有 `toCsv` 实现生成。
