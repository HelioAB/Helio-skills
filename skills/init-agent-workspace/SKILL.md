---
name: init-agent-workspace
description: Initialize and calibrate Agent workspaces and AI CLI tool environments for AI-assisted development projects across Windows, macOS, and Linux. Currently ready modules cover Codex CLI global configuration and dangerous-command approval rules, as well as the branch-local .specs/ + meta/specs archive workflow with dual-layer trunk guards. Trigger when the user asks to set up or calibrate Codex CLI, or to initialize or calibrate the Spec archive workflow and main-branch guards. Use ONLY when explicitly invoked as /init-agent-workspace or $init-agent-workspace.
---

# init-agent-workspace

面向 AI 协作开发项目的跨平台（Windows / macOS / Linux）Agent 工作区与工具环境初始化技能。采用渐进式按需加载：根据用户实际触发的场景，只读取对应子模块的说明文档并调用配套脚本，避免一次性加载无关上下文。

## 能力路由表（已就绪）

| 触发场景 | 参考文档（执行前必读） | 执行脚本 |
|---|---|---|
| 初始化 / 校准 Codex CLI 全局配置与高危命令询问规则（如“初始化 codex cli”、“配置 codex”、“校准 codex 权限/状态栏/搜索”） | `references/codex-cli-setup.md` | `scripts/setup-codex-cli.mjs` |
| 初始化 / 校准分支内 `.specs/` + `meta/specs` 归档工作流与双层主干门禁（如“初始化 spec 归档”、“配置 meta/specs 门禁”、“校准 archive-spec 脚本”） | `references/spec-archive-setup.md` | `scripts/setup-spec-archive.mjs` |

## 规划中 / 待实现模块蓝图

以下模块尚在规划中（暂未提供对应 `references/*.md` 与 `scripts/*`，请勿按已实现模块执行）：

1. **Agent 工作区基础骨架**（规划中 / 待实现）：自动生成空的 `AGENTS.md` 与 `.agents/` 目录。
2. **Codex CLI 初始化与校准**（已就绪，见上表）：配置全局 `config.toml` 与高危命令审批规则。
3. **Git 仓库基础初始化**（规划中 / 待实现）：自动执行 `git init` 并生成通用 `.gitignore`（供后续按需删减）。

> 后续实现新模块时，按相同结构在 `references/` 下补充说明文档、在 `scripts/` 下补充确定性脚本，并在上方已就绪路由表中注册。

## 通用执行规范

1. **先读子模块文档再执行**：命中场景后，完整阅读对应的 `references/*.md`，理解设计原因、脚本参数、退出码与边界处理。
2. **优先使用配套脚本**：凡是已脚本化的操作，直接调用 `scripts/` 下的脚本执行，不要手工拼写或直接覆盖用户的全局配置文件。
3. **尊重权限边界**：涉及用户主目录（如 `~/.codex`）或全局 CLI 时，若受沙箱限制被拒绝，按宿主环境规范申请权限或如实向用户反馈，切勿静默跳过校验。
4. **交付透明**：执行结束后，向用户简明汇报变更项、备份路径、校验结果、任何告警（warnings）以及需要人工完成的收尾步骤。
