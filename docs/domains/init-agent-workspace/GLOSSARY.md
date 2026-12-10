# init-agent-workspace

一次运行建好 Agent 前置环境与 Git 环境的通用、幂等、纯本地初始化上下文。它只做与具体业务无关的前置准备，适用于任何项目。

## Language

**Agent 前置环境**：
Agent 开始工作前必须就位、且与具体业务无关的那部分环境：Codex CLI 全局配置（沙箱、审批、高危命令规则、状态栏），以及项目内的 `AGENTS.md` 与 `.agents/skills/`。
_Avoid_: agent 配置、工具环境

**Git 环境**：
项目作为 Git 仓库运行所需的最小本地骨架：仓库本身、通用 `.gitignore`，以及只含**骨架文件**的首次提交。

**骨架文件**：
首次提交所含的、由初始化生成的最小文件集合（`.gitignore`、`AGENTS.md`），不含任何业务内容。

**git 身份门禁**：
初始化流程最前面的一道检查：git 的有效 `user.name` 与 `user.email` 都存在才继续，否则在改动任何文件之前以非零状态退出。它只检测，从不写入身份。
_Avoid_: 身份检查、identity check
