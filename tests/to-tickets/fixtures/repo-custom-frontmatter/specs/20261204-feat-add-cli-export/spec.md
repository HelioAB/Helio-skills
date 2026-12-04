# 为 CLI 增加 Markdown 与 JSON 报告导出

## Problem Statement

用户希望将本地分析结果从 CLI 导出为 Markdown 摘要或结构化 JSON，方便在 CI 流水线中归档或二次处理。

## Solution

1. **核心格式化器**：提供与终端无关的分析结果格式化函数，支持 `md` 与 `json` 两种输出格式。
2. **CLI `--format` 选项**：在 CLI 入口增加 `--format <md|json>` 参数（默认 `md`），对非法格式返回非零退出码与可读错误提示。
3. **使用文档**：在 README 中补充 `--format` 参数说明与输出示例。

## Out of Scope

- HTML / PDF 报表导出与自动上传到远程看板。
