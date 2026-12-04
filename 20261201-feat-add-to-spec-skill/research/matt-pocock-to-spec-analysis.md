# Matt Pocock `to-spec` 技能分析

> 分析对象：本目录下三个已下载的 skill（`to-spec/`、`triage/`、`setup-matt-pocock-skills/`），
> 来源 [mattpocock/skills · skills/engineering](https://github.com/mattpocock/skills/tree/main/skills/engineering)。
> 分析日期：2026-12-02。目的：为本仓库自制 `/to-spec` skill 提供设计输入。

## 1. Matt 版 to-spec 是什么

**功能定位**：把当前对话直接转化成一份 spec，发布到项目 issue tracker 并打 `ready-for-agent` 标签。事后固化——讨论已经发生，只做综合，不做需求访谈（"no interview, just synthesis"）。`disable-model-invocation: true`，只能显式调用（`agents/openai.yaml` 是 OpenAI 平台的对应配置）。

**三步流程**：

1. **探索代码库**（如果还没了解过）——spec 全程使用项目领域术语表（GLOSSARY.md）词汇，遵守相关区域的 ADR。前提：issue tracker 和 triage 标签字典已由 `/setup-matt-pocock-skills` 配置好。
2. **划定测试接缝（seams）**——最有特色的一步：
   - 优先复用已有接缝，不新造；
   - 用尽可能**高**的接缝（越接近外部行为越好）;
   - 接缝越少越好，理想是**只有 1 个**；
   - 划定后**必须和用户确认**——整个流程里唯一的用户交互点。
3. **按模板写 spec 并发布**到 issue tracker，打 `ready-for-agent`，跳过额外 triage。

**模板结构**：

| 章节 | 要点 |
|---|---|
| Problem Statement | 用户视角的问题 |
| Solution | 用户视角的解决方案 |
| User Stories | 极长的编号列表，`As an <actor>, I want <feature>, so that <benefit>`，覆盖特性所有方面 |
| Implementation Decisions | 模块、接口、架构、schema、API 契约等决策；**禁止**写具体文件路径和代码片段（会过时）；唯一例外：原型产出的、比散文更精确表达决策的片段（状态机、reducer、schema、类型形状）可内联，注明来自原型并裁剪到只留决策密集部分 |
| Testing Decisions | 什么是好测试（只测外部行为不测实现细节）、测哪些模块、代码库里的先例 |
| Out of Scope | 明确排除项 |
| Further Notes | 其他备注 |

## 2. 依赖关系：setup 与 triage

`to-spec` 从不调用 `/triage`。它真正需要的是两样**信息**：

- issue tracker 在哪（决定 `gh issue create` 还是写本地文件）；
- triage 标签字典（`ready-for-agent` 这个角色的实际 label 字符串）。

这两样由 `setup-matt-pocock-skills` 写入 `docs/agents/issue-tracker.md`、`docs/agents/triage-labels.md`。依赖链：

```text
to-spec ──读取──> docs/agents/*.md（配置）<──写入── setup-matt-pocock-skills
to-spec ──写入 ready-for-agent 标签──> （标签语义由 triage skill 定义，无调用关系）
setup   ──检测 triage 是否安装──> 决定是否配置标签字典
```

**triage 的定位**：入站队列管理——处理 reporter 提交的 issue、外部 PR，走 `needs-triage → needs-info / ready-for-agent / ready-for-human / wontfix` 状态机，验证 bug 可复现性、必要时 grill、写 agent brief。`to-spec` 的设计是直接**跳过**这条流水线，只借用终态标签 `ready-for-agent` 表示"已充分规格化"。

**其他 engineering skill 与 triage 的关系**（逐一核对其 SKILL.md 内容）：

| skill | 与 triage 的关系 |
|---|---|
| `to-spec` | 只写 `ready-for-agent` 标签，不调用 triage |
| `to-tickets` | 同上——"Apply the `ready-for-agent` triage label"，不调用 |
| `implement` / `implement-spec` | 完全不引用标签，只从 tracker 取 ticket |
| `setup-matt-pocock-skills` | 配置标签字典（且检测 triage 是否安装，没装就跳过这节） |

结论：triage 是**人主动调用的独立入口**，没有任何 skill 程序性依赖它；被共享的只是它的**标签词汇表**，作为跨 skill 的接口约定（"贴了这个标签 = 可以放心交给 AFK agent"）。

## 3. 架构批判：tracker 交互不属于 skill

**问题**：Matt 的解耦方式是**配置间接层**——setup 把 tracker 信息写进配置文件，skill 运行时读配置、自行解释、自行调 `gh`。看似解耦，实际只是把耦合从 skill 正文挪到了配置文件：

- 发布这个**机械动作**依然由非确定性的解释器（模型）执行，每次运行重新解释一遍"怎么发布"，带方差；
- 三个 skill 形成 dependency web（setup 写配置、triage 定义标签语义、to-spec/to-tickets 消费两者）；
- 换 tracker = 改配置 + 重跑 setup，skill 虽然不动，但整个体系的复杂度都在。

**更强的解耦：收缩边界 + 参数化**：

- **skill = 纯转换函数**：`(对话/文档上下文, 代码库理解) → spec.md 内容`。判断密集的部分——综合、模板、seam 确认、决策分流——留在 skill 里。
- **目的地 = 调用参数**：调用 `/to-spec` 时由用户（或外层流程）指定写到哪，或读目标仓库 AGENTS.md 里已有的约定。skill 不内置任何 tracker 知识。
- **发布 = skill 边界之外的组合动作**：spec.md 落盘即 skill 结束。想发 GitHub issue？之后手动跑 `gh issue create`，或将来写个 `publish-spec.mjs`——改流程改脚本，skill 文档一个字不动。

这比 Matt 的方案多保住一个性质：**控制流变更零成本**（脚本可测试、确定性执行，而非每次由 prompt 重新解释配置）。且与 2026-11-23 之后的纯手动流程偏好一致——创建 GitHub issue 是 outward-facing 动作，本就该在显式手动控制下。

## 4. 对本仓库 /to-spec 的设计决策

**D1 跨仓库使用：目的地不能写死。**
本仓库是个人 skills 仓库，skill 升格后经 `link-skill.mjs` 链接进其他项目使用。`specs/<id>-<type>-<slug>/` 约定只在本仓库成立，其他项目没有。目的地应作为调用参数，或读目标仓库 AGENTS.md 的约定（读 AGENTS.md 不算耦合，耦合的是 tracker 交互和标签语义）。

**D2 两种输入模式。**
- 模式一（主）：grill-x 之后**同会话立即调用**，模型窗口里有完整对话（含全部已解决的歧义）。grill 就是访谈，spec 只是固化，"no interview" 约束在此完美成立。
- 模式二（跨会话）：喂入包含全部 grill 内容的文档。关键约束：**文档必须自足**。失效处理：发现关键决策缺失时，列出缺口然后**停止**，不就地补问答（那会退化成另一种 interview，且违背手动控制偏好）。grill-x docs 模式已把术语和决策落到 GLOSSARY/ADR，模式二的文档 + 这些产物通常足以自足。

**D3 保留 seam 确认关卡。**
即使 grill 讨论过方案，测试接缝（在哪个层面测、复用还是新造）往往没有明确谈过。Matt 版"只留一个人工确认点"的设计很克制，与本仓库手动风格一致。

**D4 决策分流要显式写进 skill。**
本仓库结构已规定：持久决策 → `docs/domains/<ctx>/adr/` 与 GLOSSARY（grill-x docs 在讨论时就地完成）；阶段性的 → spec.md。spec 文件夹合并后即删，**spec.md 绝不能是持久决策的唯一载体**。skill 须明确此分流，否则综合时容易把本该进 ADR 的决策沉进会过时的 spec 里。

**D5 从 triage 搬入两个前置质检**（to-spec 原版缺失）：
1. **Redundancy check**：写 spec 前按领域概念（而非请求措辞）搜代码库，确认要规格化的行为不是已实现——已实现即终止，不产出 spec。本仓库的 GLOSSARY-MAP 正好支撑按领域概念检索。
2. **Prior-rejection check**：查相关区域的 ADR，确认该需求以前没被拒绝过——被拒绝过就引用旧决策，不重写一遍。（triage 原版查 `.out-of-scope/` 知识库，本仓库对应物是 ADR。）

**D6 不建可插拔发布机制。**
"有时本地、有时 GitHub、有时自托管"的灵活性通过 D1 的参数化 + 发布在 skill 之外组合已经获得。现在用不到就不建；将来真需要时加一个脚本即可——这正是该架构买来的自由。

**D7 丢弃项**：triage 状态机（无入站队列场景）、setup/tracker/标签体系（目的地参数化后无存在必要）、issue tracker 双写模式（发布是 skill 之外的动作，与 skill 无关）。

## 5. 一句话总结

本仓库的 `/to-spec` = Matt 版的模板与 seam 确认 + triage 的两个前置质检 − 整个 setup/tracker/标签体系 − triage 状态机；skill 是纯转换，目的地是参数或仓库约定，发布在 skill 之外组合。
