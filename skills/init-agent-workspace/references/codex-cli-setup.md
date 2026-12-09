# Codex CLI 个性化与权限配置（原因与做法）

适用版本：Codex CLI `0.173.0`（Windows / macOS / Linux），执行脚本要求 Node.js `18+`（零外部依赖）。

配置文件位置（按优先级解析）：
- 若设置了 `CODEX_HOME`：`$CODEX_HOME/config.toml` 与 `$CODEX_HOME/rules/default.rules`
- Windows：`%USERPROFILE%\.codex\config.toml` 与 `%USERPROFILE%\.codex\rules\default.rules`
- macOS / Linux：`~/.codex/config.toml` 与 `~/.codex/rules/default.rules`

---

## 一、为什么这样配置（Design Rationale）

### 1.1 开启实时 Web 搜索
- **问题**：内置 Web 搜索默认走缓存，实时性不足。
- **决策**：在全局 `config.toml` **顶层**（任何 `[table]` 表头之前）设置：
  ```toml
  web_search = "live"
  ```

### 1.2 定制左下状态栏（上下文占比 + 累计 token）
- **问题**：默认状态栏显示对话名称（`thread-name`），不显示上下文占比与累计 token；使用自定义模型目录时还可能因为缺少窗口字段而无法显示上下文百分比。
- **决策**：
  1. 在全局 `config.toml` 的 `[tui]` 下设置：
     ```toml
     [tui]
     status_line = [
         "model-with-reasoning",
         "context-used",
         "used-tokens",
         "current-dir",
     ]
     ```
  2. 若配置了自定义模型目录（`model_catalog_json`），确保每个模型条目均包含以下正整数字段（脚本会自动只读检查并告警，不擅自覆盖用户模型参数）：
     ```json
     {
       "context_window": 1048576,
       "max_context_window": 1048576,
       "effective_context_window_percent": 95
     }
     ```
  3. 若界面右下角出现 `⚠ N warnings · f2 to view`，按 `F2`（macOS 试 `fn+F2`）或输入 `/warnings` 查看并处理对应警告，不要修改 `status_line`。

### 1.3 防止轮计时行被长 thinking 顶出视野
- **问题**：对话进行中，长流式推理内容会将 `Working (Xs • esc to interrupt)` 计时行顶出可视区；仅设 `model_reasoning_summary = "none"` 仍会输出原始推理内容。
- **决策**：在全局 `config.toml` **顶层**默认设置：
  ```toml
  model_reasoning_summary  = "auto"
  show_raw_agent_reasoning = false
  ```
  若计时行仍被顶出，使用保底模式（传参 `--reasoning-summary none`）：
  ```toml
  model_reasoning_summary  = "none"
  show_raw_agent_reasoning = false
  ```

### 1.4 权限模型：无沙箱 + 按需人工审批 + 高危命令确定性询问
直接关闭 OS 沙箱，命令以当前用户身份运行（天然具备常规读写与联网能力，不再需要 `[sandbox_workspace_write]` 或处理 Windows 沙箱的 `.git` 写权限 / `dubious ownership` 问题），同时保留审批询问交由人工确认：

1. **顶层权限键值**（同步移除历史 `[sandbox_workspace_write]` 表）：
   ```toml
   sandbox_mode       = "danger-full-access"
   approval_policy    = "on-request"
   approvals_reviewer = "auto_review"
   ```
   - `sandbox_mode = "danger-full-access"`：关闭沙箱限制，常规文件编辑、`git`、`curl`、包管理器直接执行。
   - `approval_policy = "on-request"`：常规操作不频繁打断，仅在模型判定需要确认、命中询问规则或调用需审批的外部工具时发起询问（区别于 `never` / `--yolo` 的完全不问）。
   - `approvals_reviewer = "auto_review"`：显式确保审批策略符合预期。

2. **高危命令确定性询问规则**（写入 `rules/default.rules`）：
   `approval_policy = "on-request"` 本身依赖模型自行判断；为防止无沙箱下误执行破坏性命令，通过 `default.rules` 对以下 4 类高频高危操作做确定性拦截询问：
   ```python
   # >>> init-agent-workspace:codex-dangerous-rules >>>
   prefix_rule(
       pattern = ["rm", ["-rf", "-fr", "-Rf"]],
       decision = "prompt",
       justification = "递归强制删除前需人工确认",
   )
   prefix_rule(
       pattern = ["git", "push", ["-f", "--force", "--force-with-lease"]],
       decision = "prompt",
       justification = "强制推送前需人工确认",
   )
   prefix_rule(
       pattern = ["git", "reset", "--hard"],
       decision = "prompt",
       justification = "硬重置工作区前需人工确认",
   )
   prefix_rule(
       pattern = ["git", "clean", ["-fd", "-fxd", "-fdx", "-df"]],
       decision = "prompt",
       justification = "清理未跟踪文件前需人工确认",
   )
   # <<< init-agent-workspace:codex-dangerous-rules <<<
   ```

---

## 二、怎么做（Agent 执行流程）

不要手工编辑用户的 `config.toml` 或 `default.rules`，统一通过 `scripts/setup-codex-cli.mjs` 完成无损合并、备份、校验与失败自动回滚。

### 2.1 标准调用方式

```bash
# 1. 可选：先预览变更（不落盘、不备份），确认现状
node scripts/setup-codex-cli.mjs --dry-run --json

# 2. 正式执行（推荐 Agent 始终加 --json 便于结构化解析）
node scripts/setup-codex-cli.mjs --json
```

常用参数：
- `--json`：输出结构化 JSON（包含变更项、备份路径、检查结果、告警与后续步骤）。
- `--dry-run`：仅探测并计算预期变更，不写入磁盘。
- `--codex-home <dir>`：覆盖默认的 `$CODEX_HOME` / `~/.codex`。
- `--no-rules`：仅更新 `config.toml`，跳过 `rules/default.rules`。
- `--reasoning-summary auto|none`：默认 `auto`；当用户反馈计时行仍被顶出时改用 `none`。
- `--no-backup`：不生成 `.bak-YYYYMMDD-HHMMSS` 备份文件（校验失败时仍会基于内存快照自动回滚）。

### 2.2 脚本内置护栏机制

- **前置强校验**：执行前先检测 `PATH` 中的 `codex` 并运行 `codex --version`；若未安装直接以退出码 `4` 报错退出，**不触碰任何文件**。
- **TOML 无损合并**：保留用户原有的 `[projects.*]`、`[mcp_servers.*]`、API Key 与注释；顶层键严格写入首个 `[table]` 之前；精确删除 `[sandbox_workspace_write]`；原地更新 `[tui].status_line`（兼容单行/多行数组）。全程 UTF-8 无 BOM，保留原换行符风格（CRLF / LF）。
- **规则零冗余收编与旧标记兼容迁移**：使用 `# >>> init-agent-workspace:codex-dangerous-rules >>>` / `# <<< init-agent-workspace:codex-dangerous-rules <<<` 托管块实现幂等更新；若旧文件中存在历史 `# >>> init-project:codex-dangerous-rules >>>` / `# <<< init-project:codex-dangerous-rules <<<` 托管块（含新旧标记并存等异常残留场景），脚本会原地兼容迁移并收敛为单一新托管块，同时保留块外用户自定义规则与注释；若旧文件中已手工写入无标记的同构 4 条规则，脚本会精确收编进托管块，**不产生重复规则**；若用户自定义修改过同类命令规则（例如改成 `forbidden`），脚本予以保留并在 `warnings` 中提示。
- **备份 + 写后双校验 + 自动回滚**：仅在实际发生变更时创建带时间戳的 `.bak-*` 备份；写入后自动执行：
  1. `codex features list`（传入对应 `CODEX_HOME`，校验 TOML 真实可加载）。
  2. `codex execpolicy check --pretty --rules <rules路径> -- git push --force origin main`（断言返回 `decision === "prompt"`）。
  任一步骤失败，自动用原文件字节快照回滚并报错。

### 2.3 退出码与异常处理（给 Agent）

| 退出码 | 错误码（`error.code`） | 含义 | Agent 应对动作 |
|---|---|---|---|
| `0` | — | 成功（含已是目标状态的幂等成功） | 解析 JSON，向用户汇报变更、备份路径、任何 `warnings` 与收尾提示 |
| `1` | `CONFIG_VERIFY_FAILED` / `RULES_VERIFY_FAILED` / `WRITE_FAILED` | 写入或校验失败（已自动回滚） | 查看 `error.details` 定位原因并向用户报告；确认已回滚 |
| `2` | `INVALID_ARGS` | CLI 参数错误 | 修正调用参数后重跑 |
| `3` | `PERMISSION_DENIED` | 无权访问 `$CODEX_HOME` 或执行 `codex`（常见于工作区沙箱限制） | 按宿主环境机制申请目录/命令权限后重试，切勿静默跳过校验 |
| `4` | `CODEX_NOT_FOUND` | 未找到 `codex` CLI（未改动任何文件） | 提示用户先安装 Codex CLI 或检查 `PATH` 后再执行初始化 |

---

## 三、完整合并参考模板与人工收尾

脚本最终确保全局 `config.toml` 包含以下合并状态：

```toml
# --- 顶层键（必须位于首个 [table] 之前） ---
sandbox_mode             = "danger-full-access"
approval_policy          = "on-request"
approvals_reviewer       = "auto_review"
web_search               = "live"
model_reasoning_summary  = "auto"
show_raw_agent_reasoning = false

# --- 子表配置 ---
[tui]
status_line = [
    "model-with-reasoning",
    "context-used",
    "used-tokens",
    "current-dir",
]
```

**人工收尾（脚本完成后务必提醒用户）**：
1. 退出并重启 `codex`（或新开会话），使新配置与规则生效。
2. 在 Codex CLI 内执行 `/statusline` 与 `/debug-config` 核对最终生效配置。
3. 若脚本输出了 `modelCatalog` 告警，按提示补齐自定义模型 JSON 中的上下文窗口字段。
