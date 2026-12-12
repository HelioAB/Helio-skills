# init-agent-workspace 收窄为通用的 Git 环境与 Agent 前置环境初始化

## Problem Statement

在 macOS 上新开一个项目时，用户希望导入 `init-agent-workspace` 之后直接进入业务内容（包括业务自身的环境配置），而不是先手工处理 git 和 agent 的各项前置配置。

现有 skill 与旧开发平台耦合过紧，无法满足这个目标：

- 缺少最基础的仓库骨架能力：`git init`、通用 `.gitignore`、`AGENTS.md`、`.agents/` 仍停留在“规划中”。
- Codex 全局配置部分写入了与旧平台相关的键（`web_search`、`model_reasoning_summary`、`show_raw_agent_reasoning`），并且每次运行都强制对齐目标状态，会覆盖用户此后的手动修改。
- Spec 归档模块与通用初始化混在同一个 skill 里，并且默认带远端副作用（推送 `meta/specs`、调用 GitHub API 修改合并策略）。Spec 归档只在采用 Spec 工作流的项目里需要，不应成为每个项目的默认动作。

## Solution

把 `init-agent-workspace` 收窄为一个通用的、幂等的、纯本地的初始化 skill，一次运行完成两类前置环境：

1. **Agent 前置环境**：Codex CLI 全局配置（沙箱相关配置、审批策略、高危命令规则、定制状态栏）、空的 `AGENTS.md`、空的 `.agents/skills/`。
2. **Git 环境**：`git init`、内置通用 `.gitignore`、只含骨架文件的首次提交。

Spec 归档模块整体迁出，交给另一个独立的 skill 负责；两个 skill 之间保持单向依赖。

## Expected Behaviors

### 总体

1. 用户显式调用后一次跑完全部步骤，不逐项确认；保留 `--dry-run`（只预览、不落盘）与 `--json`（结构化输出）。
2. 所有步骤幂等：重复运行结果与运行一次相同，不产生重复文件、重复规则或重复提交。
3. 默认路径不产生任何远端副作用：不推送、不创建远端仓库、不调用 GitHub API。
4. Windows 与 Linux 的兼容代码保留，以 macOS 作为验证基准。

### 第 1 步：git 身份门禁

5. 流程一开始就检测 git 的有效身份（`user.name` 与 `user.email`，覆盖任意配置层级与环境变量）。
6. 没有身份时，在改动任何文件之前以非零状态退出，提示用户设置身份后重新运行本 skill。
7. 有身份时自动继续后续全部步骤。
8. 门禁只做检测与提示：不写入任何 git 身份，也不设置任何全局 git 配置项。

### 第 2 步：Codex 全局配置

目标文件为 `~/.codex/config.toml`（或 `$CODEX_HOME/config.toml`）与 `~/.codex/rules/default.rules`。

9. 只补缺失项：目标键不存在时写入；已存在时一律保留用户当前值，不覆盖，并在结果中提示与推荐值的差异。
10. 写入沙箱相关配置：`sandbox_mode = "danger-full-access"`，同步移除历史遗留的 `[sandbox_workspace_write]` 表。
11. 写入审批配置：`approval_policy = "on-request"`、`approvals_reviewer = "auto_review"`。
12. 在 `rules/default.rules` 的托管块内写入 4 条 `decision = "prompt"` 的高危命令规则：递归强制删除（`rm` 的 `-rf` 类变体）、强制推送（`git push` 的 force 类变体）、硬重置（`git reset --hard`）、清理未跟踪文件（`git clean` 的 force 类变体）。托管块只保留一份；旧标记的托管块迁移为新标记；用户自定义过的同类规则保留并告警。
13. 状态栏：`[tui].status_line` 不存在时写入推荐值（模型与推理强度、上下文占比、累计 token、当前目录）；已存在时不动。
14. 不再写入 `web_search`、`model_reasoning_summary`、`show_raw_agent_reasoning`。机器上已有这些键时原样保留，既不新增也不删除。
15. 保留原有护栏：
    - 执行前检查 `codex` 是否存在，不存在则不改动任何文件并报错退出。
    - TOML 无损合并，保留注释、换行符风格与其他表；顶层键写在第一个表头之前。
    - 仅在实际发生变更时创建带时间戳的备份。
    - 写入后校验配置可加载、规则可生效；任一校验失败则自动回滚。
    - 对自定义模型目录（`model_catalog_json`）只做只读检查，缺字段时告警而不修改。

### 第 3 步：Git 环境

16. 目标目录不是 Git 仓库时执行 `git init`，默认分支为 `main`；已是仓库时沿用，不重建、不改动已有分支。
17. `.gitignore` 不存在时，写入内置在 skill 里的通用模板（macOS、IDE、Python、Node、venv 超集），一次写入；已存在时沿用，不合并。
18. `.gitignore` 模板包含 `.agents/skills/`，不包含 `.scratch/`。
19. 不配置远端；提供可选参数 `--remote <url>`，仅执行 `git remote add`。

### 第 4 步：Agent 前置环境

20. `AGENTS.md` 不存在时生成空文件；已存在时沿用，不写入任何内容。
21. `.agents/skills/` 不存在时创建空目录；`.agents/` 只在缺失时创建。skill 软链暂由用户手工维护，本 skill 不负责创建或校验软链。

### 第 5 步：首次提交

22. 自动创建一个首次提交，只包含本次生成的骨架文件（`.gitignore`、`AGENTS.md`）；被忽略的 `.agents/skills/` 不进入提交。
23. 提供参数 `--no-commit` 跳过首次提交。
24. 仓库已有提交历史时不创建新的“首次”提交；重跑不产生新提交。

## Implementation Decisions

- **职责边界**：本 skill 只负责“agent 前置环境 + git 环境”。业务自身的环境配置（语言运行时、依赖安装等）不属于本 skill，由 Agent 在正常的业务任务流程中处理。
- **全局配置策略**：由“每次强制对齐”改为“只补缺失”。Codex 全局配置跨项目共享，强制对齐会在下一个项目里悄悄覆盖用户的手动修改。
- **本地优先**：默认流程无任何远端副作用。远端相关动作一律需要显式参数。
- **脚本组织**：一个脚本还是拆成多个由实现时决定，但必须满足上述全部行为，并继续遵守“先读参考文档、优先用脚本、不手改用户配置、交付时汇报变更/备份/校验/告警/收尾步骤”的通用执行规范。
- **SKILL.md 改写**：`skills/init-agent-workspace/SKILL.md` 由“能力路由表 + 规划中蓝图”改写为上述单一流程；描述保持仅显式调用时触发，并符合仓库的多宿主显式触发约定。原“规划中”清单中的 Agent 工作区骨架与 Git 仓库初始化两项标记为已实现。
- **参考文档更新**：`skills/init-agent-workspace/references/` 下的 Codex CLI 参考文档同步更新为目标行为，Codex 版本号标注为 0.174.0。脚本只检查 `codex` 是否存在，不做版本号比较，标注更新不提高运行要求。
- **Spec 模块迁出**：Spec 归档相关的脚本、参考文档及对应测试从 `init-agent-workspace` 中迁出（迁移而非删除），由新的独立 skill 承接。迁出后 `init-agent-workspace` 不再包含任何 Spec 归档、门禁 hook 或 GitHub workflow 相关逻辑。

## Testing Decisions

- **测试缝**：沿用仓库现成的隔离测试环境 `tests/init-agent-workspace/`，以 Node 内置测试运行器把脚本作为子进程运行在临时目录中，不新增测试缝。Codex 部分使用临时 `CODEX_HOME` 与 PATH 上的假 `codex` 桩；git 部分使用临时 `HOME`（控制 git 身份的有无）与临时目录。
- **好的测试**：验证脚本对外的行为与退出状态（写了什么、保留了什么、是否回滚、是否动了不该动的文件），不验证内部函数实现。
- **需覆盖的场景**：
  1. Codex 全局配置：空环境一次写全；重跑无变更且不新增备份；已有不同值被保留并提示差异；已有 `status_line` 不动；不写入 `web_search` 与两个 reasoning 键；4 条规则只写一份；写后校验失败时自动回滚。
  2. 身份门禁：无身份时非零退出且一个文件都不改动；有身份时继续。
  3. Git 环境：空目录运行后得到 `main` 分支、`.gitignore`、空 `AGENTS.md`、`.agents/skills/` 与只含骨架文件的首次提交；`.agents/skills/` 被忽略而 `.scratch/` 不被忽略；无远端；已有的仓库与文件原样沿用；重跑不产生新提交；`--no-commit` 与 `--remote <url>` 行为正确。
- **真机走查**（macOS 首次运行）：在一个真实项目目录上先 `--dry-run` 再正式执行；重启 Codex 后用 `/statusline` 与 `/debug-config` 核对生效配置。
- **静态检查**：`scripts/check-triggers.mjs` 通过。
- **先例**：仓库中已有的 Spec 归档测试采用同样的“临时仓库 + 子进程运行脚本”方式。注意目前没有针对 Codex CLI 配置脚本的测试，本次需要补上。

## Out of Scope

- Spec 归档新 skill 的设计与命名（目录结构、归档命令、门禁形式、`AGENTS.md` 是否追加工作流说明）。
- `docs/`、`.specs/`、`.scratch/` 三件套的创建——属于个人文档约定，归 Spec 归档新 skill 负责。
- 业务自身的环境配置与依赖安装。
- 自动创建 skill 软链；该项后续另行改进。
- 自动配置远端仓库或 GitHub 合并策略。
- 任何形式的自动 git 流程操作（建分支、推送、发起 PR）；开发流程由用户手动管理。

## Further Notes

- **交接给 Spec 归档新 skill 的决策**（随模块一并迁出，不在本 spec 内实现）：
  - 默认纯本地：`meta/specs` 只建在本地、不推送；`archive-spec.mjs` 默认本地模式。
  - GitHub workflow 门禁与 Squash Merge 策略改为显式开启。
  - 新 skill 同时负责一次建好三件套：`docs/`（持久化）、`.specs/`（阶段性）、`.scratch/`（可丢弃）；目录名统一为 `.specs/`。
  - 交接约定：新 skill 启动时检测目标是否为已初始化的 Git 仓库，不是则报错并提示先运行 `init-agent-workspace`；依赖单向，不反向调用。
- **与现有 ADR 的张力**：`docs/adr/0002-branch-local-specs-and-archive-only-orphan-branch.md` 写明归档模式“强依赖 Squash Merge 约束”并由“双层门禁兜底”，与“GitHub 部分显式开启”的决策存在张力。该 ADR 未考虑无远端的本地仓库，且 Helio-skills 仓库自身流程不受影响，因此不阻塞本 spec；新 skill 落地时需修订该 ADR。
- **与本方案一致的 ADR**：本地优先规格文档与外部化发布边界（ADR 0001）、多宿主显式触发策略（ADR 0002）。
- **未验证事项**：`approvals_reviewer` 键在 Codex CLI 0.174.0 上是否仍被识别，需在真机走查时通过写后校验与 `/debug-config` 确认。
- **现状备忘**：验证用的那台 macOS 机器上没有全局 `~/.gitconfig`，首次真机走查前需要先设置 git 身份。

## 后续变更（2026-12-11，移入 Helio-skills 开发分支时追加）

以下为本 Spec 定稿之后、Implement 之前发生的变化，正文保持原样：

- **ADR 0002 已提前修订**：原计划“新 skill 落地时修订”，现已原地改写为“默认纯本地、GitHub 侧门禁显式开启”，与本 Spec Further Notes 中的交接决策一致。
- **新 skill 已定名为 `init-doc-lifecycle`**：原属 Out of Scope，因持久文档需要实名引用而提前决定；其设计（目录结构、命令、门禁形式等）仍不在本 Spec 内。
- **补充决定：本地 pre-commit 门禁默认安装**：原交接决策只写了 GitHub 部分显式开启。
- **补充约束：两个 skill 解耦**：`init-agent-workspace` 面向通用项目，其 SKILL.md、参考文档与术语表不提及 `init-doc-lifecycle`；依赖仍是单向，由后者检测并提示先运行前者。
- **持久决策与术语已记录**：全局 `docs/adr/0003`（拆分与单向交接）、`docs/domains/init-agent-workspace/`（术语表与“只补缺失”ADR 0001）、`docs/domains/init-doc-lifecycle/GLOSSARY.md`（三件套）。
- **补充决定：通用 `.gitignore` 模板包含 `tmp/` 与 `temp/`**：覆盖常规项目的常见临时目录；三件套的丢弃层目录仍保留 `.scratch/` 命名并归 `init-doc-lifecycle` 负责，通用 `.gitignore` 模板仍不包含 `.scratch/`。
