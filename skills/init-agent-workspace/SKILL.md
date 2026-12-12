---
name: init-agent-workspace
description: Initialize universal, idempotent, purely local Git environments and Agent prerequisites for any project across Windows, macOS, and Linux. Runs a single 5-step flow: git identity gate, Codex CLI global configuration (fill-missing-only) and dangerous-command rules, local Git repository with universal .gitignore, empty AGENTS.md and .agents/skills/ skeleton, and a skeleton-only initial commit. Use ONLY when explicitly invoked as /init-agent-workspace or $init-agent-workspace.
---

# init-agent-workspace

面向任意项目的通用、幂等、纯本地初始化技能（支持 Windows / macOS / Linux，以 macOS 为验证基准）。单次显式调用即可一次跑完全部 5 步，完成 **Agent 前置环境** 与 **Git 环境** 的就位，不产生任何默认远端副作用，也不涉及具体业务自身的运行时或依赖配置。

## 执行前必读

执行前请先完整阅读 [references/codex-cli-setup.md](references/codex-cli-setup.md)，理解 Codex CLI 全局配置的“只补缺失”策略、遗留清理规则、备份回滚护栏与退出码含义。

## 单一初始化流程（5 步）

调用统一入口脚本 `scripts/init-workspace.mjs`，无需逐项向用户确认，一次完成以下 5 个步骤：

1. **git 身份门禁**：在改动任何全局或项目文件之前，检测当前有效的 `user.name` 与 `user.email`（覆盖任意 git 配置层级与环境变量）。缺失任意一项时以非零状态（退出码 `5`）退出，提示用户设置身份后重新运行；门禁只做检测与提示，不写入任何 git 配置。
2. **Codex 全局配置（只补缺失）**：针对 `$CODEX_HOME/config.toml`（或 `~/.codex/config.toml`）与 `rules/default.rules`：
   - 执行前校验 `codex` 可执行文件存在（不存在时退出码 `4`，不改动任何文件）。
   - 仅在目标键缺失时写入推荐值：`sandbox_mode = "danger-full-access"`、`approval_policy = "on-request"`、`approvals_reviewer = "auto_review"`、`[tui].status_line`；已存在的值一律原样保留并在输出中提示与推荐值的差异。
   - 不写入 `web_search`、`model_reasoning_summary`、`show_raw_agent_reasoning`（机器上已有则原样保留）。
   - 清理历史 `[sandbox_workspace_write]` 表；在 `rules/default.rules` 托管块内写入 4 条 `decision = "prompt"` 高危命令规则（旧标记自动迁移，用户自定义同类规则保留并告警）。
   - 仅在实际变更时创建带时间戳的备份，写后双校验失败自动回滚；只读检查 `model_catalog_json` 并告警。
3. **Git 环境**：
   - 目标目录不是 Git 仓库时执行 `git init`（默认分支 `main`）；已是仓库时沿用，不重建、不改动已有分支。
   - `.gitignore` 不存在时写入内置通用模板（macOS、IDE、Python、Node、venv 超集，包含 `.agents/skills/`、`tmp/`、`temp/`，不包含 `.scratch/`）；已存在时沿用，不合并。
   - 默认不配置远端；传 `--remote <url>` 时仅执行 `git remote add origin <url>`，不推送、不联网。
4. **Agent 前置环境（项目侧）**：
   - `AGENTS.md` 不存在时生成空文件；已存在时沿用，不写入任何内容。
   - `.agents/skills/` 不存在时创建空目录（`.agents/` 仅在缺失时创建）；skill 软链由用户自行维护。
5. **首次提交**：
   - 仓库尚无提交历史时，自动创建只含本次生成骨架文件（`.gitignore`、`AGENTS.md`）的首次提交（被忽略的 `.agents/skills/` 不进入提交）。
   - 仓库已有提交历史或指定 `--no-commit` 时跳过；重复运行不产生新提交。

## 标准调用方式

```bash
# 1. 可选：先预览全流程预期变更与差异（不落盘、不备份）
node scripts/init-workspace.mjs --dry-run --json

# 2. 正式执行（推荐 Agent 始终加 --json 便于结构化解析）
node scripts/init-workspace.mjs --json
```

常用参数：
- `--target <dir>`：指定目标项目目录（默认当前工作目录）。
- `--codex-home <dir>`：覆盖默认的 `$CODEX_HOME` / `~/.codex`。
- `--remote <url>`：仅添加 `origin` 远端 URL（无推送或网络副作用）。
- `--no-commit`：跳过首次提交。
- `--no-rules`：跳过 `rules/default.rules`。
- `--no-backup`：不创建 Codex 配置 `.bak-*` 文件（内存回滚仍生效）。
- `--dry-run`：只预览预期变更与差异，不改动磁盘。
- `--json`：输出结构化 JSON 汇总结果。

> 如需单独运行子步骤，脚本亦提供 `scripts/setup-codex-cli.mjs` 与 `scripts/setup-project-skeleton.mjs`。

## 退出码

| 退出码 | 错误码 | 含义 |
|---|---|---|
| `0` | — | 成功（初始化完成或幂等无变更） |
| `1` | `CONFIG_VERIFY_FAILED` / `RULES_VERIFY_FAILED` / `WRITE_FAILED` / `GIT_*_FAILED` | 执行或写后校验失败（Codex 侧已自动回滚） |
| `2` | `INVALID_ARGS` | CLI 参数错误 |
| `3` | `PERMISSION_DENIED` | 权限不足（常见于沙箱限制访问 `~/.codex` 或运行 `codex`） |
| `4` | `CODEX_NOT_FOUND` | 未找到 `codex` CLI（未改动任何文件） |
| `5` | `GIT_IDENTITY_MISSING` | 缺少有效 git `user.name` 或 `user.email`（未改动任何文件） |
| `6` | `GIT_NOT_FOUND` | 未找到 `git` CLI（未改动任何文件） |

## 通用执行规范

1. **先读参考文档再执行**：执行前阅读 `references/codex-cli-setup.md`，明确策略、参数与边界处理。
2. **优先使用配套脚本**：统一调用 `scripts/init-workspace.mjs`（不要手工编辑或覆盖用户的 `~/.codex/config.toml` 与 `rules/default.rules`）。
3. **尊重权限边界**：涉及用户主目录（如 `~/.codex`）或全局 CLI 时，若受沙箱限制被拒绝，按宿主环境规范申请权限或如实向用户反馈，切勿静默跳过校验。
4. **交付透明**：执行结束后，向用户简明汇报：
   - 各步骤实际**变更项**（Codex 配置与规则、Git 仓库、`.gitignore`、`AGENTS.md`、`.agents/skills/`、远端、首次提交）
   - **备份路径**（如有）
   - **校验结果**（`codex features list`、`codex execpolicy check`）
   - **差异与告警**（保留的已有自定义配置与推荐值的差异、自定义规则告警、`model_catalog_json` 告警等）
   - **收尾步骤**（如重启 Codex 后执行 `/statusline` 与 `/debug-config` 核对生效配置）
