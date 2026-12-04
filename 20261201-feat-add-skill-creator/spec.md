# Spec: `skill-craft` 个人元技能

- **Spec ID**: `002-feat-add-skill-creator`
- **Target Skill**: `skill-craft`（开发期落盘 `drafts/skill-craft/`，验证升格后移入 `skills/skill-craft/`）
- **状态**: 待实现（设计共识已确认）
- **关联持久文档**:
  - [GLOSSARY-MAP.md](../../docs/GLOSSARY-MAP.md)
  - [skill-craft 领域词汇表](../../docs/domains/skill-craft/GLOSSARY.md)
  - [ADR-0001: 将 skill-craft 限定为 Create/Refine/Review 三合一边界](../../docs/domains/skill-craft/adr/0001-skill-craft-scope-boundary.md)
  - [ADR-0002: 以纯 Open Spec 为唯一规范基准](../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)
- **只读参考调研**: [skill-authoring-and-review-principles.md](./research/skill-authoring-and-review-principles.md)

---

## 1. 背景与目标

基于 Anthropic、OpenAI 与 Agent Skills Open Spec 的一手规范与实践，构建一个轻量、跨平台、中文编写的个人元技能 `skill-craft`，以统一入口支持个人 skill 的**新建（Create）**、**改进（Refine）**与**只读审查（Review）**。

核心设计目标：
1. **以身作则践行渐进式披露**：`skill-craft` 自身作为样板工程，`SKILL.md` 保持精简路由与共享契约（目标 `< 150` 行），详细量表与模式流程按需一层深度拆入 `references/`。
2. **机械检查确定化，语义判断高信噪比**：把 frontmatter、行数、链接、引用深度、路径斜杠、目录结构等客观检查下沉为零依赖确定性脚本 `scripts/check_skill.mjs`，LLM 聚焦触发精准度、简洁性、自由度校准与设计取舍。
3. **纯 Open Spec 可移植**：脱离任何宿主仓库私有约定，安装到任意项目即可一致运行。

---

## 2. 职责边界与非目标

### 2.1 本 Skill 负责（In Scope）

- **Create 模式**：承接已澄清的需求、规格或清晰意图，完成结构规划、确认门禁、落盘与静态自检。
- **Refine 模式**：对既有 skill 进行静态检查与语义诊断，提出带理由的最小必要改动清单，经确认后修改并回归校验。
- **Review 模式**：对既有或外部 skill 执行纯只读审查，输出结构化分级诊断报告与可落地建议。
- **静态检查工具链**：零依赖 Node >= 18 ESM 脚本 `scripts/check_skill.mjs` 及其配套自动化回归测试夹具 `tests/`。

### 2.2 明确非目标（Out of Scope）

- **不做多轮需求澄清访谈**：业务需求与方案决策收敛由 `grill-x` 负责（见 ADR-0001）。
- **不内置重型自动化评测框架**：不包含多 subagent `with_skill` vs `baseline` 盲评、HTML eval-viewer 或 `claude -p` 触发描述自动优化循环；真实运行后的会话复盘由 `session-log` 负责（见 ADR-0001）。
- **不做脚手架初始化脚本**：不维护 `init_skill` 模板脚本，新建目录与文件由模型按规范直接落盘。
- **不读取宿主仓库私有约定**：不解析目标仓库 `AGENTS.md` 为 `tests/`、`drafts/` 等开设白名单，不硬编码仓库落盘路径（见 ADR-0002）。
- **不默认生成单端扩展元数据**：不默认产出 Claude Code frontmatter 扩展字段或 OpenAI Codex `agents/openai.yaml`（见 ADR-0002）。

---

## 3. 目录架构与文件职责

开发期落盘于 `drafts/skill-craft/`，遵循一层深度渐进式披露：

```text
drafts/skill-craft/
├── SKILL.md                      # 轻量入口：纯 Open Spec frontmatter + 路由 + 护栏 + 门禁契约（目标 < 150 行）
├── references/                   # 一层深度，按模式与条件按需加载；> 100 行须顶部附 TOC
│   ├── rubric.md                 # 8 维度审查与设计量表、严重级别定义、收益门槛与克制原则
│   ├── mode-create.md            # Create 模式流程、与 grill-x 衔接护栏、结构方案确认与落盘自检
│   ├── mode-refine.md            # Refine 模式流程、定向诊断、最小改动清单确认与回归对比
│   ├── mode-review.md            # Review 模式纯只读流程、报告模板与同会话衔接修复规则
│   └── portability.md            # 条件参考：Core Open Spec vs Claude Code vs Codex 扩展兼容性速查
├── scripts/
│   └── check_skill.mjs           # 零依赖 Node >= 18 ESM 确定性静态检查脚本
└── tests/                        # check_skill.mjs 回归测试夹具（自检时按纯 Open Spec 如实报 Info）
    ├── run.mjs                   # 零依赖测试运行入口
    └── fixtures/                 # 各类正负测试夹具 skill 目录
```

### 3.1 语言规范

- `SKILL.md` 与 `references/*.md` 全部采用**中文**编写，专有名词与规范术语保留英文原文（如 `frontmatter`、`Open Spec`、`Progressive Disclosure`、`Blocker`/`Major`/`Minor`/`Info`、`DoD`、`TOC`）。
- 所有文档引用与脚本路径统一使用正斜杠 `/`。

---

## 4. Frontmatter、触发策略与模式路由

### 4.1 Frontmatter 规范

`drafts/skill-craft/SKILL.md` 的 YAML frontmatter 仅包含纯 Open Spec 必填字段，不添加 `disable-model-invocation`、`argument-hint` 等单端扩展字段：

```yaml
---
name: skill-craft
description: >-
  基于 Agent Skills Open Spec 执行个人 skill 的新建（create）、改进（refine）与只读审查（review）。
  仅在用户显式调用 /skill-craft 时使用；不负责多轮需求澄清（交由 grill-x），不处理普通代码审查或常规文档编辑。
---
```

说明：仅通过 `description` 文案限定显式调用，确保 `skill-craft` 自身在纯 Open Spec 校验下零扩展字段告警。

### 4.2 路由规则

| 输入形态 | 路由目标 | 加载文件 |
| :--- | :--- | :--- |
| `/skill-craft review <path>` 或“审查/检查/体检 `<path>`” | **Review 模式** | `references/mode-review.md`、`references/rubric.md` |
| `/skill-craft refine <path> [要求]` 或“改进/重构/精简 `<path>`” | **Refine 模式** | `references/mode-refine.md`、`references/rubric.md` |
| `/skill-craft create <目标/规格>` 或“新建/开发 `<skill>`” | **Create 模式** | `references/mode-create.md`、`references/rubric.md` |
| `/skill-craft <path>`（仅给路径、无明确动作词） | 默认进入只读 **Review 模式** | 同 Review 模式 |
| 任一模式中遇到单端 frontmatter 字段或 `agents/openai.yaml` | 条件加载 | `references/portability.md` |

### 4.3 与 `grill-x` 的衔接护栏（Create 模式）

- **清晰输入直接开工**：若用户已提供规格文档、共识摘要、明确需求或当前对话中的既有流程，直接进入结构规划，不重复开展需求访谈。
- **工程参数最小确认**：仅当缺失直接影响落盘的关键 skill 工程项（如目标落盘路径、触发正负边界、脚本 vs 散文分工）时，合并为一次最小定向确认（通常融入结构方案确认中）。
- **重大业务模糊拦截**：若用户的业务目标、边界或核心流程本身高度模糊（例如仅一句“帮我做个写代码的 skill”），暂停落盘并建议先运行 `/grill-x` 收敛需求，由用户决定是否继续。

---

## 5. 三模式工作流与确认门禁（Confirmation Gate）

### 5.1 Review 模式（纯只读）

1. **确定性快检**：静默执行 `node <skill-craft-dir>/scripts/check_skill.mjs <target-dir>`，采集客观指标与静态发现项。
2. **语义审查**：按需读取 `references/mode-review.md` 与 `references/rubric.md`（若检测到单端扩展再读取 `references/portability.md`），对照 8 维度量表完成语义审查。
3. **输出结构化报告（不修改任何文件）**：
   - **概览卡片**：目标路径、`SKILL.md` 行数与粗估 token、引用/脚本文件数、静态检查各级计数、总体结论。
   - **分级问题列表**：严格按 `Blocker` > `Major` > `Minor` > `Info` 排序；每条须注明**位置（文件与行号/章节）**、**依据（对应量表维度）**、**现状问题**、**建议改动**。
   - **做得好的地方（1–3 条）**：明确值得保留的设计，防止后续误删。
   - **克制原则**：若无实质性问题，直接给出“通过，无需改动”，禁止为了凑建议而做无收益措辞改写。
4. **同会话衔接修复**：若用户在审查报告后明确点名采纳部分或全部建议（如“修 Blocker 和 2、3 项”），直接按确认范围实施修改，随后复跑 `check_skill.mjs` 并汇报前后指标对比，无需重新触发 `/skill-craft refine`。

### 5.2 Refine 模式（确认改动清单后再改）

1. **现状诊断**：运行 `check_skill.mjs <target-dir>`，结合用户指出的问题或实测反馈，对照 `references/rubric.md` 识别根因。
2. **提出改动方案（确认门禁）**：列出最小必要改动清单（含修改文件、改动摘要与对应理由），等待用户确认范围。
3. **实施与回归校验**：仅实施已确认的改动；完成后复跑 `check_skill.mjs <target-dir>`，汇报静态指标变化（如行数变化、断链清零）。

### 5.3 Create 模式（确认精简结构方案后再落盘）

1. **输入检查**：应用第 4.3 节衔接护栏；若输入来自上下文或规格文件，先提取目标、触发语境、输入输出与约束。
2. **提出精简结构方案（确认门禁）**：在写任何文件前，输出紧凑方案供用户确认：
   - **目标落盘路径**：若用户未指定路径，显式给出建议路径并请求确认（不硬编码仓库目录）。
   - **目录结构与文件分工**：列出 `SKILL.md` 及是否需要 `references/`、`scripts/`、`assets/`（遵守收益门槛，短小单一职责 skill 优先单文件）。
   - **`name` 与 `description` 草案**：符合 Open Spec，说明 What 与 When 及边界。
   - **核心工作流与自由度选择**：概括 `SKILL.md` 章节骨架与关键护栏。
3. **落盘与自检**：用户确认后写入全部文件；若包含脚本须实跑验证；最后运行 `check_skill.mjs <new-skill-dir>` 自检并汇报结果。

### 5.4 轻量触发样例（按需）

不作为每次 `create` / `review` 的强制输出。仅当用户主动要求，或语义审查判定 `description` 存在明显过泛/过窄争议时，按需生成 3–5 个覆盖正反边界的 `should-trigger` / `should-not-trigger` 样例辅助校准。

---

## 6. 8 维度审查与设计量表（`references/rubric.md`）

| # | 维度 | 核心审查要点 | 执行分工 | 典型严重级别 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **规范与结构合规** | `SKILL.md` 存在、YAML frontmatter 合法、`name` 规范与父目录一致且无保留词、`description` 合法、无占位符残留、无 `README.md`/`CHANGELOG.md` 等反模式冗余文档 | `check_skill.mjs` | `Blocker` / `Major` |
| **2** | **链接与路径完整性** | 所有相对链接目标存在、统一正斜杠 `/`、无孤儿 `references/` 文件、MCP 工具名使用 `ServerName:tool_name` 全限定名 | `check_skill.mjs` + 语义复核 | `Blocker` / `Major` |
| **3** | **渐进式披露与上下文经济性** | `SKILL.md` 行数（`> 300` `Minor`，`>= 500` `Major`）与 token 预算（`< 5,000`）；`references/` 严格一层深度；长参考文件（`> 100` 行）顶部有 TOC；每个引用写明“何时读取”；遵守**收益门槛**（拒绝为拆分而拆分） | `check_skill.mjs` + LLM 语义 | `Major` / `Minor` |
| **4** | **触发精准度** | `description` 第三人称说明 What 与 When、含真实意图词并防 under-trigger / over-trigger；纯显式调用或高副作用 skill 有清晰触发边界；按需提供 3–5 个正负样例 | LLM 语义 | `Major` / `Minor` |
| **5** | **简洁性与表达精准度** | 遵循“模型已经很聪明”原则删去常识科普；多用祈使句并适度 Explain the why，避免堆砌全大写 `MUST`/`ALWAYS` 造成过拟合；术语一致；单一默认路径 + 必要例外 | LLM 语义 | `Major` / `Minor` |
| **6** | **自由度校准与确定性分工** | 约束强度与任务脆弱度匹配（高/中/低自由度）；重复机械或脆弱逻辑下沉至 `scripts/`；脚本满足 Solve, don't punt（优雅报错、`--help`）；明确区分“执行脚本”与“阅读脚本”；复杂流程具备清单或计划-校验-执行环 | LLM 语义 + 脚本快检 | `Major` / `Minor` |
| **7** | **反模式与跨平台卫生** | 无硬编码时效性分支（具体日期前后）；无把一次性任务上下文硬编码进通用 skill；单端扩展（Claude Code frontmatter / Codex `agents/openai.yaml`）作 `Info` 兼容性提示而非一概判错 | `check_skill.mjs` + LLM 语义 | `Minor` / `Info` |
| **8** | **完成定义与可核验性（轻量）** | 输出格式或完成定义（DoD）清晰可核验，无含糊收尾；不强求引入自动化 eval 框架 | LLM 语义 | `Minor`（按需） |

### 6.1 严重级别定义

- **`Blocker`**：破坏 Open Spec 最小可用性或导致执行失败（如缺少 `SKILL.md`、非法 YAML、`name` 不合规或与目录不匹配、空 `description`、相对路径断链）。
- **`Major`**：显著损害触发、上下文效率或结构合规（如 `SKILL.md >= 500` 行、二层嵌套引用、孤儿 `references/` 文件、明确反模式冗余文档、Windows 反斜杠路径、未知非法 frontmatter 键）。
- **`Minor`**：有明确收益的轻量优化（如 `SKILL.md` 在 301–499 行、超 100 行参考文件缺 TOC、局部冗余表述、DoD 不够明确）。
- **`Info`**：客观兼容性或结构提示，不构成规范违规（如已知单端扩展字段、`agents/openai.yaml`、`tests/` 等未知辅助目录、未被 `SKILL.md` 直接提及的 `scripts/` 或 `assets/` 文件）。

---

## 7. `scripts/check_skill.mjs` 静态检查脚本规格

### 7.1 运行时与 CLI 契约

- **运行时**：零外部依赖，Node.js >= 18 ESM（仅使用 `node:fs`、`node:path`、`node:process` 等标准模块），跨平台兼容 Windows / macOS / Linux。
- **调用方式**：
  ```bash
  node scripts/check_skill.mjs <skill-dir> [--json] [--help]
  ```
- **退出码**：
  - `0`：目标 skill 存在且 `Blocker` 计数为 `0`（即使存在 `Major`、`Minor` 或 `Info`）。
  - `1`：存在至少 1 条 `Blocker`，或 CLI 参数/路径非法（如目录不存在）。
- **Solve, don't punt**：对缺参数、未知选项、路径不存在、非目录目标、无法读取文件等异常输出清晰人类可读错误信息（`--json` 模式下输出结构化错误 JSON），不抛原始未捕获堆栈。

### 7.2 轻量 Frontmatter 解析要求

不依赖第三方 YAML 库，内置面向 Skill frontmatter 的确定性解析器，至少支持：
- 顶层 `key: value` 标量（含单/双引号字符串）；
- 多行块字符串（`|`、`|-`、`>`、`>-`）；
- 一层嵌套映射（用于合法解析 `metadata:` 下的键值对）；
- 兼容 LF 与 CRLF 换行符（Windows 友好）；
- 对未闭合 `---` 或明显语法错误返回明确行号诊断。

### 7.3 确定性检查规则清单

| 规则 ID | 严重级别 | 检查内容 |
| :--- | :--- | :--- |
| `skill-md-missing` | `Blocker` | 目标根目录必须存在 `SKILL.md` |
| `frontmatter-invalid` | `Blocker` | 必须以合法 YAML frontmatter 开头且为键值映射 |
| `name-invalid` | `Blocker` | `name` 必填、非空、1–64 字符、仅小写字母/数字/连字符、无首尾 `-` 或连续 `--` |
| `name-dir-mismatch` | `Blocker` | `name` 必须与目标 skill 目录名完全一致（NFKC 规范化后） |
| `name-reserved-word` | `Major` | `name` 禁止包含保留词 `anthropic` 或 `claude` |
| `description-missing` | `Blocker` | `description` 必填且非空字符串 |
| `description-too-long` | `Blocker` | `description` 长度不得超过 `1,024` 字符 |
| `description-angle-brackets` | `Major` | `description` 禁止包含 `<` 或 `>` |
| `compatibility-invalid` | `Major` | 若存在 `compatibility`，须为字符串且 `<= 500` 字符 |
| `frontmatter-host-extension` | `Info` | 非 Open Spec 标准键但属于已知单端扩展（`disable-model-invocation`、`user-invocable`、`context`、`argument-hint`、`model`、`agent` 等） |
| `frontmatter-unknown-key` | `Major` | 既非 Open Spec 标准键（`name`、`description`、`license`、`compatibility`、`metadata`、`allowed-tools`），也非已知单端扩展的键 |
| `placeholder-remnant` | `Major` | 检测到明显未替换脚手架占位符（如 `[TODO:`、`__PLACEHOLDER__`、`TODO: Replace`） |
| `body-lines-major` / `body-lines-minor` | `Major` / `Minor` | `SKILL.md` 正文 `>= 500` 行报 `Major`；`301–499` 行报 `Minor` |
| `body-tokens-major` | `Major` | 正文粗估 token 数 `>= 5,000` 报 `Major`（同时在概览输出估算值） |
| `broken-relative-link` | `Blocker` | `SKILL.md` 及 `references/**/*.md` 中的相对 Markdown 链接与反引号相对路径（跳过围栏代码块与 `http(s)://`/`mailto:`/`#anchor`）目标文件不存在 |
| `windows-backslash-path` | `Major` | 相对路径引用（跳过围栏代码块）中出现 Windows 反斜杠 `\` |
| `nested-reference` | `Major` | `references/` 下的 Markdown 文件包含指向其他 `references/` 文件的相对链接（违反一层引用深度） |
| `orphan-reference` | `Major` | `references/` 下存在未被 `SKILL.md` 直接引用的文件 |
| `unreferenced-resource` | `Info` | `scripts/` 或 `assets/` 下存在未被 `SKILL.md` 直接提及的文件（避免误伤脚本内部辅助模块） |
| `long-reference-no-toc` | `Minor` | `references/` 下 `> 100` 行的 Markdown 文件前部（如前 40 行）未包含目录/章节导航 |
| `disallowed-aux-file` | `Major` | 根目录存在明确反模式冗余文档（大小写不敏感匹配 `README.md`、`CHANGELOG.md`、`INSTALLATION_GUIDE.md`、`QUICK_REFERENCE.md`、`CONTRIBUTING.md` 等） |
| `non-standard-entry` | `Info` | 存在除 `SKILL.md`、`scripts/`、`references/`、`assets/` 与上述黑名单文档之外的目录或文件（如 `tests/`、`agents/`、`evals/`） |

### 7.4 `--json` 输出结构

```json
{
  "skillDir": "<resolved-path>",
  "name": "<parsed-name-or-null>",
  "metrics": {
    "skillMdTotalLines": 120,
    "skillMdBodyLines": 112,
    "estimatedBodyTokens": 1450,
    "referenceFiles": 5,
    "scriptFiles": 1,
    "assetFiles": 0
  },
  "counts": {
    "Blocker": 0,
    "Major": 0,
    "Minor": 0,
    "Info": 1
  },
  "findings": [
    {
      "rule": "non-standard-entry",
      "severity": "Info",
      "file": "tests",
      "line": null,
      "message": "非 Open Spec 标准目录: tests/"
    }
  ],
  "passed": true
}
```

---

## 8. 测试与验收标准

### 8.1 自动化回归夹具（`drafts/skill-craft/tests/`）

`node drafts/skill-craft/tests/run.mjs` 须零依赖运行并覆盖以下场景：
1. **合法极简 skill**：全零告警，退出码 `0`。
2. **多行 YAML frontmatter**（`>-`、`|`、`metadata` 嵌套映射）与 CRLF 换行：正确解析。
3. **Frontmatter 违规**：缺少 `SKILL.md`、非法 YAML、`name` 不合规或与目录名不一致、保留词 `claude`、`description` 过长或含 `< >`、未知键 vs 已知 Claude Code 扩展键（`Info`）。
4. **链接、路径与代码块隔离**：断链报 `Blocker`、反斜杠报 `Major`、围栏代码块内的伪链接/反斜杠不误报。
5. **渐进式披露检查**：`SKILL.md` 超过 300 / 500 行、二层嵌套引用 `references/a.md -> references/b.md` 报 `Major`、孤儿 `references/` 报 `Major`、未直接提及的 `scripts/helper.mjs` 仅报 `Info`、超 100 行无 TOC 参考文件报 `Minor`。
6. **非标准项分层**：`README.md` / `CHANGELOG.md` 报 `Major`；`tests/` 与 `agents/openai.yaml` 仅报 `Info`。
7. **CLI 与错误处理**：`--json` 结构合法、`--help` 输出用法、不存在路径返回退出码 `1` 且无未捕获堆栈。

### 8.2 实现验收清单

- [ ] `drafts/skill-craft/SKILL.md` 正文 `< 150` 行，frontmatter 严格仅含 `name` 与 `description`。
- [ ] `references/` 下全部 5 个参考文件均为一层深度直接引用，超过 100 行的文件顶部具备 TOC。
- [ ] `node drafts/skill-craft/tests/run.mjs` 全部用例通过。
- [ ] `node drafts/skill-craft/scripts/check_skill.mjs drafts/skill-craft` 自检通过：`Blocker = 0`、`Major = 0`、`Minor = 0`，仅按预期输出 `tests/` 的 `Info` 提示。
- [ ] 使用 `check_skill.mjs` 对仓库现有 4 个 skill（`skills/grill-x`、`skills/flashcard-extract`、`skills/research`、`skills/session-log`）跑通实测，无解析报错，且 `skills/session-log/tests/` 正确归类为 `Info`。
