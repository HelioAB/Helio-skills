---
id: "03"
title: "实现 codex Backend 与 CLI 夹具测试"
depends_on: ["01"]
---

# 03: 实现 codex Backend 与 CLI 夹具测试

## What to build

基于共享核心新增零依赖的 `codex` **Backend** 独立入口，以与 `claude-code` 一致的七命令（`summary`、`transcript`、`user`、`tools`、`usage`、`get`、`grep`）及通用选项（`--json`、`--max-len`、`--include-current`、`-i`、`--no-meta`、`--no-tools`、`--thinking` 等）只读解析 Codex 单文件 `rollout-*.jsonl` 会话日志，并输出稳定的 `#idx` 序号。

- **定位策略**：支持 `${CODEX_HOME:-~/.codex}/sessions/YYYY/MM/DD/rollout-*.jsonl` 路径模式；**Locator** 为 `current` 时优先通过 `$CODEX_THREAD_ID` 匹配对应 `rollout-*-<id>.jsonl`，缺失时扫描最近日期目录匹配 `session_meta.payload.cwd === process.cwd()` 的最新非 `tui_side_chat` 文件，并将定位来源写入 stderr。
- **单文件分叉边界**：仅解析当前单个 `.jsonl` 文件，不跨文件追溯或拼接父线程；对于含 `forked_from_id` 的分叉/侧聊日志，在 `summary` 中显式报告 `forked_from_id`。
- **对话、Harness Injection 过滤与工具配对**：从 `session_meta` 提取会话元数据、从 `turn_context` 跟踪当前 `model`、以 `response_item` 作为对话与工具调用主事实源（不与 `event_msg.item_completed` 重复计数）。真实人类消息优先依据 `content_item_kinds` 含 `"user.text"` 判定（缺失时按角色与标签前缀兜底），过滤 `developer` 及 `agents_md.instructions` / `environments.environment_context` / `skills.selected_skill_instructions` 等 **Harness Injection**，并在 `transcript` 中支持 `--no-meta` 隐藏；按 `call_id` 配对 `function_call` 与 `function_call_output`，将非正常状态及非零退出码识别为工具错误。
- **Token 口径与尾部裁剪**：以 `token_usage_record.payload.usage` 汇总用量（`cached_input_tokens` 映射为 `cache_read`，`cache_write_input_tokens` 映射为 `cache_write`，`output_tokens` 不重复累加 `reasoning_output_tokens`）；对 `current` 默认执行 **Current-Turn Suffix Trim**，`--include-current` 恢复完整日志，无环境变量校验的显式路径不做自动裁剪。
- **隔离式夹具测试**：在既有 CLI 测试套件中补充合成的常规会话与带 `forked_from_id` 分叉会话夹具及 golden/断言，覆盖上述全部命令与边界行为。

## References

- [Spec](../spec.md)
- [session-log GLOSSARY](../../docs/domains/session-log/GLOSSARY.md)
- [session-log ADR-0001](../../docs/domains/session-log/adr/0001-shared-lib-with-per-backend-entrypoints.md)

## Acceptance criteria

- [ ] `codex` **Backend** 支持全部七个命令及通用选项，输出格式与 `#idx` 编号约定与统一契约一致。
- [ ] **Locator** 为 `current` 时优先通过 `$CODEX_THREAD_ID` 定位，缺失时按 `cwd` 启发式匹配最新非 `tui_side_chat` 日志并在 stderr 输出定位来源。
- [ ] 解析含 `forked_from_id` 的分叉日志时仅解析当前单文件，不跨文件拼接父线程，并在 `summary` 中显式展示 `forked_from_id`。
- [ ] `user` 视图仅保留真实人类消息并排除 `developer` 及各类 **Harness Injection**；`transcript --no-meta` 隐藏注入块。
- [ ] 工具调用按 `call_id` 配对且正确识别非零退出码错误；`usage` 与 `summary` 按 `token_usage_record` 口径准确汇总且不重复累加 `reasoning_output_tokens`。
- [ ] `current` 默认执行 **Current-Turn Suffix Trim** 且 `--include-current` 可恢复完整日志；无环境变量校验的显式路径不做自动裁剪。
- [ ] 运行 `node skills/session-log/tests/run.mjs` 时，`codex` 常规/分叉夹具测试与既有测试全部通过。
