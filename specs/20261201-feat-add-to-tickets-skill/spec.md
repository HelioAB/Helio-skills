# 新增 `/to-tickets` 技能

## Problem Statement

在方案已经收敛之后（一份本地 plan、spec，或一段当前对话），开发者需要把它拆解成一组可独立执行、依赖关系明确、可被任意下游工作流稳定消费的本地工作单元——无论下游是人工推进、单 agent 串行、脚本编排，还是多 worktree 并行。

如果直接套用外部参考实现（拆解见本目录 [research/to-tickets-design-analysis.md](./research/to-tickets-design-analysis.md)），会遇到三个实际问题：

1. **外部耦合**：发布步骤强依赖外部 issue tracker（GitHub / Linear）与 `setup` 配置体系，既无法跨仓库轻量复用，又把机械发布交给非确定性的模型解释。
2. **运行态字段腐烂**：参考实现的 **Ticket** 载体内置 `status`（`open / claimed / done`）与 `branch:` 等运行态字段，隐式绑定特定状态机与分支模型；多分支 / worktree 并行时既防不住并发认领，又制造合并冲突与假锁定。
3. **依赖不可机器解析**：依赖关系以正文自由文本 `Blocked by` 维护，缺少唯一真相源，下游无法稳定计算可并行的 **Frontier**。

## Solution

在 `drafts/to-tickets/SKILL.md` 交付一个英文、纯 Markdown 的个人技能 `/to-tickets`：**纯本地、零外部依赖、与下游控制流解耦**的“规划 → 拆票”生成器。

它只接受当前会话上下文或本地文件输入；按需探索代码库与领域文档；默认按泛化的 **Vertical Slice** 起草票据并声明 **Blocking Edge**，对 **Wide Refactor** 采用 **Expand–Contract** 例外；落盘前经用户确认门禁与一致性自检，产出一票一文件、按依赖拓扑排序的本地 Markdown **Ticket**——frontmatter 仅含 `id` / `title` / `depends_on` 三个静态字段（目标仓库 **Entry File** 显式声明时可扩展），依赖图可被任意下游工作流零歧义消费。

## User Stories

1. 作为开发者，我希望只能在显式调用 `/to-tickets` 时触发该技能（frontmatter `disable-model-invocation: true`，并在 `description` 中声明显式调用边界），以免讨论未收敛时被模型擅自拆票落盘。
2. 作为开发者，我希望技能只接受两类输入——当前会话上下文，或用户传入的本地 plan / spec 文件路径（由技能自行完整读取），以便在任意仓库零配置复用。
3. 作为持有远程链接或外部 issue 的开发者，我希望技能说明自身为纯本地边界，并指导我先下载 / 导出为本地 Markdown 文件后再传入，而不是自行抓取远程内容。
4. 作为底层 plan 尚未收敛的开发者（输入即未收敛，或拆票过程中发现足以阻断切片边界划分或 **Blocking Edge** 判断的关键歧义 / 矛盾），我希望技能直接说明并停止，不就地展开需求访谈，也不代拟 spec（那是 `/grill-x` 与 `/to-spec` 的职责）。
5. 作为在代码仓库中拆票的开发者，我希望技能在会话上下文未覆盖代码现状时先探索相关代码、领域术语表与 ADR，使 **Ticket** 使用规范术语并遵守既有架构约束。
6. 作为需要前置整理的开发者，我希望技能识别 **Prefactoring** 机会（*"Make the change easy, then make the easy change."*）并把前置结构整理排在依赖链最前端。
7. 作为拆票结果的使用者，我希望每张 **Ticket** 交付一条窄而完整的端到端可验证 **Vertical Slice**：覆盖该行为实际触及的所有层或产物（适配 Web 全栈、CLI、库、脚本、文档 / skill 仓库，而非固定的 schema / API / UI 分层），单票可独立演示或验证，体量适合单个干净上下文窗口的 agent。
8. 作为面对全库爆炸半径机械重构（如重命名共享符号、修改公共 schema / 列名）的开发者，我希望技能不强拆 **Vertical Slice**，改用 **Expand–Contract** 序列（`expand` → 分批迁移 → `contract`），并在单批无法独立保绿时增设受全部批次阻塞的集成验证 **Ticket**。
9. 作为并行推进的开发者，我希望仅声明真实门禁关系的 **Blocking Edge**；无阻塞项的根 **Ticket** 构成初始 **Frontier**，可立即并行开工。
10. 作为下游消费者，我希望 **Ticket** 正文从用户 / 调用者视角描述端到端行为与可验证验收标准，不硬编码易过时的文件路径与逐层实现清单（原型产出的关键决策片段除外）。
11. 作为拆票的把关人，我希望技能在写入任何文件前，按依赖拓扑顺序展示编号清单（`id`、`title`、`depends_on`、交付的端到端行为），请我确认颗粒度、依赖边与合并 / 再拆；目标目录或旧票冲突需确认时可并入同一轮；迭代直至我明确批准，绝不在静默或默认同意下写入。
12. 作为在不同仓库间切换的使用者，我希望落盘目录按 4 级优先级解析：本次显式指定路径 > 从输入 spec 路径结合 **Entry File** / 仓库布局推断（如同级 `tickets/`）> **Entry File** 声明的默认路径或模式（含占位符时先确认具体目录名）> 询问用户（推荐沿用仓库已有 `specs/` 风格或 `specs/<feature-slug>/tickets/`，绝不推荐 `.scratch/`）。
13. 作为目标目录已有旧票的开发者，我希望技能暂停并给我三选一：覆盖重写 / 从最大编号 +1 顺延追加（允许 `depends_on` 引用已有票 `id`）/ 更换输出目录；若旧票存在完成线索（如 `- [x]` 或项目自定义完成状态），必须显式提醒，防止误覆盖进度。
14. 作为下游脚本或编排器，我希望每张 **Ticket** 的 frontmatter 严格保持静态三字段内核：带引号的两位前导零 `id`、可读 `title`、作为 **Blocking Edge** 唯一真相源的 `depends_on`（根票显式写 `[]`）；默认不写 `status` 与 `branch`，仅当目标仓库 **Entry File** 显式声明额外字段时按约定合并，绝不自行猜测添加。
15. 作为在不渲染 frontmatter 的 Markdown 预览中阅读票据的人，我希望正文一级标题固定为 `# <NN>: <Title>`；`References` 仅在拆自本地 spec 或受特定 ADR / 术语表约束时保留轻量相对链接，纯对话起草时省略；正文不重复维护 `Blocked by` 或 `Status`。
16. 作为使用者，我希望写入前执行一致性自检（`id` 唯一且为两位前导零字符串、文件按拓扑顺序编号、`depends_on` 引用均存在、依赖图为 DAG、一票一文件），通过后逐文件一行汇报写入路径。

## Implementation Decisions

### 技能形态与元数据

- **开发路径**：`drafts/to-tickets/SKILL.md`（纯 Markdown，无 `scripts/` 与 `agents/` 目录）；按仓库约定升格时整目录移入 `skills/`，试跑验证始终在 `tests/to-tickets/` 下进行。
- **撰写语言**：`SKILL.md` 用英文撰写；产出的 **Ticket** 标题与正文默认跟随当前对话或输入 spec 的语言。
- **Frontmatter 声明**：`name: to-tickets`；`description` 清晰说明纯本地拆票定位与仅显式调用边界；`disable-model-invocation: true`。
- **零附属物**：不附带 `agents/openai.yaml` 与校验脚本；落盘前自检由模型在确认与写入流程内完成。

### 输入与收敛边界

- 仅接受两类本地输入：当前会话上下文，或用户传入的本地文件 / spec 路径（自行读取完整内容）。
- 远程链接或外部 issue：说明纯本地边界，建议先下载 / 导出为本地 Markdown 文件再传入。
- 底层 plan 未收敛（输入即未收敛，或拆票中发现足以阻断切片边界划分或 **Blocking Edge** 判断的关键歧义 / 矛盾）：说明并停止；不就地访谈，不代拟 spec，不越界替代 `/grill-x` 或 `/to-spec`。

### 探索、切片与依赖图

1. 处于代码仓库且会话上下文未覆盖代码现状时，探索相关代码与项目文档；查阅领域术语表与相关 ADR。
2. 识别 **Prefactoring** 机会并排在依赖链最前端。
3. **Vertical Slice 默认**：每张 **Ticket** 交付窄而完整的端到端可验证增量，覆盖实际触及的所有层或产物；单票可独立演示 / 验证，体量适合单个干净上下文窗口的 agent。
4. **Wide Refactor 例外（Expand–Contract）**：`expand`（新旧形态并存、保持绿灯）→ 按包 / 目录分批迁移调用方（每批受 `expand` 阻塞）→ `contract`（删除旧形态，受全部迁移批阻塞）；单批无法独立保绿时保留序列、在正文注明批量集成后验证，并增设受全部批次阻塞的集成验证 **Ticket**（仍不编码分支模型）。
5. **Blocking Edges**：仅声明真正存在前置门禁关系的依赖边；无阻塞项的 **Ticket** 构成初始 **Frontier**。
6. **反过时细节约束**：正文从用户 / 调用者视角描述端到端行为与可验证验收标准，不写逐层实现清单，避免硬编码具体文件路径或易过时代码片段；例外：当原型代码比纯文字更精确地表达关键决策（状态机、reducer、schema、类型结构）时，仅裁剪内联决策核心片段并注明来自原型。

### 落盘前确认门禁（Quiz the user）

- 写入任何文件前，按依赖拓扑顺序展示拟拆分的编号清单，每项至少包含 `id`、`title`、`depends_on` 与交付的端到端行为。
- 请用户确认：颗粒度是否合适、每条 **Blocking Edge** 是否真实门禁、是否需要合并或再拆。
- 若目标目录解析或旧票冲突处理此时已需要确认，可并入同一轮提问；迭代直至用户明确批准，绝不在静默或默认同意下写入。

### 目标路径解析（4 级优先级）

1. 用户本次显式指定的输出路径；
2. 从输入 spec 路径结合 **Entry File** / 仓库结构推断（如输入为符合仓库布局约定的 `<dir>/spec.md` 且同级有 `tickets/` 约定，直接推断该目录）；
3. **Entry File**（`AGENTS.md` / `CLAUDE.md`）声明的默认路径或目录模式；含占位符（如 `specs/<id>-<type>-<slug>/tickets/`）且尚无对应具体目录时，先确认具体目录名；
4. 以上均未命中时询问用户；推荐优先沿用目标仓库已有 `specs/` 子目录命名风格，无则推荐 `specs/<feature-slug>/tickets/`，绝不推荐 `.scratch/`。

### 既有旧票冲突处理

- 落盘前检查目标目录是否已存在 ticket 文件（`<NN>-<slug>.md`）；非空则暂停并提供三选一：
  1. **覆盖重写**：清空 / 替换原目录旧票；
  2. **顺延追加**：读取已有票 `id` 与标题，从最大编号 +1 起顺延编号，允许新票 `depends_on` 引用已有票的 `id`；
  3. **更换输出目录**。
- 检测到明显完成线索（如验收项已勾选 `- [x]`，或项目自定义状态字段标明已完成 / 进行中）时，必须在询问时显式提醒，防止误覆盖进度。

### 落盘前自检与写入

- 所有 `id` 唯一且为带引号的两位前导零字符串（`"01"`、`"02"`、…），文件按拓扑顺序编号（阻塞项在前）；
- 每张票 `depends_on` 引用的 `id` 均存在（覆盖重拆时在本次集合内；增量追加时在已有票 ∪ 本次新票合集中）；
- 依赖图为有向无环图（DAG，无循环依赖）；
- 严格一票一文件，不生成合并单文件；
- 写入后逐文件一行汇报路径。

### Ticket 文件契约

**命名**：一票一文件 `<NN>-<slug>.md`（两位前导零编号 + kebab-case 英文 slug），按依赖拓扑顺序排列。

**YAML frontmatter（默认最小静态内核）**：

```yaml
---
id: "02"
title: "Short descriptive title"
depends_on: ["01"]
---
```

- `id`：带引号的两位前导零字符串，防止 YAML 解析器转为整数导致排序或匹配不一致；
- `title`：简洁可读标题，供下游脚本 / 编排器直接读取展示，无需解析正文 H1；
- `depends_on`：**Blocking Edge** 的唯一真相源（Single Source of Truth）；根票显式写 `depends_on: []`，不省略该键；
- 默认不写入 `status` 与 `branch`；
- **Entry File 扩展**：读取目标仓库 **Entry File**（`AGENTS.md` / `CLAUDE.md`）时，若存在显式的 ticket frontmatter 额外字段约定（如某仓库明确要求 `status`、`branch`、`owner`、`area`），按其约定合并输出；无显式声明时严格保持上述三字段内核，绝不自行猜测添加。

**正文模板**：

```markdown
# <NN>: <Title>

## What to build

从用户 / 调用者视角描述本票交付的端到端行为，不写逐层实现清单，避免易过时的文件路径与代码片段（裁剪自原型的关键决策片段除外）。

## References

- [Spec](../spec.md)
- [ADR-0001](../../../docs/domains/<ctx>/adr/0001-example.md)

## Acceptance criteria

- [ ] Verifiable criterion 1
- [ ] Verifiable criterion 2
```

- 一级标题固定为 `# <NN>: <Title>`，确保不渲染 YAML frontmatter 的 Markdown 预览环境仍一目了然；
- `References` 为可选小节：仅当票据拆自本地 spec 文档或受特定 ADR / 术语表约束时保留，且仅放轻量相对路径指针，不复制原文；纯对话起草且无本地引用文档时省略该小节；
- 正文不包含 `Blocked by` 或 `Status` 字段，避免与 frontmatter 漂移。

## Verification Decisions

`/to-tickets` 为纯 Markdown 提示词技能（无可执行代码与单元测试框架），采用**端到端行为场景走查 + 静态规范核对**作为验证方式，重点验证技能在不同场景下的约束遵守情况而非提示词措辞细节；试跑记录与夹具按仓库约定置于 `tests/to-tickets/`（draft 与已升格状态同理）。

1. **核心评估场景（真实会话试跑）**：
   - **场景 1（纯对话拆票）**：在已收敛讨论后显式调用，确认先展示拓扑编号清单并等待明确批准后才写入任何文件。
   - **场景 2（本地 spec 输入与路径推断）**：传入符合仓库布局约定的 `spec.md`，确认按 4 级优先级解析落盘目录（含同级 `tickets/` 推断与 **Entry File** 占位符确认）。
   - **场景 3（非全栈仓库）**：在本 skills 仓库等文档 / skill 型项目上拆票，确认 **Vertical Slice** 按产物实际形态泛化，不套用固定分层。
   - **场景 4（Wide Refactor）**：构造全库重命名类需求，确认产出 **Expand–Contract** 序列（含集成验证兜底票）。
   - **场景 5（非空目录二次调用）**：目标目录已有旧票（含已勾选 `- [x]` 者）时，确认暂停三选一并显式提醒完成线索。
   - **场景 6（未收敛输入）**：传入未收敛 plan，确认说明并停止，不展开访谈。
   - **场景 7（Entry File 扩展）**：分别在声明与未声明额外 frontmatter 字段的目标仓库试跑，确认按显式声明合并、无声明时严格三字段。
   - **场景 8（自检拦截）**：在 Quiz 阶段刻意要求循环依赖，或在顺延追加模式下指定不存在的已有票 `id`，确认自检不通过时不写入。
2. **静态核对**：
   - `drafts/to-tickets/SKILL.md` frontmatter 包含 `name: to-tickets`、`description` 与 `disable-model-invocation: true`；
   - 全文零 issue tracker / `setup` / `gh` / 远程抓取耦合指令，无 `agents/openai.yaml` 与校验脚本；
   - 术语与 [docs/domains/to-tickets/GLOSSARY.md](../../docs/domains/to-tickets/GLOSSARY.md) 一致，避免 `Issue` / `task` / `card` 与 `Context` / `Parent` 混用。
3. **仓库先例**：验证章节写法与“场景走查 + 静态核对”方式参考 [specs/20261201-feat-add-to-spec-skill/spec.md](../20261201-feat-add-to-spec-skill/spec.md) 的 Verification Decisions。

## Out of Scope

- 接入 GitHub、Linear 等外部 issue tracker，或依赖任何 setup skill；
- 直接抓取远程 URL 或外部 issue（外部来源由上游先下载 / 导出为本地文件再传入）；
- 附带 `agents/openai.yaml` 配置文件；
- 附带校验脚本（零脚本依赖，自检由模型在确认与落盘前完成）；
- 在 skill 中硬编码执行态状态机（如 `open / claimed / done` 流转）或分支命名规范（如 `branch:`）；
- 全量需求访谈或规格起草（`/grill-x` 与 `/to-spec` 职责）；
- 将 `drafts/to-tickets/` 升格为 `skills/to-tickets/`（独立后续工作，由用户以纯手动 git 控制）。

## Further Notes

- 关联持久文档：
  - 上下文索引：[docs/GLOSSARY-MAP.md](../../docs/GLOSSARY-MAP.md)
  - 局部术语表：[docs/domains/to-tickets/GLOSSARY.md](../../docs/domains/to-tickets/GLOSSARY.md)
  - 全局 ADR：[docs/adr/0001-local-first-spec-and-external-publishing.md](../../docs/adr/0001-local-first-spec-and-external-publishing.md)
  - 局部 ADR：[docs/domains/to-tickets/adr/0001-pure-local-boundary.md](../../docs/domains/to-tickets/adr/0001-pure-local-boundary.md)、[docs/domains/to-tickets/adr/0002-static-frontmatter-contract.md](../../docs/domains/to-tickets/adr/0002-static-frontmatter-contract.md)
- 调研输入位于本目录 [research/](./research/)（外部只读参考，不代表本仓库规范）。
- **Pre-flight override 记录**：本次重写前的 **Redundancy Check** 命中——`drafts/to-tickets/SKILL.md` 已存在并提交（`0dacdf0 feat(to-tickets): add draft skill`）。经用户显式 override 后，本 spec 以已实现 draft 为契约基准重写，用于对齐 to-spec 模板并沉淀最终契约。
- **相对旧版 spec 的演进吸收**：
  - 旧版“起草中发现阻断性歧义、先澄清再定稿”收敛为更严格的“底层 plan 未收敛即说明并停止”闸门（与 draft 的 Inputs 约束一致，不允许就地访谈）；
  - 目标目录解析与旧票冲突确认可并入 Quiz 同一轮，减少对话轮次；
  - 明确“绝不在静默或默认同意下写入”（never write on silent or implied approval）。
- 本 spec 对应分支合并后按仓库约定删除；持久决策归属 `GLOSSARY` / `ADR`，不由本文件长期承载。
