---
id: "02"
title: "实现 antigravity Backend 与 CLI 夹具测试"
depends_on: ["01"]
---

# 02: 实现 antigravity Backend 与 CLI 夹具测试

## What to build

基于共享核心新增零依赖的 `antigravity` **Backend** 独立入口，以与 `claude-code` 一致的七命令（`summary`、`transcript`、`user`、`tools`、`usage`、`get`、`grep`）及通用选项（`--json`、`--max-len`、`--include-current`、`-i`、`--no-meta`、`--no-tools`、`--thinking` 等）只读解析 Antigravity CLI 与 IDE 的会话日志，并输出稳定的 `#idx` 序号。

- **双端路径与 `current` 定位**：同时支持 CLI（`~/.gemini/antigravity-cli/brain/...`）与 IDE（`~/.gemini/antigravity/brain/...`）路径；**Locator** 为 `current` 时优先基于 `$ANTIGRAVITY_APP_DATA_DIR` 与 `$ANTIGRAVITY_CONVERSATION_ID` 解析 `transcript_full.jsonl`，缺失时回退至 `transcript.jsonl`；环境变量缺失时按最新修改时间在双端根目录回退查找，并将定位来源写入 stderr；显式传入具体文件路径时直接按该文件解析。
- **消息解析与 Harness Injection 过滤**：识别 `USER_INPUT`、`PLANNER_RESPONSE`、`GENERIC` 步骤；在 `user` 视图仅保留 `<USER_REQUEST>` 内的真实人类提问，在 `transcript` 视图标记 `<ADDITIONAL_METADATA>` / `<USER_SETTINGS_CHANGE>` 等 **Harness Injection** 并支持 `--no-meta` 隐藏。
- **工具配对、错误判定与 Token 统计**：将 `PLANNER_RESPONSE` 的 `tool_calls` 与紧随其后的对应数量 `GENERIC` 结果步按顺序配对，将非正常状态及非零退出码（如 `Command exited with code N` / `Process exited with code N`）识别为工具错误；汇总每步 `model` 与 `input_tokens` / `cache_read_tokens` / `output_tokens`。
- **Current-Turn Suffix Trim**：解析 `current` 时默认裁去当前正在服务的触发轮及后续步骤且保持保留事件的 `#idx` 与原始日志一致，`--include-current` 恢复完整日志；无环境变量校验的显式文件路径不做自动尾部裁剪。
- **隔离式夹具测试**：在既有 CLI 测试套件中补充合成的 `transcript_full.jsonl` / `transcript.jsonl` 夹具与 golden/断言，覆盖上述全部命令与边界行为。

## References

- [Spec](../spec.md)
- [session-log GLOSSARY](../../docs/domains/session-log/GLOSSARY.md)
- [session-log ADR-0001](../../docs/domains/session-log/adr/0001-shared-lib-with-per-backend-entrypoints.md)

## Acceptance criteria

- [ ] `antigravity` **Backend** 支持全部七个命令及通用选项，输出格式与 `#idx` 编号约定与统一契约一致。
- [ ] **Locator** 为 `current` 时优先解析 `transcript_full.jsonl` 并在缺失时回退至 `transcript.jsonl`；环境变量缺失时可按修改时间在 CLI/IDE 目录回退并在 stderr 输出定位来源。
- [ ] `user` 视图仅保留 `<USER_REQUEST>` 真实人类提问；`transcript --no-meta` 隐藏 **Harness Injection** 元数据块。
- [ ] `tool_calls` 与 `GENERIC` 按顺序配对，非正常状态及非零退出码在 `tools` / `summary` / `transcript` 中准确标记为错误；`usage` 与 `summary` 正确汇总按模型分组的 token 用量。
- [ ] `current` 默认执行 **Current-Turn Suffix Trim** 且 `--include-current` 可恢复完整日志；无环境变量校验的显式路径不做自动裁剪。
- [ ] 运行 `node skills/session-log/tests/run.mjs` 时，`antigravity` 夹具测试与既有 `claude-code` 回归测试全部通过。
