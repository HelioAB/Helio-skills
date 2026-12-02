# 渐进式 UI/UX 原型设计与 AI 协作工作流深度调研

> **调研性质**：外部只读参考材料（一手来源综述），面向 `prototype` skill 的产品与架构设计提供事实依据与业界最佳实践对照。
> **来源标准**：严格基于官方文档、原著章节、开放规范、开源仓库源码及一线作者/工程团队原帖。

---

## 1. 核心结论速览（Executive Summary）

1. **渐进式原型的核心不是“画得越来越像”，而是“用最低成本回答当前阶段最关键的假设”**：
   - 经典方法论（Basecamp *Shape Up*、Nielsen Norman Group、GV Design Sprint、GOV.UK Service Manual）高度一致：过早进入高保真会引发**过早收敛（premature convergence）**、**讨论跑偏到配色/像素**以及**沉没成本锁定**；而过晚提升保真度则无法获得真实的用户行为反应（GV 的 *Goldilocks quality* 原则）。
   - 健康的推进阶梯严格区分四个正交维度：**信息架构与流程（Flow/IA） → 空间布局（Layout） → 视觉语言与氛围（Visual Direction/Tokens） → 可交互验证与工程落地（Interactive & Production）**。

2. **前端框架未定（Greenfield）时完全可以且应该做原型，关键在于“代码一次化、规范持久化”**：
   - 在尚未决定 React/Vue/Svelte 等技术栈前，零依赖单文件 HTML/CSS/JS（如 Simon Willison 的 **HTML Tools** 与“No React”原则）、**ASCII 线框**、**Style Tiles** 以及符合 **W3C DTCG** 标准的 **Design Tokens** / **`DESIGN.md`** 是最高效的框架无关载体。
   - **严禁把探索期原型代码直接搬进生产**（GOV.UK Service Manual 与 Prototype Kit 明令禁止）：原型在工程衔接中的角色是**“视觉与交互锚点（Visual & Behavioral Anchor）”**，真正沉淀并移交给 Brownfield 开发的应当是 **Design Tokens / `DESIGN.md`、确认后的交互状态清单、关键截图锚点**，而非一次性 DOM/CSS 胶水代码。

3. **与 AI 协作做 UI/UX 的头号敌人是“分布收敛（AI Slop）”与“盲写代码”**：
   - Anthropic 在 `frontend-design` skill 工程文章中指出，LLM 默认会向训练数据的高概率均值收敛（Inter 字体、紫蓝渐变、千篇一律的卡片网格）；同时 CLI Agent 默认是“视觉盲人”，单元测试全绿不代表排版没炸。
   - 一线团队总结出五条高信噪比防跑偏机制：
     1. **结构与视觉解耦**：先用 ASCII 线框或 Breadboard 锁定信息架构，再单独定调视觉（Style Tile / Aesthetic Thesis）；
     2. **持久化设计契约**：用 `DESIGN.md`（Google Labs Stitch 开放规范）、`CLAUDE.md` 视觉禁令或 W3C Design Tokens 替代每轮重复口述；
     3. **按需视觉伴侣（Just-in-Time Visual Companion）**：如 Jesse Vincent `obra/superpowers` 在文字头脑风暴遇到空间/UI 决策时才按需拉起本地浏览器预览；
     4. **多方案并行探索（Multi-Variant）**：防止第一稿高保真产出直接锁死思路；
     5. **视觉闭环验证（Visual Feedback Loop）**：Anthropic 官方推荐为 Coding Agent 接入 Puppeteer/Playwright 截图能力，让 AI “看自己渲染出来的页面”并与目标视觉锚点比对迭代。

4. **对 `prototype` skill 设计的直接启发**：
   - Skill 应采用**双轨自适应架构**：**Greenfield / 框架未定模式**默认零依赖单文件 HTML/CSS/JS + 轻量本地预览 + 产出框架无关的 `DESIGN.md`/Tokens/截图锚点；**Brownfield / 已有宿主项目模式**则复用宿主 Design System / 组件库（或通过 Figma MCP / Code Connect 锚定组件）并在隔离沙盒/路由中验证，明确标注“原型产物的生命周期与移交契约”。

---

## 2. 渐进式 UI/UX 原型设计的经典阶梯与一线实践

业界公认的渐进式原型设计并非单一线性模板，而是围绕**“每个保真度只解决一类问题”**形成的共识阶梯。以下梳理五大一手方法论的核心定义与切换条件：

### 2.1 五大经典一手方法论要点

| 方法论 / 来源 | 核心概念与产物 | 解决的核心问题 | 刻意规避的反模式 |
| :--- | :--- | :--- | :--- |
| **Basecamp *Shape Up***（[Ch. 4: Find the Elements](https://basecamp.com/shapeup/1.3-chapter-04)） | **Breadboarding**（Places / Affordances / Connection lines）与 **Fat Marker Sketches**（粗笔草图） | 在不陷入像素细节的前提下，敲定核心功能要素、页面流转逻辑与粗略二维空间关系 | 避免“纯文字太抽象”和“线框图/高保真太具体导致锁死设计师发挥空间” |
| **Nielsen Norman Group**（[UX Prototypes: Low vs. High Fidelity](https://www.nngroup.com/articles/ux-prototype-hi-lo-fidelity/)） | 保真度连续谱（从纸面草图到编码原型），将原型视为**待验证假设（Hypothesis）** | 用与当前研究问题匹配的最低成本载体观察真实用户行为，避免撕毁昂贵的生产代码 | 避免在全局导航和信息架构尚未理清时就投入高保真制作 |
| **Samantha Warren *Style Tiles***（[styletil.es](https://styletil.es/)） | 介于 Moodboard 与完整页面 Mockup 之间的**视觉色卡/字体/按钮/质感样本板** | 在**不定义页面布局**的前提下，快速对齐品牌调性与视觉语言（类比室内设计的油漆色卡与布料小样） | 避免直接给多套全页高保真导致干系人拼凑“缝合怪（Frankencomp）”或纠结排版 |
| **GV Design Sprint**（Jake Knapp [*Sprint*](https://www.thesprintbook.com/)） | Day 4 原型的 **Goldilocks Quality**（“恰到好处的逼真度”，由 Daniel Burka 提出） | 用“假装是真的（Fake It）”立面在 1 天内做出足以触发用户**真实直觉反应（Reaction）**而非礼貌建议（Advice）的交互壳 | 避免“太粗糙导致用户跳戏进入挑刺/提建议模式”，也避免“太精致导致一天做不完” |
| **GOV.UK Service Manual & Prototype Kit**（[Making Prototypes](https://www.gov.uk/service-manual/design/making-prototypes) / [Prototype Kit Docs](https://prototype-kit.service.gov.uk/docs/)） | 基于真实 HTML/CSS/组件库的**一次性可运行代码原型（Throwaway Code）** | 在真实浏览器中验证表单流、无障碍（Accessibility）与端到端服务旅程，速度优先于代码整洁 | **明令禁止将原型代码直接用于生产或简单复制粘贴**，生产环境必须重写安全、可扩展代码 |

### 2.2 五阶段渐进阶梯：目标、产物与保真度切换信号

综合上述一手规范与 [Figma 官方原型指南](https://help.figma.com/hc/en-us/articles/360040314133-Guide-to-prototyping-in-Figma)，渐进式原型推进可归纳为以下五个明确阶段：

```mermaid
flowchart LR
    S1["1. 概念与流程<br/>(Breadboard / Flow)"] --> S2["2. 低保真布局<br/>(ASCII / Fat Marker)"]
    S2 --> S3["3. 视觉定调<br/>(Style Tile / DESIGN.md)"]
    S3 --> S4["4. 中高保真交互原型<br/>(Goldilocks Prototype)"]
    S4 --> S5["5. 工程化实现<br/>(Production Code)"]
```

1. **阶段一：概念、信息架构与流转（Flow & IA）**
   - **解决的问题**：用户在哪里（Places）、能看到和做什么（Affordances）、操作后去向何处（Connections）？核心任务路径是否闭环？
   - **典型产物**：*Shape Up* Breadboard、用户旅程图、状态清单（Default / Loading / Empty / Error / Success）。
   - **何时升级**：核心页面节点、跳转逻辑与边界状态无明显遗漏。

2. **阶段二：低保真空间布局（Low-Fi Layout）**
   - **解决的问题**：信息密度、视觉层级（主次操作）、关键模块的空间关系与响应式折行逻辑。
   - **典型产物**：*Fat Marker Sketch*、**ASCII 线框图**、黑白灰块线框（Wireframe）。
   - **何时升级**：布局结构与优先级达成共识，不再出现“把侧边栏改成顶部导航”级别的推翻。

3. **阶段三：视觉语言与风格定调（Visual Direction & Tokens）**
   - **解决的问题**：调性（极简、编辑风、工具感、工业感等）、字体搭配、色彩体系、圆角/间距/边框质感。
   - **典型产物**：*Style Tile*、Design Tokens（W3C DTCG JSON）、`DESIGN.md` 或局部核心组件视觉样本（Specimen）。
   - **关键原则**：此阶段**将视觉与全页布局解耦**，先对齐“长什么气质”，避免改一次风格重画十张页。
   - **何时升级**：视觉方向与基础 Token（色板、字阶、间距、主次按钮质感）锁定。

4. **阶段四：中高保真可交互原型（Mid/High-Fi Interactive Prototype）**
   - **解决的问题**：真实内容填充后的可读性、关键微交互、过渡动效、跨屏流转与用户真实反应验证（达到 *Goldilocks Quality*）。
   - **典型产物**：Figma 可点击原型（含 Smart Animate / 状态变量）、零依赖 HTML/CSS/JS 单文件原型、或基于组件库的沙盒原型。
   - **何时升级**：关键路径与异常状态在真实视口（桌面/移动）验证通过，用户反应与干系人预期对齐。

5. **阶段五：工程化实现（Production Implementation）**
   - **解决的问题**：生产级架构、状态管理、数据契约、安全、性能、测试覆盖与无障碍合规。
   - **核心边界**：依据 [GOV.UK Service Manual](https://www.gov.uk/service-manual/design/making-prototypes)，原型代码本身不直接等价于生产代码；若处于 Brownfield 且原型直接复用了真实组件库（如 shadcn/ui、Code Connect），则可复用结构与 Token，仍须补齐工程护栏。

---

## 3. 前端框架未定时的原型设计（Greenfield / Framework-Agnostic）

在 Greenfield 项目早期，技术栈尚未敲定（React / Vue / Svelte / 原生 Web / 甚至跨端）时，**不仅完全可以进行 UI/UX 原型设计，而且延迟框架绑定往往是有益的**——它可以避免团队在产品形态未明时被构建工具链、状态管理选型或框架样板代码拖慢探索节奏。

### 3.1 框架无关原型的五类载体与适用边界

| 原型载体 | 框架依赖 | 优势 | 局限与边界 | 最佳适用阶段 |
| :--- | :--- | :--- | :--- | :--- |
| **ASCII 线框 / 文本 Breadboard** | 零依赖（纯文本） | 生成与修改成本趋近于零；极适合在终端/对话中快速产出 3–5 个布局假设；无视觉干扰，可作为结构真源直接喂给 Coding Agent | 无法验证视觉层级、字体节奏、色彩对比度与真实交互手感 | 阶段 1–2（信息架构、布局假设对比） |
| **零依赖单文件 HTML/CSS/JS** | 零构建依赖（原生 Web 标准 + 可选 CDN） | 真实浏览器渲染、真实响应式/CSS Grid/Flexbox、可测试真实表单与动效、双击或本地静态服务即开即看；[Simon Willison](https://simonwillison.net/2025/Dec/10/html-tools/) 明确采用 **“No React”** 原则保证极致可移植性 | 复杂全局状态、多页路由与大型组件复用写起来较啰嗦，不适合直接演进为中大型前端工程 | 阶段 2–4（快速交互原型、组件标本、Greenfield 完整立面验证） |
| **Style Tile + W3C Design Tokens / `DESIGN.md`** | 完全平台与框架无关（JSON / Markdown） | [W3C DTCG 规范](https://www.designtokens.org/)（v2025.10）以标准化 `$type`/`$value` 与别名引用打通 Web/iOS/Android/Figma；[Google Stitch `DESIGN.md`](https://github.com/google-labs-code/design.md) 将机器可读 Token 与人类可读设计意图合一 | 本身不是可点击页面，需要与 HTML 标本或原型配合验证落地效果 | 阶段 3 及全周期（跨框架、跨会话的视觉单一真源） |
| **纯设计工具（Figma）** | 与前端框架解耦 | 自由画布、多方案并排对比、强向量排版与团队异步评论；通过 [Figma MCP](https://help.figma.com/hc/en-us/articles/32132100833559-Guide-to-the-Figma-MCP-server) 可在后续选定框架后直接向 Coding Agent 输送结构化设计上下文 | 缺少真实 DOM 盒模型、浏览器字体渲染与真实数据交互；对纯终端/工程师个人项目切换成本高 | 多角色协同设计、需要自由画布发散与高保真视觉探索时 |
| **AI 独立沙盒（Claude Artifacts / v0 / Stitch）** | Artifacts 默认偏 React（可约束为原生 HTML）；v0 强绑定 React + Tailwind + shadcn/ui | 极速从文本/草图生成可交互预览，适合做“数字草稿纸（Sketchpad）” | 若放任默认输出，易被锁进工具预设栈（如 React/Tailwind）或与本地代码库隔离；需显式提取或约束输出格式 | 阶段 1–4 的极速发散与概念验证 |

### 3.2 一手实践亮点：Simon Willison 的“No React”单文件 HTML 工具范式

Simon Willison 在其一手博客 [*Everything I built with Claude Artifacts this week*](https://simonwillison.net/2024/Oct/21/everything-i-built-with-claude-artifacts/) 与 [*Useful patterns for building HTML tools*](https://simonwillison.net/2025/Dec/10/html-tools/) 中，基于 150+ 个实战单文件 Web 原型/工具总结出极具参考价值的框架无关原则：
- **显式禁用默认框架**：LLM 默认倾向生成 React 组件，但 React 引入了构建步骤与依赖树，破坏了原型的轻量化与可移植性。他在指令中强制要求：**“Never use React in artifacts — always plain HTML and vanilla JavaScript and CSS with minimal dependencies.”**
- **单文件自包含**：将 HTML、CSS、原生 JS 打包在单个 `.html` 文件中，必要时通过 CDN 引入图标或样式库，用 URL query 或 `localStorage` 承载轻量原型状态，做到零 `npm install`、随时打开、随时丢弃或归档。

### 3.3 如何作为后续 Brownfield 开发的“锚点”，又避免原型代码污染生产？

结合 [GOV.UK Service Manual](https://www.gov.uk/service-manual/design/making-prototypes)、[W3C DTCG](https://www.designtokens.org/) 与 [Google Labs `DESIGN.md`](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/) 的实践，Greenfield 原型向 Brownfield 生产开发的正确衔接方式是**“丢弃胶水代码，保留四类锚点资产”**：

1. **设计系统契约（Design Contract）**：将原型定调后的色板、字阶、间距、圆角、阴影、语义别名与视觉原则固化为 `DESIGN.md`（或 W3C DTCG `tokens.json` + CSS Custom Properties）。无论后续选用 React、Vue 还是 Svelte，都可直接编译或映射到目标框架的主题配置（如 Tailwind theme、CSS Variables）。
2. **视觉基准截图（Visual Reference Snapshots）**：保存原型在关键视口（桌面/移动）与关键状态下的渲染截图。后续 Brownfield 开发时，作为 [Anthropic Claude Code 最佳实践](https://www.anthropic.com/engineering/claude-code-best-practices) 中的 **Visual Target** 喂给 Coding Agent，并通过浏览器自动化截图做回归比对。
3. **交互与状态规格（Interaction & State Spec）**：提取原型验证过的页面跳转流、交互触发条件以及 Default / Loading / Empty / Error / Success 五态表现，写入 `spec.md` 或组件验收清单（而非指望开发者从原型 JS 里逆向猜逻辑）。
4. **物理隔离目录与生命周期声明**：原型文件统一存放在非生产路径（如 `.scratch/`、`prototypes/` 或独立分支），在文件头或目录 README 中明确标注“Throwaway Prototype — Reference Only, Do Not Import Into Production”，从机制上杜绝复制粘贴进 `src/`。

---

## 4. 与 AI 协作进行 UI/UX 设计与开发的主流模式

近年来，AI 极度压缩了“生成高保真界面”的边际成本，但也暴露出一个反直觉的新陷阱：**“当你的第一稿线框看起来就像成品时，你就会停止探索并过早妥协。”** 以下基于一线官方与实践者的一手资料，拆解主流协作模式与防跑偏机制。

### 4.1 主流工具链与一线实践全景

1. **Anthropic：Skills 驱动审美 + 视觉反馈闭环**
   - **反“分布收敛（Distributional Convergence）”**：在官方博客 [*Improving frontend design through Skills*](https://claude.com/blog/improving-frontend-design-through-skills) 及开源仓库 [`anthropics/skills/skills/frontend-design`](https://github.com/anthropics/skills/tree/main/skills/frontend-design) 中，Anthropic 指出 LLM 默认会滑向“AI Slop”（Inter/Roboto 系统字体、白底紫蓝渐变、三列居中卡片）。解决方案不是把冗长设计理论塞进全局 System Prompt，而是通过按需加载的 **Skill** 强制 Agent 在写代码前先确立 **Design Thesis（意图、受众、明确的美学方向）**、定制字体与 CSS 变量体系、打破千篇一律的网格，并显式避开常见套路。
   - **Visual Target + 浏览器截图闭环**：在 [*Claude Code: Best practices for agentic coding*](https://www.anthropic.com/engineering/claude-code-best-practices) 中，Anthropic 明确提出 **“Give Claude a visual target”** 工作流：通过粘贴/引用设计图提供目标锚点，并为 Claude Code 配置浏览器控制能力（如 Puppeteer/Playwright MCP），让 Agent 执行 **“写代码 → 本地渲染截图 → 视觉比对目标图 → 修复排版/溢出/层级问题”** 的自校正闭环，解决 CLI Agent“能跑通测试但看不见页面”的盲区。

2. **Google Labs Stitch & `DESIGN.md`：把视觉规范变成代码库一等公民**
   - Google Labs 推出的 [Stitch 与开源 `DESIGN.md` 规范](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/)（仓库：[`google-labs-code/design.md`](https://github.com/google-labs-code/design.md)）将 `DESIGN.md` 定义为**“面向 AI Coding Agent 的设计系统 README”**。
   - 其核心创新在于**双层结构**：顶部 YAML Frontmatter 存放机器可读的 Design Tokens（colors / typography / spacing / radius），正文 Markdown 用自然语言阐述视觉气质与每个 Token 的**使用意图与边界**（例如某强调色是“唯一交互驱动色”）。配合 CLI lint（校验 WCAG 对比度与失效引用）和 MCP 集成，跨会话、跨 Agent（Claude Code / Cursor / Gemini CLI）保持视觉一致。

3. **Vercel v0：Design-as-Code 与设计系统注入**
   - 在官方博客 [*AI-powered prototyping with design systems*](https://vercel.com/blog/ai-powered-prototyping-with-design-systems) 中，Vercel 展示了面向已选定技术栈（React + Next.js + Tailwind + shadcn/ui）的 **Design-as-Code** 模式：通过自然语言或草图截图生成真实可运行组件，并向 v0 注入团队自有 Design System（Token、组件约束与模式规范），使原型从第一天起就对齐品牌，且可直接同步到 IDE 与生产流水线。其前提是**技术栈与组件体系已经确定（偏 Brownfield 或既定栈）**。

4. **Figma MCP Server + Code Connect + Figma Make：双向设计-代码桥接**
   - [Figma MCP Server](https://help.figma.com/hc/en-us/articles/32132100833559-Guide-to-the-Figma-MCP-server) 允许 Claude Code、Cursor 等 Agent 直接读取 Figma 文件中的结构化组件、变量与 Token（而非仅靠模糊截图猜测），甚至支持将内容写回画布；配合 [Figma Code Connect](https://developers.figma.com/docs/code-connect/)，可将设计稿节点精确映射到生产代码库中的真实组件签名；[Figma Make](https://help.figma.com/hc/en-us/articles/explore-figma-make) 则在画布内提供 prompt-to-prototype 能力。

5. **Jesse Vincent (`obra/superpowers`)：对话驱动的“按需视觉伴侣”**
   - 在 [`obra/superpowers` 的 `brainstorming/visual-companion.md`](https://github.com/obra/superpowers/blob/main/skills/brainstorming/visual-companion.md) 中，Jesse Vincent 设计了一种极克制的协作交互：**Visual Companion 是工具而非持久模式**。
   - Agent 在苏格拉底式文字头脑风暴过程中，仅当首次遇到“文字难以表达清楚的空间布局、线框或 UI 对比”时，才礼貌询问是否打开本地浏览器标签页展示可视化原型（*"This might be easier if I show you. Want me to open a browser tab with some mockups..."*）。这完美平衡了终端高效对话与浏览器直观视觉决策。

6. **Addy Osmani：从 Vibe Coding 走向 AI-Assisted Engineering**
   - Addy Osmani 在 [*My LLM coding workflow going into 2026*](https://addyosmani.com/blog/my-llm-coding-workflow-going-into-2026/) 及相关工程实践中，将随性的 **Vibe Coding**（适合探索、原型、一次性 Demo）与严谨的 **AI-Assisted Engineering**（适合生产）划清界限：
     - **先规格后代码（Specs Before Code）**：先协作写出 `spec.md`、状态与边界条件，再进入实现；
     - **警惕“70% 问题”**：AI 能极快做出 70% 的像样界面，但在无障碍（WCAG）、键盘导航、空/加载/错误态与可维护组件边界上容易崩塌；
     - **生成廉价，验证昂贵**：必须通过结构化 Skill、检查清单与人工把关外环（Outer Loop）确保生产质量。

### 4.2 防止 AI 自由发挥跑偏与产出“AI Slop”的六大机制

| 防跑偏机制 | 解决什么问题 | 具体落地做法 |
| :--- | :--- | :--- |
| **1. 先结构后视觉（ASCII / Breadboard 先行）** | 防止 AI 一上来就用花哨样式掩盖信息架构缺陷 | 阶段 1–2 强制输出纯文本 Breadboard 或固定图例的 ASCII 线框（`[[主按钮]]`、`[次按钮]`、`[.....]`），结构敲定前禁止写视觉 CSS |
| **2. 显式审美命题 + 禁令清单（Aesthetic Thesis + Ban List）** | 防止 LLM 分布收敛成千篇一律的“AI Slop” | 借鉴 Anthropic `frontend-design`：先定调性、字阶、主辅色比例与空间节奏；在 `DESIGN.md` / `CLAUDE.md` 中明文禁止不需要的默认套路（如泛滥的紫蓝渐变、无意义发光卡片） |
| **3. 单一视觉契约（`DESIGN.md` / DTCG Tokens）** | 防止多轮对话后颜色、圆角、间距越改越散 | 将确认的视觉 Token 与使用意图写入持久化文件，后续所有页面/组件生成强制读取并遵循该契约 |
| **4. 多方案并行对比（Multi-Variant Exploration）** | 防止第一稿高保真造成锚定效应 | 在关键页面或 Style Tile 阶段，要求 AI 一次产出 2–3 个**本质不同**的布局或视觉方向（并排预览或 Tab 切换），让人做选择题而非空想修改意见 |
| **5. 浏览器截图自检闭环（Visual Verification Loop）** | 防止 AI“盲写”导致重叠、截断、对比度不足 | 结合 Playwright/Puppeteer 截图（覆盖桌面/移动视口与不同状态），让 AI 审视渲染图并与视觉锚点比对修正 |
| **6. 逐状态推进（State-by-State Checklist）** | 防止原型只有“理想态（Happy Path）” | 强制列出并逐一验证 Default / Loading / Empty / Error / Success 五态与边界长文本表现 |

### 4.3 从 AI 原型过渡到正式工程开发的三种主流路径

1. **路径 A：锚点重写流（Throwaway Prototype → Spec + `DESIGN.md` + Screenshots → Clean Production）**
   - **适用场景**：Greenfield 项目、技术栈未定、或原型是用零依赖 HTML/Artifacts/Figma 做出来的。
   - **流程**：原型探索并锁定视觉与交互 → 冻结产出 `DESIGN.md`（Tokens）+ 关键状态截图 + 交互 Spec → 选定前端框架搭建生产骨架 → Coding Agent 以 `DESIGN.md` 和截图为视觉锚点，在真实组件架构下干净重写并通过截图闭环验收。
2. **路径 B：组件库共生流（Design-System-Constrained Prototype → Direct Promotion）**
   - **适用场景**：Brownfield 项目，或已明确采用特定栈与组件库（如 Next.js + Tailwind + shadcn/ui，类似 Vercel v0 模式）。
   - **流程**：原型直接在隔离路由/Storybook/沙盒中调用宿主已有组件与 Design Tokens → 交互验证通过后，通过 PR 补齐真实数据源、类型安全、错误处理与测试，渐进转正。
3. **路径 C：设计工具双向桥接流（Figma ↔ MCP / Code Connect ↔ Coding Agent）**
   - **适用场景**：有专职 UI/UX 设计师且团队以 Figma 为单一设计真源的中大型项目。
   - **流程**：设计师在 Figma 完成高保真与组件规范 → Coding Agent 通过 Figma MCP 读取结构化节点与变量，结合 Code Connect 映射到真实代码组件 → 本地渲染截图与 Figma 原稿闭环校准。

---

## 5. 面向 `prototype` Skill 设计的启发

结合本仓库 `AGENTS.md` 的极简、实证原则以及上述一手调研结论，若要设计一个真正好用、不跑偏、能覆盖多类场景的 `prototype` skill，可提炼出以下关键架构启发：

### 5.1 显式区分双轨模式：Greenfield（零依赖） vs. Brownfield（宿主集成）

Skill 启动时应首先识别仓库上下文（是否已有前端框架、Design System、`DESIGN.md` 或组件库），在两种运行模式间明确路由，而非一刀切：

| 维度 | Greenfield / 框架未定模式（默认零依赖） | Brownfield / 宿主集成模式 |
| :--- | :--- | :--- |
| **渲染载体** | 零依赖单文件 HTML + 原生 CSS（CSS Variables）+ 原生 JS（遵循 Simon Willison 的“No React”原则） | 复用宿主已有技术栈、Design Tokens 与组件库（在独立沙盒路由、Storybook 或隔离目录运行） |
| **预览方式** | 轻量本地静态预览（借鉴 `obra/superpowers` 的 Just-in-Time Visual Companion，仅在需要看图决策时拉起） | 复用宿主 dev server 或独立预览入口 |
| **防跑偏锚点** | 在探索中逐步沉淀并冻结 `DESIGN.md`（或 tokens）+ 基准截图 | 读取宿主既有设计规范 / `DESIGN.md` / Figma MCP，严禁另起炉灶造新样式 |
| **产物生命周期** | **明确标记为 Throwaway Reference**（存放于 `.scratch/` 或 spec 目录），向工程阶段移交“契约 + 截图 + 状态清单” | 经验证后可按宿主工程规范清理、补齐状态/测试并合入正式代码 |

### 5.2 内置“渐进式保真度门控（Progressive Fidelity Gates）”，避免一上来就写高保真

Skill 不应把用户的一句话直接变成一个塞满紫色渐变的大页面，而应支持**按需跳跃、默认渐进**的轻量阶段：
1. **门控 1（结构先行）**：若需求尚模糊，先用 **Breadboard（页面/操作/流转）** 或 **ASCII 线框** 对齐信息架构，并列出核心状态（Empty / Loading / Error / Default）。
2. **门控 2（视觉解耦定调）**：当尚无既有视觉规范时，先用 **Style Tile / 局部组件标本 + 2–3 个差异化视觉方向**（或显式 Aesthetic Thesis）锁定调性，避免在多页面成型后再大改风格；一旦定调，固化为 `DESIGN.md` / CSS Tokens。
3. **门控 3（可交互立面验证）**：组装达到 *Goldilocks Quality* 的可交互原型（真实文案、核心流转、关键状态切换、响应式视口），而非空洞的 Lorem Ipsum。
4. **门控 4（视觉自检与移交）**：若环境具备浏览器自动化/截图工具，先由 Agent 自检桌面与移动视口渲染效果再交付审阅；确认定稿后，明确输出**工程衔接包**（`DESIGN.md` / Tokens、关键截图锚点、交互与状态清单），并提示不直接搬运一次性原型代码。

### 5.3 保持克制与模块化：与上下游 Skill 的清晰边界

- **与头脑风暴/需求澄清（如 `grill-x`）的边界**：`prototype` skill 聚焦把已初步成形的需求转化为**可视、可交互的决策载体与视觉锚点**，不替代深度的业务与架构拷问；但在视觉/布局存在明显分叉时，应主动提供 2–3 个直观变体供用户拍板。
- **与通用审美规则的配合**：吸收 Anthropic `frontend-design` 的核心思想——把反“AI Slop”检查（字体、色彩克制、排版层级、真实内容、拒绝模板化堆砌）内化为阶段 2–3 的内置护栏，同时在 Brownfield 模式下让位于宿主已有的视觉规范（**一致性优先于炫技**）。

---

## 6. 一手参考来源汇总

### 经典原型设计方法论与开放标准
1. **Basecamp (*Shape Up*, Ryan Singer)** — [Chapter 4: Find the Elements (Breadboarding & Fat Marker Sketches)](https://basecamp.com/shapeup/1.3-chapter-04)
2. **Nielsen Norman Group (Kara Pernice)** — [UX Prototypes: Low Fidelity vs. High Fidelity](https://www.nngroup.com/articles/ux-prototype-hi-lo-fidelity/)
3. **GOV.UK Service Manual** — [Making prototypes](https://www.gov.uk/service-manual/design/making-prototypes)
4. **GOV.UK Prototype Kit** — [Official Documentation](https://prototype-kit.service.gov.uk/docs/)
5. **Jake Knapp (GV Design Sprint)** — [*Sprint* Official Site (The Goldilocks Quality Prototype)](https://www.thesprintbook.com/)
6. **Samantha Warren** — [Style Tiles Official Site](https://styletil.es/)
7. **W3C Design Tokens Community Group (DTCG)** — [Design Tokens Format Module Specification](https://www.designtokens.org/)
8. **Figma Official Documentation** — [Guide to prototyping in Figma](https://help.figma.com/hc/en-us/articles/360040314133-Guide-to-prototyping-in-Figma)

### AI 协作 UI/UX 设计与开发一线官方与实践者文献
9. **Anthropic Engineering Blog** — [Claude Code: Best practices for agentic coding](https://www.anthropic.com/engineering/claude-code-best-practices)
10. **Anthropic / Claude Blog** — [Improving frontend design through Skills](https://claude.com/blog/improving-frontend-design-through-skills)
11. **Anthropic Official Skills Repository** — [`anthropics/skills` — `frontend-design`](https://github.com/anthropics/skills/tree/main/skills/frontend-design)
12. **Google Labs (Stitch & `DESIGN.md`)** — [Official Announcement: Stitch `DESIGN.md`](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/)
13. **Google Labs Open-Source Spec** — [`google-labs-code/design.md`](https://github.com/google-labs-code/design.md)
14. **Vercel Official Blog (v0)** — [AI-powered prototyping with design systems](https://vercel.com/blog/ai-powered-prototyping-with-design-systems)
15. **Figma Official Documentation (MCP)** — [Guide to the Figma MCP server](https://help.figma.com/hc/en-us/articles/32132100833559-Guide-to-the-Figma-MCP-server)
16. **Figma Official Documentation (Make)** — [Explore Figma Make](https://help.figma.com/hc/en-us/articles/explore-figma-make)
17. **Figma Developer Documentation** — [Code Connect Documentation](https://developers.figma.com/docs/code-connect/)
18. **Addy Osmani** — [My LLM coding workflow going into 2026](https://addyosmani.com/blog/my-llm-coding-workflow-going-into-2026/)
19. **Simon Willison** — [Useful patterns for building HTML tools](https://simonwillison.net/2025/Dec/10/html-tools/)
20. **Simon Willison** — [Everything I built with Claude Artifacts this week](https://simonwillison.net/2024/Oct/21/everything-i-built-with-claude-artifacts/)
21. **Jesse Vincent (`obra/superpowers`)** — [`skills/brainstorming/visual-companion.md`](https://github.com/obra/superpowers/blob/main/skills/brainstorming/visual-companion.md)
