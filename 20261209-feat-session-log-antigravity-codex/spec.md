# 为 `session-log` 新增 Antigravity 与 Codex 后端支持

## Problem Statement

当前 `skills/session-log` 仅支持 `claude-code` 单个 **Backend**，无法解析 Antigravity（CLI 与 IDE）和 Codex 的会话日志。用户在 Antigravity 或 Codex 环境中需要复盘当前会话、检索历史记录或导出五视图 **Export Bundle** 时，缺少统一的只读解析入口，也无法通过 `current` 自动路由到当前宿主。

## Solution

在保持 `session-log`「一宿主一独立脚本入口」与统一七命令契约的前提下，抽取共享核心模块 `scripts/lib/`，新增 `antigravity` 与 `codex` 两个 **Backend**，扩展 `export.mjs` 注册表，并在 `SKILL.md` 中补齐多宿主 `current` 路由规则、后端条目与跨宿主沙箱只读提示：

- **`antigravity` Backend**：单一后端同时覆盖 Antigravity CLI 与 IDE 路径，定位 `current` 或会话目录时默认读取完整的 `transcript_full.jsonl`（缺失时回退 `transcript.jsonl`），按顺序配对工具调用与结果、汇总 token 消耗，并剥离 `<ADDITIONAL_METADATA>` 等 **Harness Injection**。
- **`codex` Backend**：解析 Codex `rollout-*.jsonl` 单文件（不跨文件拼接分叉父线程，在 `summary` 中显式标出 `forked_from_id`），过滤 `developer` 与非人类注入消息，按 `call_id` 配对工具调用与结果、汇总 `token_usage_record`，并支持 `$CODEX_THREAD_ID` 与 `cwd` 启发式定位 `current`。
- **共享核心与统一编排**：将公共 CLI 参数解析、格式化、视图渲染与 **Current-Turn Suffix Trim** 逻辑抽离到 `scripts/lib/`，重构 `claude-code.mjs` 以保持三后端输出一致且零回归；扩展 `export.mjs` 显式 `<backend>` 注册表支持三后端及别名。

## Expected Behaviors

1. **多宿主 `current` 自动调度**：当用户调用 `session-log` 且 **Locator** 为 `current`、未点名宿主且未提供路径时，agent 按 `SKILL.md` Dispatch 规则结合当前运行宿主身份与环境变量（`ANTIGRAVITY_CONVERSATION_ID` / `CLAUDE_CODE_SESSION_ID` / `CODEX_THREAD_ID`）直接路由到对应 **Backend**；仅在无法唯一确定时询问用户。
2. **统一七命令与选项表面**：`antigravity` 与 `codex` 均以零外部依赖（Node >= 18）提供与 `claude-code` 一致的七个命令（`summary`、`transcript`、`user`、`tools`、`usage`、`get`、`grep`）及通用选项（`--json`、`--max-len`、`--include-current`、`-i`），稳定输出统一的 `#idx` 序号。
3. **Antigravity 双端路径与完整日志优先**：`antigravity` 后端同时识别 `~/.gemini/antigravity-cli/brain/...` 与 `~/.gemini/antigravity/brain/...`；**Locator** 为 `current` 时优先解析 `$ANTIGRAVITY_APP_DATA_DIR/brain/$ANTIGRAVITY_CONVERSATION_ID/.system_generated/logs/transcript_full.jsonl`，缺失时回退至 `transcript.jsonl`；直接传入具体文件路径时按所传文件解析。
4. **Harness Injection 过滤一致性**：
   - 在 `user` 视图中，仅保留真实人类提问（Antigravity 提取 `<USER_REQUEST>`；Codex 仅保留 `response_item` 中 `role: "user"` 且 `content_item_kinds` 含 `"user.text"` 的消息，排除 `developer`、`agents_md.instructions`、`environments.environment_context` 与 `skills.selected_skill_instructions`）。
   - 在 `transcript` 视图中，标记 **Harness Injection** 并支持 `--no-meta` 隐藏；通过 `export.mjs` 导出时默认启用 `--no-meta`。
5. **工具调用配对与错误判定**：Antigravity 将 `PLANNER_RESPONSE.tool_calls` 与紧随其后的 `GENERIC` 步骤按顺序配对；Codex 按 `call_id` 配对 `function_call` 与 `function_call_output`。两者均同时将非正常状态及非零退出码（如 `Command exited with code N` / `Process exited with code N`）识别为工具错误。
6. **Token 统计口径一致**：Antigravity 从 `PLANNER_RESPONSE` 汇总 `input_tokens` / `cache_read_tokens` / `output_tokens`；Codex 从 `token_usage_record.payload.usage` 汇总（`cached_input_tokens` 映射为 `cache_read`，`cache_write_input_tokens` 映射为 `cache_write`，`output_tokens` 已包含 `reasoning_output_tokens` 不重复累加）。
7. **Codex 单文件分叉边界**：解析带 `forked_from_id` / `history_base` 的 Codex 侧聊或分叉 `.jsonl` 时，仅解析当前单个文件，不跨文件追溯父线程，在 `summary` 中显式报告 `forked_from_id`。
8. **Current-Turn Suffix Trim 语义**：三后端在解析 `current` 时默认裁去当前正在服务的触发轮及其后续步骤（保留的 `#idx` 仍与原始日志一致），`--include-current` 恢复完整日志；仅凭启发式命中（无会话 ID 环境变量校验）时，对显式传入的文件路径不做自动尾部裁剪。
9. **三后端导出包编排**：`node scripts/export.mjs <backend> <locator> [options]` 保留显式 `<backend>` 参数，支持 `claude-code`、`antigravity`、`codex` 及各自别名，稳定生成 `<uuid8>-summary|transcript|user|tools|usage.md`。
10. **`claude-code` 零回归**：抽离 `scripts/lib/` 后，`claude-code.mjs` 的外部 CLI 契约与既有 golden 输出保持 100% 一致。

## Implementation Decisions

本次变更的契约锚点路径（Contract Anchor Paths）如下：

- `skills/session-log/SKILL.md`
- `skills/session-log/scripts/lib/`（共享核心模块目录）
- `skills/session-log/scripts/claude-code.mjs`
- `skills/session-log/scripts/antigravity.mjs`
- `skills/session-log/scripts/codex.mjs`
- `skills/session-log/scripts/export.mjs`
- `skills/session-log/tests/run.mjs`（及新增的 `antigravity` / `codex` fixture 与 golden）

关键架构与接口决策：

1. **独立入口 + 共享核心（遵循局部 ADR-0001）**：
   - 保持 `node scripts/<agent>.mjs <command> <locator> [options]` 的单后端独立入口形态，供 `SKILL.md` 与 `export.mjs` 直接调用。
   - 将公共 CLI 解析、时间/字节/token 格式化、七命令文本与 `--json` 渲染、以及 **Current-Turn Suffix Trim** 抽象至 `scripts/lib/`；各后端入口仅保留定位器解析、文件头/结构解析与事件归一化。
   - 保持零外部依赖与 Node >= 18 运行要求。
2. **后端规范名与别名注册**：
   - `claude-code`：aliases `claude code`, `claude-code`, `claude`, `cc`
   - `antigravity`：aliases `antigravity`, `agy`
   - `codex`：aliases `codex`, `codex-cli`
   - `export.mjs` 保持显式 `<backend>` 第一参数，仅扩展 `BACKENDS` 注册表与帮助文案，不内置重复的自动探测逻辑。
3. **`SKILL.md` Dispatch 与跨宿主说明**：
   - 在 Dispatch 流程中补充「**Locator** 为 `current` 且未点名宿主时，依据当前运行宿主身份与环境变量自动匹配 **Backend**，无法唯一确定再询问」的规则。
   - 在 `Backends` 节新增 `antigravity` 与 `codex` 条目，记录调用命令、存储路径模式、文件头特征、别名、定位器回退策略与格式说明。
   - 在 Antigravity / Codex 后端说明中补充只读操作提示：在受限沙箱（如 Antigravity Windows 沙箱）中访问其他会话或其他宿主的日志目录可能触发权限拦截，需由用户授权沙箱外执行。
   - 保持 `SKILL.md` 零扩展纯 Open Spec 形态（遵循全局 ADR-0002，不添加 `disable-model-invocation` 或 `agents/openai.yaml`）。
4. **Antigravity 定位与解析契约**：
   - `current` 定位优先读取 `$ANTIGRAVITY_APP_DATA_DIR` 与 `$ANTIGRAVITY_CONVERSATION_ID`，依次尝试 `.system_generated/logs/transcript_full.jsonl` 与 `transcript.jsonl`；环境变量缺失时按最新修改时间在 `~/.gemini/antigravity-cli/brain` 与 `~/.gemini/antigravity/brain` 中回退查找，并将定位来源写入 stderr。
   - 识别 `USER_INPUT`、`PLANNER_RESPONSE`、`GENERIC` 三类步骤：从 `USER_INPUT.content` 分离 `<USER_REQUEST>` 与 `<ADDITIONAL_METADATA>` / `<USER_SETTINGS_CHANGE>`；将 `PLANNER_RESPONSE` 的 `thinking`、`content`、`tool_calls` 与后续对应数量的 `GENERIC` 结果步配对归一化；记录每步的 `model` 与 token 字段。
5. **Codex 定位与解析契约**：
   - 存储路径模式为 `${CODEX_HOME:-~/.codex}/sessions/YYYY/MM/DD/rollout-*.jsonl`。
   - `current` 定位优先通过 `$CODEX_THREAD_ID` 匹配 `rollout-*-<id>.jsonl`；缺失时扫描最近日期目录，匹配 `session_meta.payload.cwd === process.cwd()` 的最新非 `tui_side_chat` 文件，并将定位来源写入 stderr。
   - 仅消费单文件事件：从 `session_meta` 提取 `session_id`、`cwd`、`cli_version`、`forked_from_id` 等元数据；从 `turn_context` 跟踪当前 `model`；以 `response_item` 作为对话与工具调用主事实源（避免与 `event_msg.item_completed` 重复计数），以 `token_usage_record` 作为 token 用量事实源。
   - 真实人类消息判定优先检查 `internal_chat_message_metadata_passthrough.content_item_kinds` 包含 `"user.text"`，并在该字段缺失时提供基于角色与标签前缀的兜底过滤。

## Testing Decisions

好的测试聚焦外部 CLI 可观测行为（stdout、stderr、退出码与导出文件内容）与文档契约一致性，而非绑定 `scripts/lib/` 内部私有函数。

- **单一可执行代码验证面（Hermetic CLI 测试套件）**：
  - 沿用并扩展既有 `node skills/session-log/tests/run.mjs`（子进程执行，固定 `TZ=UTC`，剥离宿主环境变量后按用例显式注入）：
    1. **`claude-code` 回归**：保持既有全部 golden 与断言 100% 通过，验证 `scripts/lib/` 抽离零破坏。
    2. **`antigravity` 夹具测试**：基于合成的 `transcript_full.jsonl` / `transcript.jsonl` 夹具，覆盖七命令输出、`transcript_full.jsonl` 优先与回退、`<USER_REQUEST>`/`<ADDITIONAL_METADATA>` 剥离与 `--no-meta`、顺序配对 `tool_calls`/`GENERIC` 与非零退出码、`usage` 统计、`$ANTIGRAVITY_APP_DATA_DIR` + `$ANTIGRAVITY_CONVERSATION_ID` 解析 `current` 及当前触发轮尾部裁剪（含 `--include-current`）。
    3. **`codex` 夹具测试**：基于合成的 `rollout-*.jsonl` 夹具（含常规会话与带 `forked_from_id` 的分叉会话），覆盖七命令输出、`developer` 与非人类注入过滤、`--no-meta`、`call_id` 配对与非零退出码、`token_usage_record` 汇总、`forked_from_id` 在 `summary` 中的单文件报告、`$CODEX_THREAD_ID` 与 `cwd` 启发式定位及尾部裁剪边界。
    4. **`export.mjs` 编排测试**：验证 `claude-code`、`antigravity`、`codex` 及其别名均能生成规范五视图文件与 `--views` / `--include-current` 透传。
- **Skill 文档与静态校验**：
  - 运行 `node scripts/check-triggers.mjs` 确认 `skills/session-log/SKILL.md` 通过仓库触发约定检查。
  - 人工核对 `SKILL.md` 中的 Dispatch 规则、三后端条目、别名及跨宿主沙箱提示与脚本行为完全一致。
- **仓库先例**：`skills/session-log/tests/run.mjs` 与 `skills/session-log/tests/fixtures/minimal.jsonl` / `tests/golden/*.txt` 已确立隔离式 CLI golden 测试范式，新增后端直接沿用该范式。

## Out of Scope

- 不支持 Antigravity 或 Codex 以外的新 coding agent（如 Cursor、Windsurf 等）。
- 不为 `export.mjs` 增加 `auto` 自动探测模式或移除显式 `<backend>` 参数。
- 不跨文件拼接 Codex 分叉/侧聊会话的父线程历史（不引入 `--follow-fork`）。
- 不尝试绕过或修改宿主沙箱权限，也不向任何 agent 的会话存储目录写入文件。
- 不为 `session-log` 添加 Claude Code `disable-model-invocation` 或 Codex `agents/openai.yaml` 硬拦截扩展（遵循全局 ADR-0002）。

## Further Notes

- 相关持久领域文档：
  - [session-log GLOSSARY](file:///D:/11__Deliverables/D-003__HelioAB-Personally-Use-Skills/docs/domains/session-log/GLOSSARY.md)
  - [GLOSSARY-MAP](file:///D:/11__Deliverables/D-003__HelioAB-Personally-Use-Skills/docs/GLOSSARY-MAP.md)
  - [session-log ADR-0001: Per-backend entrypoint scripts sharing a `scripts/lib/` core](file:///D:/11__Deliverables/D-003__HelioAB-Personally-Use-Skills/docs/domains/session-log/adr/0001-shared-lib-with-per-backend-entrypoints.md)
  - [Global ADR-0002: 多宿主显式触发与分级硬拦截策略](file:///D:/11__Deliverables/D-003__HelioAB-Personally-Use-Skills/docs/adr/0002-multi-host-explicit-invocation-policy.md)
- 本文件位于 `.scratch/session-log-antigravity-codex/spec.md`（未建分支前的草稿目录，不被 git 追踪）；后续切出开发分支后可按 `AGENTS.md` 约定移入 `.specs/spec.md` 并推进拆票或实现。
