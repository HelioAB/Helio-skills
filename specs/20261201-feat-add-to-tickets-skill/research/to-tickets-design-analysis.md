# `to-tickets` 参考分析与自研设计思考

本文汇总对参考 skill（`research/to-tickets/`）的拆解，以及开发自研本地化 `/to-tickets` skill 时的解耦分析与设计建议。

---

## 一、参考实现（`research/to-tickets`）概览

参考目录包含 `SKILL.md` 与 `agents/openai.yaml`（来自 Matt Pocock 的 skill 体系），配置为仅允许用户显式调用（`disable-model-invocation: true` / `allow_implicit_invocation: false`）。

### 1.1 目标定位
将一份 **plan、spec 或当前对话** 拆解为一组可由 agent 直接认领的 **曳光弹式垂直切片（tracer-bullet vertical slices）tickets**，为每个 ticket 声明 **阻塞依赖边（blocking edges）**，并发布到预先配置好的 tracker（本地 `.scratch/` Markdown 文件，或 GitHub / Linear 等外部平台）。

### 1.2 核心执行流程（5 步）
1. **收集上下文**：基于当前对话，或读取用户传入的 spec 路径、issue 编号或 URL（含完整正文与评论）。
2. **探索代码库（可选）**：了解代码现状，确保 ticket 使用项目领域术语表（glossary）并遵守相关 ADR；寻找前置重构（prefactoring）机会（*"Make the change easy, then make the easy change."*）。
3. **起草垂直切片与依赖图**：
   - **垂直切片规则**：每个切片打通所有层（schema、API、UI、测试），交付一条窄而完整的端到端路径；完成后可独立演示/验证；体量适合单个干净上下文窗口；前置重构排在最前。
   - **声明阻塞边**：标明每个 ticket 的 `Blocked by`（无阻塞即可直接开工，后续按依赖前沿 frontier 推进）。
   - **例外处理（Wide refactors）**：遇到爆炸半径覆盖全库的机械重构（如改列名、改共享类型）时，不强拆垂直切片，改用 **expand–contract（先扩后缩）** 拆票：`expand`（并存新旧形态）→ 按包/目录分批迁移调用方（每批受 `expand` 阻塞）→ `contract`（删除旧形态，受所有迁移批阻塞）；若单批也无法保绿 CI，则共用集成分支并在最后设一个 `integrate-and-verify` ticket。
4. **向用户确认（Quiz the user）**：按编号展示每个 ticket 的 **Title**、**Blocked by**、**What it delivers**，请用户确认粒度、依赖边准确性、是否合并或再拆，迭代直到批准。
5. **发布到配置好的 Tracker**（依赖 `/setup-matt-pocock-skills` 预先配置 tracker 与标签词汇）：
   - **本地文件模式**：按依赖顺序（阻塞项在前）在 `.scratch/<feature-slug>/issues/<NN>-<slug>.md` 下**一票一文件**输出，包含 `What to build`、`Blocked by`、`Status: ready-for-agent` 与验收清单。
   - **真实 Tracker 模式**：按依赖顺序建 issue，用平台原生 blocking 关系或文本 `Blocked by` 连边；若源自已有 issue 则挂为 sub-issue（不关闭/不修改父 issue）；默认打 `ready-for-agent` 标签。
   - **内容约束**：从用户视角写端到端行为，不写逐层实现清单；避免具体文件路径和易过时的代码片段（除非原型代码比纯文字更精确地编码了状态机、reducer、schema、类型结构等关键决策，此时仅裁剪内联核心部分并注明来自原型）。

---

## 二、自研 `/to-tickets` 的定位：纯本地化与控制流解耦

原版的主要问题是“发布到配置好的 Tracker”一步强依赖外部 `/setup-matt-pocock-skills` 及外部 issue 平台规则。

自研 `/to-tickets` 的核心目标：
- **独立自包含**：不依赖 GitHub/Linear 或外部 setup skill，收敛为一个纯本地的“规划 → 拆票”生成器。
- **与控制流程解耦**：`to-tickets` 只负责产出结构化的本地 ticket 文档；后续无论用其他 skill 还是脚本驱动开发流程，只需调整控制流，不需要修改 `to-tickets` 本身。

---

## 三、本地落盘路径发现与文件组织

### 3.1 路径解析策略
优先尊重项目入口文件（如 `AGENTS.md`、`CLAUDE.md`）中已声明的 tickets 保存位置，未声明时再询问用户。

建议明确以下优先级，避免模型猜测出错：
1. **用户本次显式指定的输出路径**
2. **从输入 spec 路径推断（结合入口文件约定）**：例如入口文件声明了 `specs/<id>-<type>-<slug>/tickets/`，且当前是对某个已有 `spec.md` 拆票，则直接落到同级 `tickets/`
3. **入口文件声明的默认路径 / 模式**：若入口文件只给了目录模式（如 `specs/<id>-<type>-<slug>/tickets/`）而当前是纯对话起草、尚无对应目录，则先向用户确认具体的目录名后再落盘
4. **询问用户**

### 3.2 文件组织约定
- 保留**一票一文件**原则（不写合并单文件）。
- 按依赖拓扑顺序（阻塞项在前）命名，如 `<NN>-<slug>.md`，便于下游脚本或编排 skill 稳定扫描。

---

## 四、YAML Frontmatter 设计评估

针对候选 frontmatter：

```yaml
id: "02"
depends_on: ["01"]                  # 串行/阻塞关系；空数组 [] 表示可立即并行
status: open                        # open | claimed | done
branch: feat/markdown-parser/02-ast-builder
```

按“拆票阶段的静态事实” vs “隐含的特定控制流假设”逐项评估：

| 字段 | 性质 | 评估结论与理由 |
| :--- | :--- | :--- |
| **`id: "02"`** | 静态元数据 | **强烈推荐保留**。采用带前导零的字符串，防止 YAML 解析成整数 `2` 造成排序或匹配不一致。 |
| **`depends_on: ["01"]`** | 静态领域事实（DAG） | **强烈推荐保留**。比原版在正文写自由文本 `**Blocked by:**` 更适合机器解析，下游脚本/skill 可零歧义算出可并行的 frontier。建议以 frontmatter 为**唯一真相源（Single Source of Truth）**，正文不再重复维护 `Blocked by`，防止不同步。 |
| **`status: open`** | **运行态（轻度耦合）** | **谨慎使用**。优点是控制流扫目录即可知进度；但存在两个隐患：<br>1. `open \| claimed \| done` 隐式绑定了特定状态机（未来可能需要 `in_progress`、`review`、`skipped` 等）。<br>2. **多分支/worktree 并行时的假互斥与冲突**：若运行态保存在 git 追踪的 markdown 里，worktree A 将其改为 `claimed` 并不会同步给 worktree B，既防不住并发认领，又容易在合并时制造 merge conflict。 |
| **`branch: ...`** | **强控制流耦合** | **不建议由 `to-tickets` 生成**。直接违背与控制流解耦的目标：<br>1. 隐式假设“每个 ticket 独立开分支”，而实际场景常是一个 feature 共用一个 `feat/*` 分支按 commit 推进。<br>2. 把分支命名规范写死在规划产物中，换仓库、换分支模型或重排编号后立刻过时。<br>3. 分支名完全可由下游控制流在执行期基于 `feature + id + slug` 动态派生。 |

---

## 五、推荐的解耦 Schema 方案

将 ticket 的职责清晰划分为**静态契约**与**运行态**：

### 5.1 最小稳定内核（`to-tickets` 默认输出）
```yaml
---
id: "02"
title: "Build AST builder"   # 可选，便于脚本/编排器直接读取展示，无需解析正文 H1
depends_on: ["01"]
---
```
`id` 与 `depends_on` 是任何控制流（人工、单 agent 串行、脚本调度、多 worktree 并行）都通用的静态数据，不会因控制流变更而失效。

### 5.2 `status` 的两种可选策略
- **策略 A（彻底解耦）**：`to-tickets` 不写 `status`；下游控制流将“缺省 `status`”视为 `open`，由控制流自行维护状态机（或将运行态存放在 gitignored 的独立状态文件中，避免并发分支冲突）。
- **策略 B（实用折中）**：`to-tickets` 仅写入初始占位 `status: open`，但不在 `SKILL.md` 中硬编码完整状态枚举和流转规则，将状态机解释权完全留给下游控制流。

### 5.3 项目自定义字段扩展（如 `branch`、`owner` 等）
不在通用 `to-tickets` 中写死。若特定项目的控制流确实需要额外字段，可在读取 `AGENTS.md` 等入口文件时，顺带检查是否声明了“额外的 ticket frontmatter 字段约定”：有声明则按项目约定生成，无声明则保持极简内核。

---

## 六、建议从原版保留的精华规则

除垂直切片原则与用户确认环节（Quiz the user）外，原版中有 3 条实践价值极高的规则建议直接保留：

1. **Wide refactors 例外条款（expand–contract）**：避免在全库重命名、共享类型变更等大爆炸半径场景下强行垂直切片导致 CI 无法保绿。
2. **避免具体文件路径与易过时代码片段**：只描述用户视角的端到端行为与可验证的验收标准；仅当原型代码比纯文字更精确地表达关键决策（状态机、reducer、schema、类型结构）时，才裁剪并内联核心片段。
3. **单上下文窗口体量约束 + 前置重构优先**：确保每个 ticket 的复杂度可由单个干净上下文窗口的 agent 独立完成并做绿。
