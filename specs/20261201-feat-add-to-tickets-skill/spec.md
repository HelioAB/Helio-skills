# Add `/to-tickets` Skill

## 1. 背景与目标

基于对参考实现 `research/to-tickets/` 的拆解（见 [to-tickets-design-analysis.md](./research/to-tickets-design-analysis.md)），本需求旨在设计并实现个人自研的 `/to-tickets` skill：将一份本地 plan、spec 或当前对话拆解为一组按依赖拓扑排序的本地 Markdown **Tickets**。

与参考实现不同，自研 `/to-tickets` 严格收敛为**纯本地、零外部依赖、与下游控制流解耦**的“规划 → 拆票”生成器，使产物可被人工、单 agent 串行、脚本编排或多 worktree 并行等任意下游工作流稳定消费。

本规格严格沿用以下已落盘的持久化领域文档与架构决策：

- 领域术语表：[docs/domains/to-tickets/GLOSSARY.md](../../docs/domains/to-tickets/GLOSSARY.md)
- ADR-0001（纯本地边界与外部 Tracker 解耦）：[docs/domains/to-tickets/adr/0001-pure-local-boundary.md](../../docs/domains/to-tickets/adr/0001-pure-local-boundary.md)
- ADR-0002（静态 Frontmatter 内核与运行态解耦）：[docs/domains/to-tickets/adr/0002-static-frontmatter-contract.md](../../docs/domains/to-tickets/adr/0002-static-frontmatter-contract.md)

## 2. 范围与非目标

### In-scope

- 在 `drafts/to-tickets/SKILL.md` 编写英文、纯 Markdown 的 `/to-tickets` skill 规范。
- 明确覆盖：显式触发约束、纯本地输入边界、代码库与领域文档探索、泛化垂直切片与 `Expand–Contract` 规则、阻断性歧义处理边界、落盘前确认门禁、4 级路径解析、既有旧票冲突处理、以及静态 YAML frontmatter 与正文模板契约。

### Out-of-scope

- 不接入 GitHub、Linear 等外部 issue tracker，不依赖任何 setup skill。
- 不直接抓取远程 URL 或外部 issue（若需外部来源，由上游先下载/导出为本地文件，再交由 `/to-tickets` 读取）。
- 不附带 `agents/openai.yaml` 配置文件。
- 不附带校验脚本（零脚本依赖，由模型在确认与落盘前完成自检）。
- 不在 skill 中硬编码执行态状态机（如 `open / claimed / done` 流转）或分支命名规范（如 `branch:`）。
- 不承担全量需求访谈或规格起草职责（不替代 `/grill-x` 或 `/to-spec`）。

## 3. Skill 形态与元数据

- **开发路径**：`drafts/to-tickets/SKILL.md`（纯 Markdown，无 `scripts/` 或 `agents/` 目录）。
- **撰写语言**：`SKILL.md` 使用英文撰写；产出的 **Ticket** 标题与正文默认跟随当前对话或输入 spec 的语言。
- **Frontmatter 声明**：
  - `name: to-tickets`
  - `description`：清晰说明纯本地拆票定位与显式调用边界
  - `disable-model-invocation: true`：强制仅在用户显式调用时触发，防止模型在讨论未收敛时擅自拆票落盘

## 4. 核心执行流程

### 4.1 收集本地上下文

- 仅接受两类本地输入：当前会话上下文，或用户传入的本地文件/spec 路径（自行读取完整内容）。
- 若用户提出需要基于远程链接或外部 issue 拆票，说明本 skill 为纯本地边界，建议先将其下载或导出为本地 Markdown 文件后再传入。

### 4.2 探索代码库与领域文档（按需）

- 当处于代码仓库中且当前上下文尚未覆盖代码现状时，主动探索相关代码与项目文档。
- 查阅项目领域术语表（glossary）与相关 ADR，确保生成的 **Ticket** 使用规范术语并遵守既有架构约束。
- 识别 **Prefactoring** 机会（*"Make the change easy, then make the easy change."*），将前置结构整理安排在依赖链前端。

### 4.3 起草切片与依赖图

1. **泛化 Vertical Slice 原则**：
   - 每个 **Ticket** 交付一条窄而完整的端到端可验证增量，覆盖该行为实际触及的所有层或产物（适配 Web 全栈、CLI、库、脚本、文档/skill 仓库，不局限于 schema/API/UI 四层）。
   - 单张 **Ticket** 完成后可独立演示或验证，且体量适合单个干净上下文窗口的 agent 独立完成。
   - **Prefactoring** 优先排在依赖链最前面。
2. **Wide Refactor 例外（Expand–Contract）**：
   - 遇到爆炸半径覆盖全库的机械重构（如重命名共享符号、修改公共 schema/列名），不强拆 **Vertical Slice**，改用 **Expand–Contract** 序列：`expand`（新旧形态并存、保持绿灯）→ 按包/目录分批迁移调用方（每批受 `expand` 阻塞）→ `contract`（删除旧形态，受全部迁移批阻塞）。
   - 若单批迁移仍无法独立保绿，则允许共享集成分支并在最后设置一个受全部批次阻塞的集成验证 **Ticket**。
3. **声明 Blocking Edges**：
   - 仅声明真正存在前置门禁关系的依赖边；无阻塞项的 **Ticket** 处于初始 **Frontier**，可立即并行开工。
4. **反过时细节约束**：
   - 正文从用户/调用者视角描述端到端行为与可验证验收标准，不写逐层实现清单，避免硬编码具体文件路径或易过时的代码片段。
   - 例外：当已有原型代码比纯文字更精确地表达关键决策（状态机、reducer、schema、类型结构）时，仅裁剪内联决策核心片段，并注明来自原型。
5. **上游歧义处理边界**：
   - 若发现足以阻断切片边界划分或 **Blocking Edge** 判断的关键歧义/矛盾，在提交确认清单前仅抛出这些阻断性问题澄清后再定稿。
   - 不对非阻断细节展开全量需求访谈，不越界替代 `/grill-x` 或 `/to-spec`。

### 4.4 落盘前确认门禁（Quiz the user）

- 写入任何文件前，先按依赖拓扑顺序展示拟拆分的编号清单，每项至少包含：`id`、`title`、`depends_on` 与交付的端到端行为。
- 请用户确认颗粒度是否合适、依赖边是否准确、是否需要合并或再拆，迭代直至用户明确批准。

### 4.5 目标路径解析（4 级优先级）

优先尊重目标仓库既有结构，严格按以下顺序解析落盘目录：

1. **用户本次显式指定的输出路径**；
2. **从输入 spec 路径结合 Entry File / 仓库结构推断**：例如本次输入为某目录下的 `spec.md`，且符合仓库布局约定（如同级 `tickets/`），直接推断该目录；
3. **Entry File（`AGENTS.md` / `CLAUDE.md`）声明的默认路径或目录模式**：若声明含占位符（如 `specs/<id>-<type>-<slug>/tickets/`）且尚无对应具体目录，先与用户确认具体目录名；
4. **询问用户**：以上均未命中时，向用户询问目标目录；推荐项优先沿用目标仓库已有的 `specs/` 子目录命名风格，若仓库尚无 `specs/` 则推荐 `specs/<feature-slug>/tickets/`（不再推荐 `.scratch/`），经用户确认后落盘。

### 4.6 目标目录已有旧票冲突处理

- 落盘前检查目标目录是否已存在 ticket 文件（如 `<NN>-<slug>.md`）。
- 若目录非空，暂停写入并向用户提供三选一：
  1. **覆盖重写**：清空/替换原目录旧票；
  2. **顺延编号增量追加**：读取已有票据的 `id` 与标题，从最大编号 `+1` 起顺延编号，允许新票在 `depends_on` 中引用已有票的 `id`；
  3. **更换输出目录**。
- 若在既有旧票中检测到明显的完成线索（例如验收清单已勾选 `- [x]`，或存在项目自定义状态字段标明已完成/进行中），必须在询问时显式提醒用户，防止误覆盖已有进度。

### 4.7 落盘前自检与写入

写入前执行一次一致性自检：

- 所有 `id` 唯一且为两位前导零字符串（`"01"`, `"02"`, …），文件按拓扑顺序编号（阻塞项编号在前）；
- 每张票的 `depends_on` 引用的 `id` 均存在（覆盖重拆时在本次集合内存在；增量追加时可在已有票与本次新票合集中存在）；
- 依赖图为有向无环图（DAG，无循环依赖）；
- 严格遵守“一票一文件”，不生成合并单文件。

## 5. Ticket 文件契约

### 5.1 文件命名

- 一票一文件，命名为 `<NN>-<slug>.md`（两位前导零编号 + kebab-case 英文 slug），按依赖拓扑顺序排列。

### 5.2 YAML Frontmatter

默认最小静态内核：

```yaml
---
id: "02"
title: "Short descriptive title"
depends_on: ["01"]
---
```

约束细则：

- `id`：带引号的两位前导零字符串，防止 YAML 解析器转为整数导致排序或匹配不一致。
- `title`：简洁可读标题，供下游脚本/编排器直接读取展示而无需解析正文 H1。
- `depends_on`：**Blocking Edges** 的唯一真相源（Single Source of Truth）；无前置阻塞的根票显式写 `depends_on: []`（不省略该键）；正文不再重复维护 `Blocked by`。
- 默认**不写入** `status` 与 `branch`。
- **项目自定义扩展**：读取目标仓库 **Entry File**（`AGENTS.md` / `CLAUDE.md`）时，若其中存在**显式的** ticket frontmatter 额外字段约定（例如某仓库明确要求 `status`、`branch`、`owner`、`area` 等），按其约定合并输出；无显式声明时严格保持上述 3 字段默认内核，绝不自行猜测添加字段。

### 5.3 正文模板

```markdown
# <NN>: <Title>

## What to build

从用户/调用者视角描述本票交付的端到端行为，不写逐层实现清单，避免易过时的文件路径与代码片段（裁剪自原型的关键决策片段除外）。

## References

- [Spec](../spec.md)
- [ADR-0001](../../docs/domains/<ctx>/adr/0001-example.md)

## Acceptance criteria

- [ ] Verifiable criterion 1
- [ ] Verifiable criterion 2
```

约束细则：

- 一级标题固定为 `# <NN>: <Title>`，确保在不渲染 YAML frontmatter 的 Markdown 预览环境中仍一目了然。
- `References` 为**可选小节**：仅当票据拆自本地 spec 文档或受特定 ADR/术语表约束时保留，且仅放轻量相对路径指针，不复制原文；纯对话起草且无本地引用文档时直接省略该小节。
- 正文不包含 `Blocked by` 或 `Status` 字段，避免与 frontmatter 漂移。

## 6. 验收标准

后续实现 `drafts/to-tickets/SKILL.md` 并投入试用时，应满足以下验收项：

- [ ] `drafts/to-tickets/SKILL.md` 为英文纯 Markdown，无多余脚本或 `agents/openai.yaml`，frontmatter 包含 `name: to-tickets`、`description` 与 `disable-model-invocation: true`。
- [ ] 术语与 [docs/domains/to-tickets/GLOSSARY.md](../../docs/domains/to-tickets/GLOSSARY.md) 完全一致（使用 `Ticket`、`Vertical Slice`、`Blocking Edge`、`Frontier`、`Prefactoring`、`Wide Refactor`、`Expand–Contract`、`Entry File`、`References`，避免混用 `Context`/`Parent`）。
- [ ] 完整覆盖 4 级路径解析逻辑，且第 4 级兜底不再推荐 `.scratch/`，而是优先沿用仓库已有 `specs/` 风格或推荐 `specs/<feature-slug>/tickets/`。
- [ ] 产出的示例 ticket 严格遵守默认 3 字段静态 frontmatter（含根票 `depends_on: []`），正文不含重复的 `Blocked by` 与 `Status`，并在仓库 `AGENTS.md` 声明额外字段时能正确扩展。
- [ ] 在非空目标目录测试二次调用时，能正确暂停并提示三选一，且能识别并提醒旧票中的 `- [x]` 等完成线索。
- [ ] 在纯对话、本地 `spec.md`、非全栈项目（如本 skills 仓库）及 wide refactor 四类场景下，拆票与确认门禁行为均符合本规格。
