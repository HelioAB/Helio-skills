# Agent Skill 开发、改进与审查设计原则调研与元技能架构分析

> **研究目的**：为构建个人元技能（形式如 `/<skill名称> <具体的开发、改进、审查要求>`）提供一手官方依据与架构蓝图，使 AI 能够基于业界公认的 Skill 设计模式与规范，对个人 Skill 进行高质量的开发引导、改进建议与系统审查。
>
> **信息源边界**：本文全部事实性结论均追溯至 **一手官方来源**（Anthropic 官方文档/工程博客与 `anthropics/skills` 仓库、OpenAI Codex 官方文档与 `openai/skills` 仓库、Agent Skills 开放规范 `agentskills.io` 与 `agentskills/agentskills` 仓库），不包含二手博客转述。

---

## 一、官方核心 Skill 设计原则（Core Official Skill Design Principles）

三大官方体系（Anthropic、OpenAI、Agent Skills Open Spec）在底层哲学上高度一致：**Skill 是基于文件系统的可复用能力包，核心矛盾是有限上下文窗口（context window）与无限领域知识之间的张力**。围绕这一矛盾，官方体系沉淀出以下七大核心原则。

### 1.1 渐进式披露（Progressive Disclosure）

渐进式披露是 Agent Skills 的首要架构原则，通过**三级按需加载机制**控制上下文开销（[Anthropic Engineering Blog](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)；[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)；[Agent Skills Specification](https://agentskills.io/specification)）：

| 层级 | 加载内容 | 加载时机 | 官方预算建议 |
| :--- | :--- | :--- | :--- |
| **Level 1: Discovery（发现层）** | `SKILL.md` YAML frontmatter 中的 `name` 与 `description` | 会话启动时始终注入系统上下文 | 每 Skill 约 **~100 tokens** |
| **Level 2: Activation（激活层）** | `SKILL.md` 正文（Markdown 指令） | 模型判定任务匹配或用户显式调用时按需读取 | **< 500 lines** 且 **< 5,000 tokens** |
| **Level 3: Execution（执行层）** | `references/`、`scripts/`、`assets/` 中的按需文件与脚本 | 正文指令显式指向并由模型通过工具读取或执行时 | 理论无上限（脚本执行时源码甚至无需进入上下文，仅输出进入） |

围绕渐进式披露的具体结构规范：
- **引用深度严格为一层（One Level Deep）**：所有参考文档必须从 `SKILL.md` 直接链接，禁止链式嵌套（`SKILL.md` -> `A.md` -> `B.md`）。Anthropic 文档明确指出，遇到多层嵌套引用时，模型可能只做局部预览而非完整读取，导致关键规则遗漏（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）。
- **长参考文件提供目录（TOC）**：对于篇幅较长（如超过 100 行）的参考文件，应在顶部提供清晰的目录，方便模型快速定位章节，避免全量通读或遗漏尾部内容（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）。
- **三种标准渐进式组织模式**（见 [OpenAI `skill-creator`](https://github.com/openai/skills/tree/main/skills/.system/skill-creator) 与 [Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）：
  1. **Pattern 1 — High-Level Guide with References**：`SKILL.md` 放核心流程与路由指针，详尽规则、Schema、示例拆入 `references/`，并显式写明“何时读取”。
  2. **Pattern 2 — Domain-Specific / Variant Organization**：按业务域、框架或云厂商拆分 `references/`（如 `aws.md`、`gcp.md`、`azure.md`），避免无关变体污染上下文。
  3. **Pattern 3 — Conditional Details**：`SKILL.md` 覆盖 80% 常见路径，仅在遇到特定边界/高级需求时指向对应的条件参考文件。

---

### 1.2 简洁性与精准度（Conciseness & Instruction Precision）

- **核心假设：模型已经很聪明（"Default assumption: Claude/the model is already very smart"）**：只补充模型**原本不知道**的专属领域知识、项目约定、私有流程和易错边界；不要在 Skill 中科普通用工具用法、编程常识或写冗长的背景铺垫。每一段文字都应接受三问检验：*“模型真的需要这段解释吗？”*、*“能假设模型已知这些信息吗？”*、*“这段话值得它消耗的 token 成本吗？”*（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）。
- **自由度校准（Degrees of Freedom）**：指令的约束强度必须与任务的脆弱度相匹配，而不是一刀切（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)；[Agent Skills Best Practices](https://agentskills.io)）：
  - **高自由度（文本启发式规则）**：适用于多种方案均有效、依赖上下文判断的任务（如代码审查、文档提炼）。
  - **中自由度（伪代码 / 带参脚本或模板）**：适用于存在推荐范式、但允许按参数调整的任务（如标准化报告生成）。
  - **低自由度（确定性脚本 / 精确命令）**：适用于脆弱、易出错、不可逆或强顺序依赖的操作（如数据库迁移、发布脚本），需明确要求按原样执行、不得随意改参数。
- **解释“为什么”优于堆砌全大写强硬词（"Explain the why" vs. `MUST`/`ALWAYS`）**：Anthropic 官方 `skill-creator` 指出，与其用大量全大写的 `ALWAYS`、`NEVER`、`MUST` 强压模型，不如用简洁语言说明约束背后的原因。过度刚性且缺乏动机的规则容易导致模型对特定句式**过拟合（overfit）**，在面对边界场景时失去合理泛化能力（[Anthropic `skill-creator/SKILL.md`](https://github.com/anthropics/skills/blob/main/skills/skill-creator/SKILL.md)）。
- **单一默认方案 + 逃生舱（Avoid Offering Too Many Options）**：不要把 4-5 种等价工具/方案并列让模型临场纠结；应给出**一个明确的默认路径**，仅在必要时附带简短的例外条件。同时保持全文**术语一致**（同一概念只用一个词）。

---

### 1.3 Frontmatter 与触发描述设计（Trigger Precision）

在渐进式披露机制下，`description` 是模型发现并决定是否激活 Skill 的**唯一依据**（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)；[Agent Skills Specification](https://agentskills.io/specification)）：

- **`name` 字段规范**（[Agent Skills Specification](https://agentskills.io/specification)）：
  - 必填，1–64 个字符；
  - 仅允许 Unicode 小写字母、数字与连字符（`a-z`, `0-9`, `-`），禁止大写、空格、下划线；
  - 禁止以 `-` 开头/结尾，禁止连续连字符 `--`；
  - 必须与父目录名称完全一致（NFKC 规范化后）；
  - **Anthropic 平台额外限制**：禁止包含保留词 `anthropic`、`claude`（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)），推荐使用动名词（gerund `-ing`）或清晰动词短语命名。
- **`description` 字段规范**：
  - 必填，非空，最大 **1,024 字符**（[Agent Skills Specification](https://agentskills.io/specification)）；
  - **第三人称陈述**：同时写明 **做什么（What it does）** 与 **何时使用（When to use it）**，包含用户自然语言中真实会出现的意图短语与关键词（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）；
  - **克服 Under-triggering**：当前模型普遍倾向于保守触发（under-trigger），Anthropic 建议将描述写得更明确、略带“主动引导性（slightly pushy）”，显式列举应触发的典型语境（[Anthropic `skill-creator/SKILL.md`](https://github.com/anthropics/skills/blob/main/skills/skill-creator/SKILL.md)）；
  - **防范 Over-triggering**：在描述中必要时界定不适用范围（边界排除），并通过正负样本集（`should-trigger` / `should-not-trigger`）验证触发精准度（[Agent Skills Docs](https://agentskills.io)）。
- **显式调用 vs 隐式调用边界**：
  - 对于含破坏性/高副作用操作，或仅供用户按需手动触发的工作流（如 `/deploy`、元技能等），应显式关闭模型自动触发：
    - Claude Code：使用 frontmatter 字段 `disable-model-invocation: true`（配合 `user-invocable` 形成完整可见性矩阵，[Claude Code Skills Docs](https://code.claude.com/docs/en/skills)）。
    - OpenAI Codex：使用 `agents/openai.yaml` 中的 `policy.allow_implicit_invocation: false`（[OpenAI Codex Skills Docs](https://developers.openai.com/codex/skills)）。

---

### 1.4 结构、链接完整性与确定性校验（Structural & Link Integrity）

- **标准目录布局**（[Agent Skills Specification](https://agentskills.io/specification)）：
  ```text
  <skill-name>/
  ├── SKILL.md          # 必填：YAML frontmatter + Markdown 正文
  ├── scripts/          # 可选：可执行脚本（确定性逻辑）
  ├── references/       # 可选：按需读取的参考文档、规则、Schema
  └── assets/           # 可选：模板、静态素材、输出脚手架
  ```
- **禁止无关辅助文件**：OpenAI `skill-creator` 明确规定，Skill 目录是给 Agent 消费的紧凑包，**不要在 Skill 目录内创建冗余的 `README.md`、`CHANGELOG.md`、安装指南或开发日志**（[OpenAI `skill-creator`](https://github.com/openai/skills/tree/main/skills/.system/skill-creator)）。
- **跨平台路径统一使用正斜杠 `/`**：即使在 Windows 下开发，所有文档引用和脚本路径一律使用正斜杠（如 `references/rubric.md`、`scripts/check.py`），禁止使用 Windows 风格反斜杠 `\`（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）。
- **MCP 工具全限定名**：若 Skill 指令调用 MCP 工具，必须使用 `ServerName:tool_name` 全限定格式，避免跨服务器工具名冲突或解析失败（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）。
- **禁止硬编码时效性信息（Time-Sensitive Info）**：避免在主流程中写“2025年8月前用方案A，之后用方案B”之类易过时规则；如确有历史兼容需求，应隔离在折叠/独立的历史章节中或改由脚本动态探测（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）。
- **自动化结构校验**：通过官方或自建校验器（如 `skills-ref validate`、[OpenAI `quick_validate.py`](https://github.com/openai/skills/tree/main/skills/.system/skill-creator)）在提交前自动校验 frontmatter 合法性、目录名一致性、未替换占位符与文件结构。

---

### 1.5 脚本/资产 vs 散文（Scripts/Assets vs. Prose）与工作流保障

- **何时用脚本替代散文**：当任务涉及确定性计算、严格格式解析、文件批量处理、结构校验或高频重复样板代码时，应沉淀到 `scripts/` 中，避免让模型每次现场手写代码引入随机错误和 token 浪费（[Agent Skills Docs](https://agentskills.io)；[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）。
- **脚本设计原则 — "Solve, Don't Punt"**：脚本应自行优雅处理常见异常（如文件不存在、输入为空、格式异常）并返回清晰可读的诊断信息，而不是直接抛出原始堆栈（stack trace）甩给模型去猜（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）。
- **明确执行意图（Execute vs. Read）**：在 `SKILL.md` 中应明确区分“运行该脚本”与“阅读该脚本作为参考”，并对黑盒脚本提供 `--help` 支持，减少不必要的源码上下文消耗。
- **复杂工作流的防错机制**（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）：
  - **可复制清单（Checklist）**：为多步骤复杂流程提供显式清单，引导模型逐步核对勾选；
  - **计划-校验-执行（Plan-Validate-Execute）**：在开放式或高风险修改前，先产出可检验的中间产物（计划/清单/diff 预览），经脚本或用户验证后再执行落地。

---

### 1.6 测试、评测与持续迭代（Testing, Evals & Iteration）

- **真实场景驱动，拒绝空洞泛化**：从真实痛点、具体项目产物与失败案例出发构建 Skill，而非让 LLM 凭空生成通用套话（[Agent Skills Docs](https://agentskills.io)）。
- **多模型梯度验证**：Skill 效果随底座模型能力变化。Anthropic 建议按目标模型梯度测试：轻量模型（如 Haiku）检验指令引导是否充分；主力模型（如 Sonnet）检验清晰度与 token 效率；旗舰模型（如 Opus）检验是否过度解释（[Anthropic Best Practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)）。
- **Eval 驱动与防过拟合**：使用结构化测试用例（如 `evals/evals.json`）做 `with_skill` vs `without_skill`（baseline）对照，结合显式断言（assertions）量化通过率、耗时与 token 开销；优化描述时采用 train/validation 划分，防止针对少数样本过拟合（[Agent Skills Docs](https://agentskills.io)；[Anthropic `skill-creator`](https://github.com/anthropics/skills/tree/main/skills/skill-creator)）。

---

### 1.7 官方明确列出的反模式清单（Documented Anti-Patterns）

| 反模式 | 典型表现 | 危害 | 官方来源 |
| :--- | :--- | :--- | :--- |
| **单体巨石 `SKILL.md`** | 正文超过 500 行，把详细规范、示例、API 文档全塞在一起 | 激活后严重挤占上下文与压缩缓冲，干扰注意力 | Anthropic Best Practices / Agent Skills Spec |
| **多层链式引用** | `SKILL.md` -> `refA.md` -> `refB.md` | 模型可能仅局部预览下游文件，漏读核心约束 | Anthropic Best Practices |
| **模糊/被动描述** | `description: helps with docs` | 严重 under-trigger，模型在真正需要时不调用 | Anthropic Best Practices / `skill-creator` |
| **过度科普与堆砌 `MUST`** | 解释模型已知的基础概念；通篇全大写 `ALWAYS`/`NEVER` | 浪费 token；诱发过拟合与边界僵化 | Anthropic Best Practices / `skill-creator` |
| **Windows 反斜杠路径** | `scripts\validate.py` | 在 Unix/跨平台 Agent 环境中直接失效 | Anthropic Best Practices |
| **硬编码时效性规则** | “2025年8月前使用旧 API” | 随时间迅速腐化并误导模型 | Anthropic Best Practices |
| **选项过载与术语漂移** | 同一任务给出 4 种工具不设默认；同一概念混用多词 | 增加决策熵，导致输出风格与执行路径不稳定 | Anthropic Best Practices |
| **脚本甩锅（Punting）** | 脚本不处理异常，直接抛 raw traceback | 消耗多轮上下文排错，降低确定性 | Anthropic Best Practices |
| **Skill 包内塞冗余文档** | 在 skill 目录放 `README.md`、`CHANGELOG.md` 等 | 制造无关噪声文件，增加维护与检索负担 | OpenAI `skill-creator` |

---

## 二、Anthropic vs. OpenAI vs. Agent Skills Spec 横向对比

三者共享开放核心（`SKILL.md` + YAML frontmatter + 三级渐进式披露 + `scripts/`/`references/`/`assets/`），但在**扩展元数据承载方式、运行时能力与官方元技能定位**上存在显著差异。

| 维度 | Agent Skills Open Spec (`agentskills.io`) | Anthropic（Platform Docs + Claude Code） | OpenAI（Codex / `openai/skills`） |
| :--- | :--- | :--- | :--- |
| **定位** | 跨平台最小公共开放规范 | 完整运行时 + 工程化评测生态 | 标准化脚手架 + UI/策略解耦 |
| **核心 Frontmatter 字段** | `name`（必填）、`description`（必填）、`license`、`compatibility`（≤500字）、`metadata`、`allowed-tools`（实验） | 兼容开放规范；`name` 禁用 `anthropic`/`claude`；Claude Code 扩展了 `disable-model-invocation`、`user-invocable`、`context: fork`、`argument-hint` 等字段 | `SKILL.md` 保持精简开放规范（`name`、`description` 等），将平台专有字段剥离至独立文件 |
| **平台专属元数据文件** | 无（严格解析器会拒绝未知 frontmatter 字段） | 直接扩展在 `SKILL.md` frontmatter 中（面向 Claude Code） | 独立置于 `agents/openai.yaml`（含 `interface` UI展示、`policy.allow_implicit_invocation`、`dependencies` MCP/工具依赖） |
| **目录发现路径** | 标准包结构 `<skill>/SKILL.md` | 项目 `.claude/skills/`、用户 `~/.claude/skills/` 及插件市场 | 仓库 `.agents/skills/`、用户 `~/.agents/skills/`、系统内置 `.system/` |
| **动态注入与执行隔离** | 规范层不绑定特定宿主语法 | Claude Code 支持 `$ARGUMENTS`/`$0`/`$N`、`${CLAUDE_SKILL_DIR}`、动态命令注入 `` !`cmd` ``、`context: fork`（隔离 subagent 执行） | 支持 `$skill-name` 显式调用、通过 `openai.yaml` 声明工具/MCP 依赖与默认提示词 |
| **正文字数/行数建议** | `< 500 lines`、`< 5,000 tokens` | `< 500 lines`；强调按需拆 `references/`（一层深度） | `< 500 lines`；强调三大渐进披露 Pattern 与禁止 `README.md` 等冗余文件 |
| **官方校验工具** | `skills-ref validate ./my-skill`（`agentskills/agentskills`） | `skill-creator/scripts/quick_validate.py` + 评测流水线 | `skill-creator/scripts/quick_validate.py` + `init_skill.py` + `generate_openai_yaml.py` |
| **官方 `skill-creator` 侧重** | 提供文档指南（Best Practices / Evaluating / Optimizing Descriptions / Using Scripts） | **软件工程化评测闭环**：创建、修改、多 subagent 盲评、基准对比、自动描述优化循环、HTML Review 面板 | **脚手架与规范落地**：6 步创建流程、初始化脚本、元数据生成脚本、快速合规校验 |

**对跨平台个人仓库（同时维护 `.claude/skills/` 与 `.agents/skills/`）的直接启示**：
1. **`SKILL.md` 正文与基础 frontmatter 应以 Agent Skills Spec 为最大公约数**：确保 `name`、`description` 严格合规，避免在通用 Skill 中强依赖某一宿主独有的动态语法（如 Claude Code 的 `` !`cmd` ``）。
2. **明确标注平台扩展字段**：若使用 `disable-model-invocation`、`argument-hint`、`context: fork`（Claude Code）或 `agents/openai.yaml`（Codex），需知晓另一端会忽略或严格校验器可能报错，在审查时应区分“通用规范问题”与“宿主兼容性提示”。

---

## 三、官方元技能（`skill-creator`）解剖

### 3.1 Anthropic `anthropics/skills/skills/skill-creator`

Anthropic 的 `skill-creator`（[GitHub 源码](https://github.com/anthropics/skills/tree/main/skills/skill-creator)）将 Skill 视作**可测试、可度量的软件工程组件**，其架构高度模块化：

- **职责范围**（见其 frontmatter）：覆盖从零创建（create）、修改优化（modify & improve）、运行评测（run evals）、带方差分析的基准对比（benchmark with variance analysis），以及触发描述优化（optimize description for triggering accuracy）。
- **专业化子代理分工（`agents/`）**：
  - `agents/grader.md`：对照预设断言（assertions）审查执行轨迹（transcript）与产出文件，给出带证据的 pass/fail 判定。
  - `agents/comparator.md`：对两份输出（如 `with_skill` vs `without_skill` baseline）做**盲评（blind A/B comparison）**，判定胜负。
  - `agents/analyzer.md`：剖析某版本胜出或失败的根因，将洞见反哺到下一轮指令迭代。
- **脚本工具链（`scripts/` 与 `eval-viewer/`）**：
  - `run_eval.py` / `run_loop.py`：批量并发运行正负触发测试与任务评测循环；
  - `improve_description.py`：基于触发测试结果自动迭代优化 `description`；
  - `aggregate_benchmark.py`：聚合多次运行的通过率、耗时与 token 统计；
  - `quick_validate.py`：静态校验 frontmatter 与目录结构；
  - `eval-viewer/generate_review.py`：生成本地 HTML 可视化审查界面，供人工定性检查轨迹与对比结果。
- **核心设计洞见**：
  - 不盲目相信主观感觉，强调 **Draft -> Test/Eval -> Analyze -> Refine** 闭环；
  - 强调写作风格上的“解释原因”而非暴力约束，防止对少量测试样例过拟合。

### 3.2 OpenAI `openai/skills/skills/.system/skill-creator`

OpenAI 的 `.system/skill-creator`（[GitHub 源码](https://github.com/openai/skills/tree/main/skills/.system/skill-creator)）走的是**轻量化脚手架 + 规范约束 + 关注点分离**路线：

- **清晰的 6 步创建流程**：理解需求与具体示例 -> 规划可复用资源（`scripts/`、`references/`、`assets/`） -> 初始化目录（`init_skill.py`） -> 编辑 Skill 内容与脚本 -> 校验与打包（`quick_validate.py`） -> 基于真实使用迭代。
- **工具脚本职责聚焦（`scripts/`）**：
  - `init_skill.py`：一键生成合规目录与 `SKILL.md` 模板，避免手工拼错命名或 frontmatter；
  - `generate_openai_yaml.py`（配合 `references/openai_yaml.md`）：生成并维护 UI 展示、调用策略与 MCP 依赖配置；
  - `quick_validate.py`：校验 YAML 格式、命名规范（≤64 字符、小写字母/数字/连字符）、必填描述、是否残留脚手架占位符。
- **核心设计洞见**：
  - 严格防止目录膨胀（显式禁止生成 `README.md`、`CHANGELOG.md` 等非 Agent 消费文件）；
  - 将“如何做任务（`SKILL.md`）”与“平台如何展示和调度它（`agents/openai.yaml`）”解耦。

### 3.3 两者对个人元技能的启发

| 借鉴来源 | 值得吸收的设计 | 在个人轻量元技能中应克制的部分 |
| :--- | :--- | :--- |
| **Anthropic `skill-creator`** | 渐进式披露、Explain the why、自由度校准、触发描述正负样本思维、区分“静态审查”与“实测验证” | 不必在每次轻量审查/改写时都拉起全套多 subagent benchmark 与 HTML eval-viewer（可设为按需可选的深度验证阶段） |
| **OpenAI `skill-creator`** | 极简目录约束、确定性脚本做静态校验（`quick_validate` 思路）、清晰的分步创建流程与渐进式拆分 Pattern | 不必强制为每个个人 skill 生成 `agents/openai.yaml`（按需可选，保持 `SKILL.md` 跨平台纯净） |

---

## 四、面向用户个人元技能（`/<skill> <开发/改进/审查要求>`）的架构分析

结合用户目标——**一个统一的个人元技能，支持开发、改进与审查，默认基于业界公认模式给出清晰、可落地的建议（扩展用户原有的人工检查项：渐进式披露、简练精准、链接有效）**——下面给出具体的架构分析与设计蓝图。

### 4.1 模式设计与目录架构（Mode Routing + Progressive Disclosure）

该元技能本身就应成为渐进式披露的样板工程：**`SKILL.md` 仅做轻量路由与共享契约（控制在 120–180 行以内）**，具体模式流程、审查量表、反模式清单全部一层深度拆入 `references/`，机械性校验下沉至 `scripts/`：

```text
<skill-name>/                     # 例如 skill-architect / skill-craft / skill-review
├── SKILL.md                      # 轻量入口：Frontmatter + 意图路由 + 交互原则 + 输出契约
├── references/                   # 一层深度，按模式按需加载
│   ├── rubric.md                 # 8 维度审查与设计量表（含分级标准）
│   ├── mode-author.md            # 「开发」模式流程：需求澄清 -> 架构规划 -> 脚手架/草稿
│   ├── mode-refine.md            # 「改进」模式流程：诊断现状 -> 最小改动方案 -> 确认后修改
│   ├── mode-review.md            # 「审查」模式流程：脚本快检 -> 语义审查 -> 分级报告
│   └── portability.md            # 可选：Agent Skills Spec vs Claude Code vs Codex 兼容性速查
└── scripts/                      # 确定性静态检查（不依赖模型肉眼数行数和找断链）
    └── check_skill.py            # (或 .mjs) 静态检查：frontmatter、行数/字数、链接有效性、引用深度、反斜杠、冗余文件
```

**路由逻辑（三大模式统一入口）**：
1. **审查模式（Review）**：用户要求“审查/评审/检查/体检 `<某 skill>`” -> 先运行 `scripts/check_skill.py` 获取确定性事实 -> 按需读取 `references/mode-review.md` 与 `references/rubric.md` -> 输出分级诊断报告与具体修改建议，**默认只读不改文件**。
2. **改进模式（Refine）**：用户要求“改进/优化/重构/精简 `<某 skill>`（或针对某问题优化）” -> 先执行定向诊断（含脚本快检） -> 读取 `references/mode-refine.md` 与 `references/rubric.md` -> 先提出**改动清单与理由**，待用户确认后再实施最小必要修改。
3. **开发模式（Author）**：用户要求“新建/设计/开发一个 `<某用途>` 的 skill” -> 读取 `references/mode-author.md`（及 `references/rubric.md` 关键约束） -> 先澄清使用场景、触发词、自由度与是否需要脚本/参考文件 -> 给出目录与 `SKILL.md` 设计方案 -> 确认后落盘并跑 `scripts/check_skill.py` 自检。

**元技能自身的 Frontmatter 策略**：
- `name` / `description` 严格符合 Agent Skills Spec，保证在 `.claude/skills/` 与 `.agents/skills/` 双端均可正常识别。
- `argument-hint`（如 `"[review|refine|author] <target-skill-or-goal>"`）提升斜杠调用体验。
- **关于 `disable-model-invocation`**：由于元技能通常由用户显式通过 `/<skill> ...` 召唤，且不希望模型在普通编码对话中误触发，建议按需评估是否在 Claude Code 侧使用 `disable-model-invocation: true`（或若需兼顾自然语言“帮我审查一下这个 skill”自动触发，则保留默认 `false` 并把 `description` 的正负边界写清晰）。

---

### 4.2 完整的设计与审查量表（Review & Design Rubric）

下表将用户原有的人工检查项与一手官方文档的核心维度整合为 **8 个正交维度**，并明确划分**确定性脚本检查**与**LLM 语义审查**的职责边界：

| # | 审查维度 | 对应用户原有检查 / 一手依据 | 检查要点 | 执行方式 | 典型级别 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **规范与结构合规**<br>(Spec & Structure) | Agent Skills Spec / OpenAI `quick_validate` | `SKILL.md` 存在；YAML frontmatter 合法；`name` 合规（1–64 字符、小写/数字/连字符、无连续 `--`、与父目录一致、无保留词）；`description` 非空且 ≤1,024 字符；无未替换占位符；目录内无 `README.md`/`CHANGELOG.md` 等冗余文件 | **脚本确定性检查** | Blocker / Major |
| **2** | **链接与路径完整性**<br>(Link & Path Integrity) | **用户原检查：链接有效** / Anthropic Best Practices | `SKILL.md` 及 `references/` 中所有相对路径链接（Markdown 链接与反引号内文件路径）目标真实存在；所有路径使用正斜杠 `/`（无 Windows `\`）；`references/` 中无孤儿文件（存在但从未被 `SKILL.md` 提及）；MCP 工具名符合 `ServerName:tool_name` | **脚本确定性检查** + 语义复核 | Blocker / Major |
| **3** | **渐进式披露与上下文经济性**<br>(Progressive Disclosure) | **用户原检查：渐进式披露** / 三大官方核心原则 | `SKILL.md` 正文 `< 500 lines`（理想 `< 300 lines`）且 `< 5,000 tokens`；参考文件严格**一层深度**（无 `ref -> ref` 链式嵌套）；超长参考文件（>100 行）顶部有 TOC；`SKILL.md` 对每个引用文件均写明**“何时读取”**的触发条件 | **脚本检查行数/深度** + LLM 评估拆分合理性 | Major |
| **4** | **触发精准度**<br>(Trigger Precision / CSO) | Anthropic & Agent Skills Spec | `description` 使用第三人称，同时讲清 **What** 与 **When**；包含真实用户意图词，避免过泛导致 under-trigger；有明确边界避免 over-trigger；高副作用/仅手动 skill 是否正确配置了调用限制策略 | **LLM 语义审查**（可辅助生成 3-5 个正负触发样例验证） | Major |
| **5** | **简洁性与表达精准度**<br>(Conciseness & Precision) | **用户原检查：简练精准** / Anthropic Best Practices | 遵循“模型已经很聪明”原则，无常识科普与空话；每段内容值得其 token 成本；以清晰祈使句为主并适度 **Explain the why**，避免滥用全大写 `MUST`/`ALWAYS` 造成过拟合；术语一致；无多方案并列让人纠结（有默认路径） | **LLM 语义审查** | Major / Minor |
| **6** | **自由度校准与确定性分工**<br>(Degrees of Freedom & Scripts) | Anthropic Best Practices / Agent Skills Docs | 指令约束强度与任务脆弱度匹配（高/中/低自由度）；机械、脆弱、重复操作是否下沉为 `scripts/`；脚本是否满足 **Solve, don't punt**（优雅报错、支持 `--help`）；`SKILL.md` 是否明确区分“执行脚本”与“阅读脚本”；复杂流程是否有 checklist 或 plan-validate-execute 防错环 | **LLM 语义审查** + 脚本代码快检 | Major / Minor |
| **7** | **反模式与时效性排查**<br>(Anti-Patterns & Hygiene) | Anthropic Best Practices / OpenAI `skill-creator` | 无硬编码时效性规则（如具体日期前后的分支）；无跨平台冲突却未说明的宿主专有语法；无把一次性任务上下文硬编码进通用 skill；无过度拆分导致的碎片化 | **LLM 语义审查** + 脚本启发式提示 | Minor / Major |
| **8** | **可验证性与演进就绪度**<br>(Verifiability & Eval Readiness) | Anthropic `skill-creator` / Agent Skills Docs | 是否有清晰的“完成定义（Definition of Done）”或可核验输出格式；针对关键/高频 skill，是否具备或易于构造代表性测试输入与正负触发用例（`should-trigger` / `should-not-trigger`） | **LLM 语义审查** | Minor（按需） |

---

### 4.3 输出与交互模式（"Review / Advise First" 协议）

为契合用户“先给基于最佳实践的建议，由人拍板后再改”的工作流，建议采用**确定性事实先行 + 分级建议 + 显式确认门禁**的交互协议：

1. **阶段 1 — 确定性快检（静默执行）**：先运行 `scripts/check_skill.py <target-dir>`，拿到客观指标（行数、估算 token、frontmatter 合规项、断链/孤儿文件、引用深度、反斜杠等）。
2. **阶段 2 — 结构化诊断报告（默认先输出，不直接改文件）**：
   - **概览卡片**：目标路径、行数/估算 token、引用文件数、静态检查通过情况、总体评价。
   - **分级问题列表**（严格按 `Blocker` > `Major` > `Minor` 排序，每条必须包含）：
     - **位置**：精确到文件与行号/章节；
     - **依据**：对应量表中的哪一条原则（避免主观臆断）；
     - **现状问题**：具体指出哪里有问题；
     - **建议改动**：给出可直接落地的改法或精简/重写片段预览。
   - **做得好的地方（简短 1-3 条）**：明确哪些部分无需改动，防止后续误删有效设计。
3. **阶段 3 — 确认与落地（仅在用户同意后执行）**：
   - 询问用户希望采纳哪些条目（支持“全改 / 只改 Blocker+Major / 按编号选择”）；
   - 修改完成后再次运行 `scripts/check_skill.py` 做回归校验并汇报前后指标对比（如 `SKILL.md` 行数变化、断链清零）。

---

### 4.4 构建个人元技能的常见陷阱与权衡（Pitfalls & Trade-offs）

1. **陷阱一：元技能自身变成“巨石反面教材”**
   - *表现*：把 8 个维度的详细规则、反模式、开发/改进/审查三套流程全写进元技能自己的 `SKILL.md`，导致它本身超过 500 行。
   - *对策*：严格以身作则——`SKILL.md` 只保留路由表、交互契约与输出骨架，所有量表与模式细节一层深度放入 `references/`，且只在对应模式加载。
2. **陷阱二：盲目教条化与“为了拆分而拆分”**
   - *表现*：把一个原本只有 90 行、逻辑连贯的简单 Skill 强行拆成 `SKILL.md` + 3 个 `references/` 文件，反而增加模型的工具调用轮次与阅读开销。
   - *对策*：在量表中明确**收益门槛**——渐进式披露是为了解决上下文膨胀与条件分支噪声，而非机械指标；短小单一职责的 Skill 保持单文件反而是最佳实践。
3. **陷阱三：把重型 Eval 框架强绑进日常审查**
   - *表现*：照搬 Anthropic `skill-creator` 的多 subagent 盲评 + HTML benchmark 面板到每次日常审查，导致反馈极慢、token 消耗过高。
   - *对策*：分层按需——日常默认走**“确定性脚本快检 + LLM 语义审查”**的轻量闭环；仅当用户明确要求测试触发率或 A/B 对比效果时，才提供正负触发样例集或引导做实测对比。
4. **陷阱四：忽视双端（Claude Code & Codex）兼容性边界**
   - *表现*：仓库同时向 `.claude/skills/` 与 `.agents/skills/` 建链，但审查时未区分通用规范与单平台特性，导致一端报错或静默失效。
   - *对策*：在 `references/portability.md` 中清晰区分 **Core Spec（双端通用）**、**Claude Code 扩展**、**Codex 扩展**，审查报告对单端专有特性给出“兼容性提示”而非一概判错。
5. **陷阱五：审查沦为“措辞重写癖”**
   - *表现*：挑不出结构性问题时，热衷于把原本清晰的句子换一种说法重写，或顺手加上一堆 `MUST`/`CRITICAL` 强硬词。
   - *对策*：在元技能中明文规定**“克制原则”**：只有当改动能在触发率、token 效率、正确性或可维护性上带来可解释的收益时才提出建议；无实质问题时允许直接给出“通过，无需改动”。

---

## 五、一手信息源索引（Primary Sources Index）

### Anthropic
1. **Anthropic Platform Docs — Skill Authoring Best Practices**：
   - `https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices`
   - 核心覆盖：渐进式披露、conciseness、degrees of freedom、naming/reserved words、Windows 路径、MCP 全限定名、time-sensitive info、scripts ("solve, don't punt")、workflows/checklists/plan-validate-execute、多模型测试。
2. **Anthropic Engineering Blog — Equipping agents for the real world with Agent Skills**：
   - `https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills`
   - 核心覆盖：Agent Skills 的文件系统包架构与三级渐进式披露设计哲学。
3. **Claude Code Docs — Extend Claude with skills**：
   - `https://code.claude.com/docs/en/skills`
   - 核心覆盖：Claude Code frontmatter 扩展（`disable-model-invocation`、`user-invocable`、`context: fork`、`argument-hint`）、参数替换（`$ARGUMENTS`、`${CLAUDE_SKILL_DIR}`）、动态上下文注入（`` !`command` ``）与目录发现规则。
4. **Anthropic Official Skills Repository (`anthropics/skills`) — `skill-creator`**：
   - 仓库：`https://github.com/anthropics/skills`
   - 元技能目录：`https://github.com/anthropics/skills/tree/main/skills/skill-creator`
   - 关键源码路径：`skills/skill-creator/SKILL.md`、`agents/{grader,comparator,analyzer}.md`、`scripts/{run_eval,run_loop,improve_description,aggregate_benchmark,quick_validate}.py`、`eval-viewer/generate_review.py`。

### OpenAI
5. **OpenAI Codex Official Docs — Agent Skills**：
   - `https://developers.openai.com/codex/skills`
   - 核心覆盖：Codex Skill 目录布局、渐进式披露、`.agents/skills/` 发现层级、`agents/openai.yaml`（`interface`、`policy.allow_implicit_invocation`、`dependencies`）。
6. **OpenAI Official Skills Repository (`openai/skills`) — `.system/skill-creator`**：
   - 仓库：`https://github.com/openai/skills`
   - 元技能目录：`https://github.com/openai/skills/tree/main/skills/.system/skill-creator`
   - 关键源码路径：`skills/.system/skill-creator/SKILL.md`、`scripts/{init_skill,quick_validate,generate_openai_yaml}.py`、`references/openai_yaml.md`（涵盖禁止 `README.md` 等冗余文件、渐进式披露 Pattern 1/2/3 与静态校验规则）。

### Agent Skills Open Specification
7. **Agent Skills Official Specification (`agentskills.io`)**：
   - 规范页：`https://agentskills.io/specification`
   - 官方指南站：`https://agentskills.io`（涵盖 Best Practices、Optimizing Descriptions、Evaluating Skill Output Quality、Using Scripts）。
8. **Agent Skills Reference Implementation (`agentskills/agentskills`)**：
   - 仓库：`https://github.com/agentskills/agentskills`
   - 关键工具：`skills-ref`（`skills-ref validate ./my-skill` 参考校验器）。
