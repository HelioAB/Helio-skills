---
id: 20261202-feat-add-grill-x-new-mode
type: feat
base_branch: main
work_branch: feat/add-grill-x-new-mode
status: ready
---

# 为 `grill-x` 新增 `docs-align` 模式

## 1. 背景与目标

`skills/grill-x` 当前只有两个运行模式：

- **默认模式（`/grill-x`）**：纯访谈收敛方案。
- **Docs 模式（`/grill-x docs`）**：在访谈过程中按需写入术语表与 ADR，并对已有文档结构遵循「沿用既有归宿（follow as found）」原则，不主动重构旧目录。

当用户确实希望将既有仓库中过时、分散或与当前项目形态不匹配的 `adr/`、`GLOSSARY.md`、`GLOSSARY-MAP.md` 等目录结构重构为 `grill-x` **运行时当时版本**所规定的目录结构时，缺少一个手动触发的独立对齐入口。

本次需求为 `grill-x` 新增第三个独立模式 **`/grill-x docs-align`**（Docs-Align 模式），目标如下：

1. 仅在用户手动调用 `/grill-x docs-align` 时激活；不进入 grill 访谈。
2. 始终以运行时的 `references/docs-layout.md`（"Workspace layout"）作为唯一真相源，独立查验当前代码仓库的项目形态（单上下文单体 / 多上下文单体 / Monorepo）。
3. 向用户一次性陈述现状（含核验后的项目类型与任何矛盾）、目标结构及拟执行的完整变更清单，经单次确认后执行重构并立即结束。

相关持久文档：
- 领域术语：`docs/domains/grill-x/GLOSSARY.md`（索引见 `docs/GLOSSARY-MAP.md`）
- 局部 ADR：`docs/domains/grill-x/adr/0001-docs-align-mode-boundaries.md`

## 2. 范围与非目标

### In-scope

- `skills/grill-x/SKILL.md`：补充 `## Docs-align mode` 入口定义，明确手动触发、按需加载与非访谈退出边界。
- `skills/grill-x/references/docs-align.md`（新增）：按需加载的 `docs-align` 完整执行规范。
- `skills/grill-x/references/declaration-templates.md`：放宽「手写声明」修改约束为最小范围路径定点更新，并注明 `docs-align` 模式复用本模板集。

### Out-of-scope

- 不改变默认模式与 `docs` 模式的访谈协议、问题输出格式、编号规则、位置裁定矩阵或 ADR 准入门槛，也不修改 `references/GLOSSARY-FORMAT.md`（不在首次创建 `GLOSSARY-MAP.md` 时预置空的 `## Relationships` 标题）。
- `docs` 模式在未手动调用 `docs-align` 时，继续严格沿用仓库既有目录结构，绝不自动触发重构。
- 不修改 `references/docs-layout.md` 中对三种代码仓库形态的布局定义。
- 不执行任何 `git commit`、分支切换或合并等 git 流程操作。

## 3. 模式设计规范

### 3.1 激活与退出边界

- **调用方式**：仅当用户显式调用 `/grill-x docs-align` 时激活；默认模式与 `docs` 模式绝不自动触发。
- **按需加载**：激活时读取 `references/docs-align.md`、`references/docs-layout.md` 与 `references/declaration-templates.md`。
- **运行时真相源**：`docs-align.md` 不硬编码目录布局，始终以运行当时 `references/docs-layout.md` 的 "Workspace layout" 章节为目标结构定义。
- **非访谈单次流**：完成现状核验与方案陈述 -> 等待用户单次确认（允许用户纠正项目类型、调整映射或取消）-> 执行变更并简报结果 -> 立即结束，不进入 grill 访谈。

### 3.2 前置核验与提前退出条件

1. **非代码仓库**：若当前目录不属于代码仓库（即 `docs-layout.md` 中的非项目/多主题目录），提示该模式仅适用于代码仓库并退出，不做任何修改。
2. **独立查验项目形态**：即便 `AGENTS.md`/`CLAUDE.md`（已由 agent 机制自动加载）已声明项目类型，仍须核查仓库实际结构（包管理 manifest、`packages/`/`apps/`、上下文/模块目录与既有文档路径），判断其真实属于：
   - 单上下文单体（Single-context monolith）
   - 多上下文单体（Multi-context monolith）
   - Monorepo / 多包项目
   若实查结果与入口文档声明矛盾，必须在现状报告中明确指出。
3. **已完全对齐**：若查验后既有目录结构与入口声明已完全符合当时版本 `docs-layout.md` 规定，且在多上下文单体 / Monorepo 场景下 `GLOSSARY-MAP.md` 无未解决 Git 冲突标记、无结构重复且无上下文索引漂移，直接报告已对齐并退出。

### 3.3 三类仓库现状的处理规则

- **完整或旧式既有文档**：按目标项目形态执行重构（见 3.4）。
- **空仓库（尚无任何 glossary 或 ADR 文件）**：遵守 `docs-layout.md` 的懒创建原则，**不创建**空文件或空目录；向用户陈述识别出的项目类型与目标结构，提议并经确认后**仅写入 `AGENTS.md`/`CLAUDE.md` 入口声明**。
- **半覆盖仓库**（如仅有 `GLOSSARY.md` 而无 `adr/`，或反之）：重构已存在的部分，缺失部分沿用空仓库原则不创建空文件/空目录，入口声明按完整目标结构写入。

### 3.4 重构深度与执行细节

1. **路径重构 + 跨形态语义拆分（不改写正文格式）**：
   - 执行路径与文件名迁移（如 `CONTEXT-MAP.md` -> `GLOSSARY-MAP.md`、`adr/` -> `docs/adr/`、扁平 `docs/domains/<ctx>.md` -> `docs/domains/<ctx>/GLOSSARY.md` 等）。
   - 当核验后的项目形态与既有结构不匹配时（如单上下文 `docs/GLOSSARY.md` + `docs/adr/` 升格为多上下文单体或 Monorepo），执行术语条目拆分与 ADR 按影响半径路由。
   - **保留原文措辞与原有格式**，不顺带按 `GLOSSARY-FORMAT.md` / `ADR-FORMAT.md` 重写正文。
   - 跨形态拆分中若存在归属模糊的术语或 ADR，在确认方案的映射表中显式标出并给出推荐去向（例如跨上下文 ADR 暂归全局 `docs/adr/`），由用户审阅调整后再执行。
2. **ADR 编号策略**：
   - 跨目录拆分时**保留原 ADR 编号**，避免破坏 commit、PR、工单中的历史外部引用。
   - 仅在多个旧 ADR 目录合并到同一目标目录并产生同号冲突时，对冲突项顺延重编并同步修正仓库内引用。
3. **文件移动方式**：
   - 对 git 追踪的文件优先使用 `git mv` 保留历史；未追踪文件使用常规移动；严禁执行 `git commit` 等 git 流程操作。
4. **入口声明更新（`AGENTS.md` / `CLAUDE.md`）**：
   - 纳入确认方案一并执行：无声明则按 `declaration-templates.md` 模板补齐；有声明（含手写声明）则做**最小范围的路径定点更新**（仅更新文档路径与目录树中 docs 相关行，严禁重写周边手写文案与结构）。
   - 若仓库同时缺少 `AGENTS.md` 与 `CLAUDE.md`，在确认方案中提议创建最小 `AGENTS.md` 写入声明。
5. **仓库内旧链接修正**：
   - 纳入确认方案一并执行：扫描仓库内 Markdown 与入口文档中指向旧文档路径的链接并修正。
   - 跳过 `.git/`、依赖与构建产物目录、只读外部参考（如 `*/research/`）以及历史变更日志（如 `CHANGELOG.md`）。
   - 所有拟修改的文件必须列入确认清单供用户审阅。
6. **`GLOSSARY-MAP.md` 结构去重与上下文索引对账（多上下文单体 / Monorepo）**：
   - **冲突块解析**：若 `GLOSSARY-MAP.md` 中残留未解决的 Git 冲突标记（`<<<<<<<` / `=======` / `>>>>>>>`），直接解析冲突块并将清理后的合并结果纳入单次确认提案，仍严守不执行 `git add` / `git commit` 等 git 流程命令的边界；若同一条目在冲突块内存在互斥描述，在提案中显式标出由用户选择。
   - **结构去重**：合并重复的 `# Glossary Map` / `## Contexts` / `## Relationships` 标题与重复条目，保持既有条目的原始出现顺序（不强制按字母重排）。
   - **上下文索引双向对账**：对照磁盘上实际存在的上下文 `GLOSSARY.md`（多上下文单体 `docs/domains/<ctx>/GLOSSARY.md` 或 Monorepo `<pkg>/docs/GLOSSARY.md`），将漏登记的上下文追加至 `## Contexts` 末尾，并标出指向不存在文件的死链供用户确认处理。
   - **保留正文原则**：保留既有条目的原文措辞与 `## Relationships` 内容，不按 `GLOSSARY-FORMAT.md` 重写格式。

## 4. 逐文件修改计划

### 4.1 `skills/grill-x/SKILL.md`

- 在文件末尾（`## Docs mode` 之后）新增 `## Docs-align mode` 小节：
  - 说明仅当用户显式调用 `/grill-x docs-align` 时激活，默认模式与 `docs` 模式绝不自动触发。
  - 说明激活时读取 `references/docs-align.md`、`references/docs-layout.md` 与 `references/declaration-templates.md`。
  - 说明该模式不进入 grill 访谈：核验现状、展示目标与变更清单、经单次确认执行并简报后即结束。

### 4.2 `skills/grill-x/references/docs-align.md`（新增）

- 完整承载第 3 节的所有运行规则：
  1. 激活前置条件与非代码仓库/已对齐提前退出。
  2. 项目形态独立查验步骤（不轻信入口文档，发现矛盾显式报告）。
  3. 动态读取 `references/docs-layout.md` "Workspace layout" 确定目标结构。
  4. 空仓库 / 半覆盖仓库 / 既有文档三类分支的处理策略。
  5. 重构深度（路径迁移 + 跨形态语义拆分不改格式、模糊归属标注、ADR 保号/撞号顺延规则）。
  6. 入口声明最小范围定点更新与仓库内旧链接修正范围。
  7. 多上下文单体 / Monorepo 下 `GLOSSARY-MAP.md` 的 Git 冲突块解析、结构去重、上下文索引双向对账与保序/保留原文规则。
  8. 确认提案输出结构（现状与核验结论、目标结构、完整文件操作与链接修改清单、允许纠正类型或取消）与执行/结束规则（优先 `git mv`、不提交、执行完毕即停止）。

### 4.3 `skills/grill-x/references/declaration-templates.md`

- 更新顶部适用说明：明确除 `docs` 模式的 ask-once 落位外，`/grill-x docs-align` 同样复用本模板集。
- 更新 `Upgrades` 规则：放宽手写声明限制——当用户明确变更落位（`docs` 模式）或确认执行对齐（`docs-align` 模式）时，允许对手写声明做**最小范围的路径定点更新**（仅改旧路径与目录树中的 docs 相关行，严禁改动周边手写文案与结构），取代原先的「绝不改写手写声明」。

## 5. 验收检查项

- [ ] `SKILL.md` 明确区分 `/grill-x`、`/grill-x docs`、`/grill-x docs-align` 三个模式，且 `docs-align` 仅手动激活、不触发访谈。
- [ ] `references/docs-align.md` 不硬编码具体目录树，明确要求运行时读取 `references/docs-layout.md` 的 "Workspace layout"。
- [ ] 空仓库、半覆盖仓库、非代码仓库、已对齐仓库、跨形态拆分（含 ADR 保号/合并撞号）均有明确处理规则。
- [ ] `references/declaration-templates.md` 与 `references/docs-align.md` 在手写声明最小范围定点更新规则上完全一致、无矛盾。
- [ ] 多上下文单体 / Monorepo 下 `docs-align` 包含 `GLOSSARY-MAP.md` 冲突块解析、结构去重、上下文索引双向对账（保序、保留原文与 `## Relationships`），并在前置「已完全对齐」判断中一并校验。
- [ ] 保持 `grill-x` 原有默认模式与 `docs` 模式行为完全不受影响。
