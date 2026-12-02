# 新增 `/to-spec` 技能

## Problem Statement

在通过 `/grill-x`（或其他深度讨论）收敛方案之后，开发者需要把散落在多轮对话或自足文档里的决策固化成一份清晰、可执行、可直接交给下游拆解（如 `/to-tickets`）或实现的任务规格文档（**Spec**）。

如果直接套用外部参考的 `to-spec` 技能，会带来三个实际问题：
1. 强耦合于 `setup` 配置间接层、`triage` 标签字典与 `gh` 发布动作，既无法跨仓库轻量复用，又把机械发布交给了非确定性的模型解释。
2. 缺乏前置质检，容易对代码库中已实现的能力重复写 **Spec**，或重写历史上曾被 ADR 拒绝过的提案。
3. 假定所有目标项目都是带单元测试框架的代码仓库，遇到纯 Markdown skill、规范文档或配置改造时，测试接缝与文件路径规则难以落地，且容易把本应进入 `GLOSSARY` / `ADR` 的 **Durable Decision** 沉没进合并即删的 `spec.md`。

## Solution

在 `drafts/to-spec/` 中开发一个跨仓库通用的个人技能 `/to-spec`。它是一个本地优先的纯转换器：接收当前会话上下文或一个/多个自足源文档，结合目标仓库代码库与持久文档，依次完成前置质检（**Redundancy Check** 与 **Prior-Rejection Check**）、**Decision Gap** 校验与唯一一次 **Verification Boundary**（及未知目的地时的落盘路径）人工确认，最终将一份纯净的 GitHub Flavored Markdown（**Initial Publish Body**）写入本地 `spec.md`，并在结束后对未沉淀的 **Durable Decision** 给出只读提醒。

`/to-spec` 不做需求访谈、不写 `GLOSSARY` / `ADR`、不内置 YAML frontmatter、也不调用任何 issue tracker；发布到 GitHub Issue 及附加标签完全交由外部独立脚本或技能组合完成。

## User Stories

1. 作为开发者，我希望只能通过显式调用 `/to-spec` 来触发该技能（即使在不支持 `disable-model-invocation` 的 Coding Agent 中也不会被自动触发），以免讨论中途被意外打断并生成半成品。
2. 作为刚完成 `/grill-x` 访谈的开发者，我希望在同会话直接调用 `/to-spec`，把已收敛的讨论直接综合成一份本地 `spec.md`，无需重复回答已经拍板过的问题。
3. 作为跨会话工作的开发者，我希望向 `/to-spec` 传入一个或多个自足文档（如访谈纪要、研究笔记），让技能自动结合目标仓库已有的 `GLOSSARY` 与相关 `ADR` 综合出 `spec.md`。
4. 作为在讨论尚未收敛时误触 `/to-spec`（或传入信息不完整文档）的开发者，我希望技能在发现关键 **Decision Gap** 时直接列出全部缺口并停止，而不是就地开启新一轮访谈，从而保持 `/grill-x` 与 `/to-spec` 的清晰分工。
5. 作为开发者，我希望 `/to-spec` 在综合前先按领域概念执行 **Redundancy Check**，若发现代码库中已有对应实现则暂停并展示代码证据，由我决定中止还是显式覆盖（例如扩展或替换旧实现）。
6. 作为开发者，我希望 `/to-spec` 在综合前先执行 **Prior-Rejection Check**，检索相关 `ADR` 及排除记录（如 `.out-of-scope/`），若该需求曾被拒绝则暂停并引用旧决策，由我决定中止还是显式覆盖（例如前提变化后重新立项）。
7. 作为把 `/to-spec` 链接到无 `GLOSSARY` / `ADR` 的外部仓库使用的开发者，我希望两个前置质检能基于现有代码与文档优雅降级并跳过不存在的检查源，不报错、不强求外部仓库先建文档体系。
8. 作为面向代码库编写 **Spec** 的开发者，我希望落盘前仅有一次人工确认点——由技能提议尽量高层、数量最少（理想为 1 个）且优先复用已有结构的测试接缝，并等待我确认后再写文件。
9. 作为面向纯 Markdown skill、规范文档或配置编写 **Spec** 的开发者，我希望该确认点自然泛化为 **Verification Boundary**（验证方式与验收边界），而不是强行编造不存在的单元测试接缝。
10. 作为在不同仓库间切换的开发者，我希望 `/to-spec` 优先使用我传入的目标路径，其次读取目标仓库 `AGENTS.md` 中的约定；当两者均未提供时，在确认 **Verification Boundary** 的同一轮里给出建议路径供我一并确认，不额外增加对话轮次。
11. 作为重新运行 `/to-spec` 的开发者，如果目标 `spec.md` 文件已存在，我希望技能在确认轮次中提前告知并征求确认，绝不静默覆盖已有内容。
12. 作为编写业务代码功能 **Spec** 的开发者，我希望 `Implementation Decisions` 聚焦模块、接口与契约级决策（允许内联经裁剪并注明来源的原型状态机/schema/类型片段），不写死易随前置重构失效的内部文件路径与大段代码。
13. 作为编写文档改造、配置变更或定向 skill 改造 **Spec** 的开发者，我希望技能允许在 `Implementation Decisions` 中引用本身即属于变更契约的 **Contract Anchor Path**，以便准确界定修改对象。
14. 作为编写内部重构、工具脚本或文档类 **Spec** 的开发者，我希望模板不必硬凑大段套话式 `As a..., I want...`，而是能根据任务类型把 User Stories 替换为可验证行为清单或省略；而在面向用户的功能上则保留详尽编号的 User Stories。
15. 作为希望本地 **Spec** 未来可无缝发布为 GitHub Issue 的开发者，我希望生成的 `spec.md` 默认不含 YAML frontmatter，也不在正文内模拟标签或多人回复线程，保持为纯净的 **Initial Publish Body**（H1 标题 + 章节正文），可直接原样作为 Issue 首次发布正文；仅当目标仓库 `AGENTS.md` 或调用参数明确约定 frontmatter schema 时才按约定输出。
16. 作为遵守“合并即删 `spec.md`、持久决策归属 `GLOSSARY`/`ADR`”纪律的开发者，我希望 `/to-spec` 对持久文档严格只读，但在生成 `spec.md` 后能显式列出输入上下文中尚未沉淀到 `GLOSSARY`/`ADR` 的 **Durable Decision** 与新术语清单，提醒我事后补录。

## Implementation Decisions

### 技能形态与触发契约

- **落盘位置（Contract Anchor Path）**：技能草稿位于 `drafts/to-spec/SKILL.md`，优先保持单文件形态；仅当模板与正反示例篇幅过长导致主指令失焦时，再将模板拆至 `drafts/to-spec/references/`。不包含任何发布脚本。
- **语言策略**：`SKILL.md` 正文使用英文编写（与本仓库既有 `skills/grill-x`、`skills/research`、`skills/session-log` 一致）；运行 `/to-spec` 产出的 `spec.md` 语言默认跟随当前对话或目标仓库文档语言。
- **显式调用约束**：在 frontmatter 中保留 `disable-model-invocation: true`（为支持该字段的 Coding Agent 提供硬拦截），同时在 `description` 中明确声明仅在用户显式调用 `/to-spec` 时触发、禁止模型自动调用（兼容不识别该 frontmatter 字段的 Agent）。

### 输入契约与执行流程

技能按以下确定性顺序执行，不引入多轮访谈循环：

1. **Context & Repo Discovery**：
   - 支持两种等价输入源：当前会话上下文（同会话模式）或用户传入的一个/多个自足源文档（跨会话模式）。
   - 自动读取目标仓库的 `AGENTS.md`、已有 `GLOSSARY-MAP.md` / `GLOSSARY.md`、相关区域 `ADR` 及必要的代码库上下文。
   - 明确禁止内置任何 issue tracker、`setup` 配置或 `triage` 标签语义依赖（遵循 `docs/adr/0001-local-first-spec-and-external-publishing.md`）。
2. **Pre-flight Checks（早于缺口校验与边界确认）**：
   - **Redundancy Check**：按领域概念（有术语表时以术语表词汇为准，而非请求原话）检索代码库，检查目标行为是否已存在实现。
   - **Prior-Rejection Check**：检索相关 `ADR` 及目标仓库可能存在的排除记录（如 `.out-of-scope/`），检查该需求是否曾被拒绝。
   - 外部仓库缺少 `GLOSSARY` / `ADR` / `.out-of-scope/` 时优雅降级，按已有代码和文档检索并跳过缺失来源。
   - 任一质检命中时**暂停流程**，向用户展示具体证据（代码位置或历史 ADR 路径与摘要），由用户决定中止还是显式覆盖后继续。
3. **Decision Gap Check（双模式统一）**：
   - 无论同会话还是跨会话，只要缺少产出完整 **Spec** 必需的关键决策（不包括尚未对齐的 **Verification Boundary**），一律列出具体 **Decision Gap** 清单并**立即停止**，绝不就地追问或变相访谈。
4. **Single Confirmation Gate**：
   - 提出 **Verification Boundary** 方案请用户确认：
     - 可执行代码变更：优先复用已有接缝、选择尽量高层、数量最少（理想为 1 个）的测试接缝。
     - 非代码变更（纯 Markdown skill、规范文档、配置等）：明确验证方式、核心评估场景与验收边界。
   - 目的地路径解析优先级：`调用参数指定路径` > `目标仓库 AGENTS.md 约定路径` > `本轮合并确认`。若前两者均不存在，在同一条确认消息中给出建议路径请用户一并确认。
   - 若解析出的目标 `spec.md` 已存在，在同一轮确认中明确提示是否覆盖，绝不静默覆写。
5. **Synthesize & Write Local `spec.md`**：
   - 用户确认后写入本地 `spec.md`，全文使用项目领域术语表词汇并遵守相关 `ADR`。
   - 输出格式为纯净的 **Initial Publish Body**（标准 GFM，以 `# <Title>` 开头，默认不输出 YAML frontmatter，不模拟标签或多人回复线程）。仅在目标仓库 `AGENTS.md` 或本次调用参数显式规定 frontmatter schema 时，才按该约定生成 frontmatter。
6. **Read-Only Persistent Doc Reminder**：
   - 严格不写入或修改任何 `GLOSSARY` / `ADR` 文件（遵循 `docs/domains/to-spec/adr/0001-readonly-persistent-docs.md`）。
   - 落盘 `spec.md` 后，检查本次综合中是否出现了尚未记录到 `GLOSSARY` / `ADR` 的 **Durable Decision** 或新领域术语；若有，在最终回复末尾显式列出待补录清单提醒用户处理。

### Spec 模板契约

生成的 `spec.md` 采用以下章节骨架：

- `# <Title>`：清晰表达任务目标，可直接作为未来 GitHub Issue 标题。
- `## Problem Statement`：使用者视角的问题陈述。
- `## Solution`：使用者视角的解决方案。
- `## User Stories`（按任务类型自适应）：
  - 面向用户的功能：详尽的编号 `As an <actor>, I want <feature>, so that <benefit>` 列表，覆盖全部正常流与关键边界。
  - 内部重构、工具或文档类任务：可改写为编号的可验证行为/验收条目（如 `## Expected Behaviors`），或在确实无额外信息量时省略。
- `## Implementation Decisions`：模块、接口、架构、schema、API 契约与关键交互决策。默认禁止具体内部文件路径与实现代码片段；仅放行两类例外：
  1. 原型产出的关键决策密集片段（状态机、reducer、schema、类型形状），须注明来自原型并裁剪至只保留决策部分；
  2. **Contract Anchor Path**——路径本身即本次变更契约的文件位置（如定向改造的规范文档、配置文件、特定 skill 文件）。
- `## Testing Decisions`（代码类任务）或 `## Verification Decisions`（非代码类任务）：说明好测试/好验证的标准（验证外部行为而非实现细节）、待测模块或验收边界、以及仓库内已有测试/验证先例。
- `## Out of Scope`：明确排除的边界事项。
- `## Further Notes`：补充上下文、关联 ADR/术语表引用或非阻塞注意事项。

## Verification Decisions

由于 `/to-spec` 是纯 Markdown 提示词技能（无可执行代码与单元测试框架），采用**端到端行为场景走查 + 静态规范核对**作为 **Verification Boundary**，重点验证技能在不同外部场景下的约束遵守情况（而非检查提示词措辞细节）：

1. **核心评估场景（手工或真实会话试跑）**：
   - **场景 1（同会话完整上下文，代码型需求）**：在完成设计讨论后调用 `/to-spec`，确认先过前置质检、只触发一次高层测试接缝确认、产出无 frontmatter 的纯净 GFM `spec.md`，且 `Implementation Decisions` 不含易变内部文件路径。
   - **场景 2（非代码型需求，如本仓库 skill 改造）**：确认确认关卡自然切换为 **Verification Boundary**、章节标题使用 `## Verification Decisions`、允许引用 **Contract Anchor Path**、且 User Stories 不硬凑套话。
   - **场景 3（缺口拦截）**：分别在信息不全的同会话讨论与缺决策的跨会话文档上调用 `/to-spec`，确认两者均列出 **Decision Gap** 后立即停止，不发起访谈。
   - **场景 4（前置质检命中）**：构造一个已实现行为和一个已被 ADR 拒绝的提案，确认技能在缺口/边界确认前即暂停并亮出具体证据，且支持用户选择“中止”或“显式覆盖后继续”。
   - **场景 5（外部仓库便携性与路径回退）**：在无 `AGENTS.md` spec 约定且无 `GLOSSARY`/`ADR` 的外部仓库不传路径调用 `/to-spec`，确认前置质检优雅降级不报错、建议路径合并进唯一确认轮次、默认无 frontmatter；若目标文件已存在则提示覆写确认。
   - **场景 6（持久文档只读边界）**：在存在未落盘 **Durable Decision** 的上下文中运行 `/to-spec`，确认技能未修改任何 `GLOSSARY`/`ADR` 文件，且在输出末尾准确列出了待沉淀清单。
2. **静态自检**：
   - 核对 `drafts/to-spec/SKILL.md` 的 frontmatter 与 `description` 均明确限制为显式调用；全文件零 `gh` / issue tracker / `setup` / `triage` 耦合指令。
3. **仓库先例**：
   - 参考 `skills/grill-x/SKILL.md` 与 `skills/flashcard-extract/SKILL.md` 的技能编写风格与清晰边界声明方式；必要时可配合 `skills/session-log` 复盘试跑会话日志检查是否出现越界访谈或意外写入。

## Out of Scope

- 任何 issue tracker 交互（`gh issue create`、Linear API、GitHub 标签同步、双写模式）与独立发布脚本/技能的实现。
- `setup-matt-pocock-skills` 配置体系与 `triage` 入站状态机/标签词汇表。
- 在 `/to-spec` 中直接创建或修改 `GLOSSARY.md`、`GLOSSARY-MAP.md` 或 `ADR`。
- 需求访谈或替用户补齐缺失决策（属于 `/grill-x` 职责）。
- 将 `spec.md` 拆解为 vertical-slice tickets（属于未来 `/to-tickets` 职责）。
- 在本仓库 `AGENTS.md` 中新增或强制推行 YAML frontmatter 规范。
- 本次规格不包含立即创建 `drafts/to-spec/SKILL.md` 代码文件（留待后续实现步骤）。

## Further Notes

- 关联持久文档：
  - 上下文索引：`docs/GLOSSARY-MAP.md`
  - 局部术语表：`docs/domains/to-spec/GLOSSARY.md`
  - 全局 ADR：`docs/adr/0001-local-first-spec-and-external-publishing.md`
  - 局部 ADR：`docs/domains/to-spec/adr/0001-readonly-persistent-docs.md`
- 调研输入位于本目录 `research/`（只读外部参考，不代表本仓库规范）。
