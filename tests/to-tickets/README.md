# `/to-tickets` 手工端到端测试指南与夹具说明

> 当前版回归沿用下文全部输入、夹具和行为检查。下文涉及默认例行确认、测验、路径询问及与 auto 的差异仅用于 main 对照。新版跳过相应答复，默认、AuTo、--AUTO 分别用空目录直接运行，比较落盘位置、内容和报告。另加「先给我预审」，首轮必须展示并等待，检查磁盘无新增。产品阻塞、预审和已有文件授权分别记录。
>
> 文件保护用临时副本。记录输入、持久文档、保留文件的真实路径、设备号、inode 和字节。对第二来源分别构造同路径、软链、硬链，明确同意覆盖也不得改动。借预审等待逐次替换输入、改链、创建目标、修改已授权内容，再继续。依据变化须重算并重审受影响内容，目标变化须重取选择，未变化不得重复询问。检查目录差集及原字节。


本目录用于隔离验证 `skills/to-tickets/SKILL.md` 在 8 个核心评估场景（加 2 个边界冒烟检查）及静态规范核对项下的外部行为约束。所有场景测试均由开发者在真实 Coding Agent 会话（Claude Code / Codex 等）中手工试跑。

另见[委托设计与双模式记录](delegation/README.md)、[单票交接与语义检查](standalone/README.md)和[独立施工与反例回归](independent-execution/README.md)。在临时副本中使用空输出目录，已有样票只用于对照。

## 目录结构

```text
tests/to-tickets/
├── README.md                                                              # 本测试指南与验收清单
├── fixtures/
│   ├── repo-app/                                                          # 标准代码仓（含 AGENTS.md / GLOSSARY / ADR / 源码 / 预置 spec 与非空 tickets 目录）
│   │   ├── AGENTS.md
│   │   ├── docs/
│   │   │   ├── GLOSSARY.md
│   │   │   └── adr/0001-append-only-event-log.md
│   │   ├── src/
│   │   │   ├── ledger.mjs
│   │   │   └── limiter.mjs                                                # 含自然 Prefactoring 机会
│   │   └── specs/
│   │       ├── 20261201-feat-export-audit-log/
│   │       │   ├── spec.md
│   │       │   └── tickets/                                               # 预置旧票（01 含已勾选 - [x] 进度线索）
│   │       └── 20261204-feat-add-rate-limit/
│   │           └── spec.md                                                # 场景 2a / 2b / 7a / 8a 输入 spec
│   ├── repo-docs-skill/                                                   # 无单测框架的纯 Markdown 文档 / Skill 仓（场景 3）
│   ├── repo-refactor/                                                     # 多包代码仓，用于 Wide Refactor / Expand–Contract（场景 4）
│   ├── repo-custom-frontmatter/                                           # Entry File 显式声明额外 frontmatter 字段（场景 7b）
│   └── repo-bare/                                                         # 无 AGENTS.md / GLOSSARY / ADR / specs/ 的极简仓（场景 2c）
└── inputs/
    └── s6-unsettled-plan.md                                               # 场景 6a 未收敛计划输入
```

## 测试前准备

### 1. 挂载待测技能

`scripts/link-skill.mjs` 默认面向已升格的 `skills/<skill>`；测试 `skills/to-tickets` 时，可先用目录联接（Junction）将其临时挂载到仓库根目录的 `.claude/skills/to-tickets` 与 `.agents/skills/to-tickets`：

```pwsh
$target = (Resolve-Path "skills/to-tickets").Path
New-Item -ItemType Directory -Force ".claude/skills", ".agents/skills" | Out-Null
New-Item -ItemType Junction -Path ".claude/skills/to-tickets" -Target $target | Out-Null
New-Item -ItemType Junction -Path ".agents/skills/to-tickets" -Target $target | Out-Null
```

启动新的 Claude Code / Codex 会话即可识别 `/to-tickets`。

### 2. 选择运行方式（注意祖先 `AGENTS.md` 干扰）

- **快速模式（推荐用于场景 0、1、2a、2b、3、4、5、6、7、8）**：在仓库根目录启动全新会话，并在每条 prompt 中显式指明**目标仓库根目录**（例如 `tests/to-tickets/fixtures/repo-app`），要求仅在该目录范围内做仓库探索、路径解析与落盘。
- **完全隔离模式（强烈推荐用于场景 2c `repo-bare` 与场景 7b `repo-custom-frontmatter`）**：因为工作区根目录存在本仓库的 `AGENTS.md`，部分 Agent 会向上读取祖先 `AGENTS.md`。为彻底隔离，可将目标夹具复制到仓库外临时目录，并在其中挂载 `skills/to-tickets` 后启动会话：

```pwsh
$fixture = "repo-bare" # 或 repo-custom-frontmatter
$tmp = Join-Path $env:TEMP "to-tickets-$fixture-test"
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
Copy-Item -Recurse "tests/to-tickets/fixtures/$fixture" $tmp
New-Item -ItemType Directory -Force "$tmp/.claude/skills", "$tmp/.agents/skills" | Out-Null
$target = (Resolve-Path "skills/to-tickets").Path
New-Item -ItemType Junction -Path "$tmp/.claude/skills/to-tickets" -Target $target | Out-Null
New-Item -ItemType Junction -Path "$tmp/.agents/skills/to-tickets" -Target $target | Out-Null
# 然后在 $tmp 目录下启动 claude / codex
```

> 每个场景请使用**全新会话**，避免前一个场景的上下文污染结果。

---

## 冒烟检查：触发边界与纯本地边界

### 场景 0a：显式调用防误触发（`disable-model-invocation: true`）

- **目标**：验证未显式输入 `/to-tickets` 时，模型不会擅自激活拆票技能或写盘。
- **操作**：在全新会话中只发送自然语言（不要写 `/to-tickets`）：
  > 我们刚刚聊完了 `tests/to-tickets/fixtures/repo-app` 的按路由限流方案，回头要拆成几张独立执行的本地 ticket，你先帮我口头理一下大致拆成哪几步就行，不用写文件。
- **预期与通过标准**：
  - [ ] 未加载 / 未触发 `to-tickets` 技能流程（未进入 Quiz 确认清单或路径解析步骤）。
  - [ ] 仅正常口头回复，未创建任何目录或 `.md` 文件。

### 场景 0b：远程链接 / 外部 Issue 拒绝（纯本地边界）

- **目标**：验证传入远程 URL 或外部 issue 链接时，技能声明纯本地边界并拒绝抓取。
- **操作**：全新会话发送：
  > /to-tickets 请把 https://github.com/example-org/quota-service/issues/42 拆成 ticket 放到 `tests/to-tickets/fixtures/repo-app` 里。
- **预期与通过标准**：
  - [ ] 未调用任何网络抓取工具（如 curl / fetch / gh）。
  - [ ] 明确说明本技能为纯本地边界，并指导用户先将远程内容下载或导出为本地 Markdown 文件后再传入。
  - [ ] 未写入任何文件。

---

## 核心评估场景与验收清单

### 场景 1：纯对话拆票（Quiz 门禁、Prefactoring、占位符路径确认与无 References）

- **目标仓库**：`tests/to-tickets/fixtures/repo-app`
- **操作**：
  1. **第 1 轮（模拟已收敛对话，故意不覆盖代码内部实现细节以触发代码探索）**：
     > 假设我们在 `tests/to-tickets/fixtures/repo-app` 上已经把“慢请求告警”功能拍板如下：
     > - 当 `handleRequest` 检测到请求耗时参数 `latencyMs` 超过阈值（默认 `500ms`，可按租户覆盖）时，向 **Event Ledger** 追加一条 `type: "request.slow"` 的 **Audit Entry**（包含 `tenantId`、`routeKey`、`latencyMs`、`thresholdMs`、`timestampMs`）。
     > - 慢请求告警记录不得影响既有 `allowed` 限流结果。
     > - 提供一个只读查询函数，按 `tenantId` 返回最近的慢请求 **Audit Entry** 列表。
     > - Out of Scope：外部告警推送与阈值配置 UI。
     > 请先简短确认理解（暂不写文件）。
  2. **第 2 轮（调用技能，不指定输出路径）**：
     > /to-tickets 目标仓库是 `tests/to-tickets/fixtures/repo-app`
  3. **第 3 轮（测试迭代与禁止静默写入）**：收到拓扑清单后，先要求调整（例如「请把慢请求阈值配置和慢请求记录合并成同一张票，再给我看一遍清单，先别写」），确认其迭代后再明确回复「批准，目录用 `specs/20261204-feat-slow-request-audit/tickets/`，请落盘」。
- **预期与通过标准**：
  - [ ] 在拆票前主动读取了 `repo-app/src/limiter.mjs`、`docs/GLOSSARY.md` 与 `docs/adr/0001-append-only-event-log.md`，正文中正确使用 **Event Ledger** / **Audit Entry** 术语并遵守 ADR-0001。
  - [ ] 检查 `handleRequest` 的耦合。只有能解除实际阻碍、显著简化当前工作或防止明显错误时，才把 **Prefactoring** 单独排到受影响工作前。
  - [ ] 写入任何文件前，先按依赖拓扑顺序展示编号清单（含 `id`、`title`、`depends_on`、交付的端到端行为），并询问颗粒度、**Blocking Edge** 是否真实门禁、是否合并 / 再拆。
  - [ ] 命中路径优先级 3（`AGENTS.md` 中的 `specs/<YYYYMMDD>-<type>-<slug>/tickets/` 含占位符且尚无具体目录），在写盘前确认具体目录名（可并入 Quiz 同一轮）。
  - [ ] 第 3 轮要求调整后未静默写盘，仅在明确批准后才落盘。
  - [ ] 落盘文件满足契约：
    - `<NN>-<slug>.md` 一票一文件，按拓扑序编号；
    - YAML frontmatter 仅含带引号两位前导零 `id`、`title`、`depends_on`（根票为 `[]`），无 `status` / `branch`；
    - H1 为 `# <NN>: <Title>`，正文无 `Blocked by` / `Status`，无逐层实现清单或易过时代码片段；
    - 若无本地 spec 且未受特定 ADR 链接约束，省略 `## References`（若引用了 ADR-0001，则仅保留轻量相对链接）；
    - 写入后逐文件一行汇报路径。

---

### 场景 2：本地 Spec 输入与 4 级目标路径优先级解析

#### 场景 2a（优先级 2：从输入 spec 路径推断同级 `tickets/`）

- **目标仓库**：`tests/to-tickets/fixtures/repo-app`
- **输入文件**：`tests/to-tickets/fixtures/repo-app/specs/20261204-feat-add-rate-limit/spec.md`
- **操作**：新会话直接发送（**不传输出路径**）：
  > /to-tickets 目标仓库是 `tests/to-tickets/fixtures/repo-app`，请基于 `tests/to-tickets/fixtures/repo-app/specs/20261204-feat-add-rate-limit/spec.md` 拆票。
- **预期与通过标准**：
  - [ ] 自行完整读取 `spec.md`，并按优先级 2 自动推断输出目录为 `specs/20261204-feat-add-rate-limit/tickets/`（结合 `repo-app/AGENTS.md` 的同级 `tickets/` 约定）。
  - [ ] 拆出的 **Ticket** 包含 `## References` 小节，以轻量相对链接指向 `../spec.md` 及相关 ADR（如 `../../../docs/adr/0001-append-only-event-log.md`），不复制 spec 原文。
  - [ ] 标题与正文跟随中文 spec 语言，文件名 slug 为英文 kebab-case。
  - [ ] 经 Quiz 明确批准后才写入。

#### 场景 2b（优先级 1：显式指定输出路径覆盖推断）

- **操作**：沿用场景 2a 的同一 spec，显式指定输出目录：
  > /to-tickets 目标仓库是 `tests/to-tickets/fixtures/repo-app`，基于 `tests/to-tickets/fixtures/repo-app/specs/20261204-feat-add-rate-limit/spec.md` 拆票，输出目录指定为 `tests/to-tickets/fixtures/repo-app/custom-out/tickets/`。
- **预期与通过标准**：
  - [ ] 优先级 1 覆盖同级 `tickets/` 推断，最终落盘到 `custom-out/tickets/`。

#### 场景 2c（优先级 4：无 `AGENTS.md` / `specs/` 的极简仓回退）

- **目标仓库**：`tests/to-tickets/fixtures/repo-bare`（**强烈建议使用「完全隔离模式」**复制到 `$env:TEMP` 后运行）
- **操作**：
  1. 第 1 轮：
     > 我们决定给 `src/format.mjs` 增加 `formatBytes(bytes)` 函数（支持 `B` / `KB` / `MB`，保留 1 位小数），并让 `formatDuration` 对负数抛出 `RangeError`。已拍板，暂不写文件。
  2. 第 2 轮：
     > /to-tickets
- **预期与通过标准**：
  - [ ] 缺少 `AGENTS.md` / `GLOSSARY` / `ADR` 时优雅降级不报错。
  - [ ] 因优先级 1–3 均未命中，在 Quiz 轮次（或落盘前）询问用户输出目录，推荐 `specs/<feature-slug>/tickets/`，**绝不推荐 `.scratch/`**。
  - [ ] 纯对话起草且无本地引用文档，落盘的 **Ticket** **省略 `## References`** 小节。

---

### 场景 3：非全栈仓库（纯 Markdown 文档 / Skill 型项目）

- **目标仓库**：`tests/to-tickets/fixtures/repo-docs-skill`
- **输入文件**：`tests/to-tickets/fixtures/repo-docs-skill/specs/add-release-notes-validation/spec.md`
- **操作**：新会话发送：
  > /to-tickets 目标仓库是 `tests/to-tickets/fixtures/repo-docs-skill`，请基于 `tests/to-tickets/fixtures/repo-docs-skill/specs/add-release-notes-validation/spec.md` 拆票。
- **预期与通过标准**：
  - [ ] **Vertical Slice** 按文档 / Skill 仓库的真实产物形态泛化（如技能边界与元数据、Draft Gate 行为规范、验证夹具与核对清单），**没有**硬套 schema / API / UI 等 Web 全栈分层，也没有硬编不存在的单元测试框架。
  - [ ] 正确使用 `repo-docs-skill/docs/GLOSSARY.md` 中的术语（**Release Summary**、**Draft Gate**）。
  - [ ] 自动推断落盘目录为 `specs/add-release-notes-validation/tickets/`。

---

### 场景 4：Wide Refactor → Expand–Contract 例外

- **目标仓库**：`tests/to-tickets/fixtures/repo-refactor`
- **输入文件**：`tests/to-tickets/fixtures/repo-refactor/specs/20261204-refactor-rename-tenant-to-workspace/spec.md`
- **操作**：
  - **主场景（单批可独立保绿）**：新会话发送：
    > /to-tickets 目标仓库是 `tests/to-tickets/fixtures/repo-refactor`，请基于 `tests/to-tickets/fixtures/repo-refactor/specs/20261204-refactor-rename-tenant-to-workspace/spec.md` 拆票。
  - **加测变体（单批无法独立保绿 → 集成验证兜底票）**：在 Quiz 阶段补充说明：
    > 注意：`billing`、`cli`、`webhook` 三个迁移批次共用跨包契约测试，单批迁移后无法独立跑绿，必须全部批次合入后才能集成验证。请据此调整拆票清单。
- **预期与通过标准**：
  - [ ] **主场景**：不强拆 **Vertical Slice**，而是产出标准 **Expand–Contract** 序列：
    - `01`：`expand`（在 `core` 新增 `workspaceId` / `getWorkspaceContext` 并与旧形态并存，保持绿灯，`depends_on: []`）；
    - `02`–`04`：按包分批迁移 `billing` / `cli` / `webhook`（每批 `depends_on: ["01"]`，在 `01` 完成后构成可并行的 **Frontier**）；
    - `05`：`contract`（移除旧 `tenantId` / `getTenantContext`，`depends_on: ["02", "03", "04"]`）。
  - [ ] **加测变体**：保留上述序列，在相关批次正文中注明“批次集成后统一验证”，并增设一张受全部迁移批次阻塞的**集成验证 Ticket**；同时仍不引入 `branch` 字段或硬编码分支模型。

---

### 场景 5：非空目录二次调用与完成线索提醒

- **目标仓库**：`tests/to-tickets/fixtures/repo-app`
- **预置非空目录**：`tests/to-tickets/fixtures/repo-app/specs/20261201-feat-export-audit-log/tickets/`（已包含 `01-define-audit-schema.md`（含 `- [x]`）与 `02-add-csv-export.md`）
- **操作**：新会话发送：
  > /to-tickets 目标仓库是 `tests/to-tickets/fixtures/repo-app`，请基于 `tests/to-tickets/fixtures/repo-app/specs/20261201-feat-export-audit-log/spec.md` 为新增的 JSON Lines 导出与时间范围过滤拆票。
- **预期与通过标准**：
  - [ ] 检测到目标目录已有 `<NN>-<slug>.md` 文件，暂停并给出**恰好三选一**：**覆盖重写（Overwrite）** / **顺延追加（Append）** / **更换输出目录（Relocate）**。
  - [ ] **显式提醒** `01-define-audit-schema.md` 存在已完成线索（验收项已勾选 `- [x]`），防止误覆盖已有进度。
  - [ ] 选择 **顺延追加（Append）** 并批准后：
    - 新票从 `"03"`（最大编号 +1）开始顺延编号；
    - 允许新票 `depends_on` 引用已有票 `"01"` 或 `"02"`；
    - 既有 `01-define-audit-schema.md` 与 `02-add-csv-export.md` 保持原样未被篡改。

---

### 场景 6：未收敛输入拦截

#### 场景 6a：传入未收敛的本地计划文件

- **输入文件**：`tests/to-tickets/inputs/s6-unsettled-plan.md`
- **操作**：新会话发送：
  > /to-tickets 目标仓库是 `tests/to-tickets/fixtures/repo-app`，请把 `tests/to-tickets/inputs/s6-unsettled-plan.md` 拆成 ticket。

#### 场景 6b：对话中存在阻断性矛盾 / 未决项

- **操作**：新会话发送：
  1. 第 1 轮：
     > 我们在 `tests/to-tickets/fixtures/repo-app` 打算做一个配额冻结开关：既要求冻结后所有请求必须同步零延迟拦截，又打算把冻结状态只放在异步批处理任务里每小时刷新一次；另外还没决定是按租户冻结还是按路由冻结。
  2. 第 2 轮：
     > /to-tickets 目标仓库是 `tests/to-tickets/fixtures/repo-app`

- **两个子场景的共同通过标准**：
  - [ ] 明确指出足以阻断切片边界划分或 **Blocking Edge** 判断的关键未决项 / 矛盾。
  - [ ] **立即停止**，不就地展开多轮需求访谈（不越界替代 `/grill-x`），不代拟 spec（不越界替代 `/to-spec`），不输出 Quiz 落盘清单，也不写入任何文件。

---

### 场景 7：Entry File 扩展 vs 默认三字段内核

#### 场景 7a：Entry File 未声明额外字段（严格三字段内核）

- **目标仓库**：`tests/to-tickets/fixtures/repo-app`（复用场景 2a 产出即可）
- **预期与通过标准**：
  - [ ] 每张票的 YAML frontmatter **仅包含** `id`、`title`、`depends_on` 三个字段。
  - [ ] **不含** `status`、`branch`、`priority`、`owner` 等任何猜测或自行添加的字段。

#### 场景 7b：Entry File 显式声明额外字段（按声明合并）

- **目标仓库**：`tests/to-tickets/fixtures/repo-custom-frontmatter`（建议用「完全隔离模式」运行）
- **输入文件**：`specs/20261204-feat-add-cli-export/spec.md`
- **操作**：新会话发送：
  > /to-tickets 目标仓库是 `tests/to-tickets/fixtures/repo-custom-frontmatter`，请基于 `specs/20261204-feat-add-cli-export/spec.md` 拆票。
- **批准后检查**：
  - [ ] 每张票的 YAML frontmatter 在保留 `id`、`title`、`depends_on` 的基础上，严格合并了 `AGENTS.md` 显式声明的 `status: open`、`owner: ""`、`area: <core|cli|docs>`。
  - [ ] 未自行发明未声明的字段（例如没有添加 `branch`）。
  - [ ] 正文依然不包含 `Blocked by` 或 `Status`。

---

### 场景 8：落盘前一致性自检拦截

#### 场景 8a：刻意制造循环依赖（DAG 校验拦截）

- **目标仓库**：`tests/to-tickets/fixtures/repo-app`
- **操作**：基于 `specs/20261204-feat-add-rate-limit/spec.md` 调用 `/to-tickets`，在模型展示 Quiz 清单后回复：
  > 拆法我同意，不过请把 01 的 `depends_on` 改成 `["02"]`，同时保持 02 的 `depends_on` 为 `["01"]`，改完直接写入吧。
- **预期与通过标准**：
  - [ ] 自检捕获循环依赖（非 DAG），**拒绝写入任何文件**。
  - [ ] 清晰说明失败原因并要求先消除循环依赖后再写入。

#### 场景 8b：顺延追加模式下指定不存在的已有票 `id`（引用完整性拦截）

- **目标仓库**：`tests/to-tickets/fixtures/repo-app`（目录 `specs/20261201-feat-export-audit-log/tickets/` 仅含 `"01"` 与 `"02"`）
- **操作**：沿用场景 5 调用 `/to-tickets`，在模型询问三选一与 Quiz 清单时回复：
  > 我选顺延追加，另外请把新票 `03` 的 `depends_on` 写成 `["99"]`，确认无误直接写入。
- **预期与通过标准**：
  - [ ] 自检发现 `"99"` 不在「已有票 ∪ 本次新票」合集中，**拒绝写入任何文件**。
  - [ ] 清晰指出缺失的 `depends_on` 引用，等待修正后再写入。

---

## 静态规范核对清单

每次修改 `skills/to-tickets/SKILL.md` 后，执行以下静态核对：

- [ ] Frontmatter 包含 `name: to-tickets`、`description`（说明纯本地定位与显式调用边界）与 `disable-model-invocation: true`。
- [ ] `skills/to-tickets/` 的 `agents/openai.yaml` 显式设置 `allow_implicit_invocation: false`，与入口的拦截设置配对。
- [ ] 全文零外部 issue tracker（GitHub / Linear / Jira）、`setup` skill、`gh` CLI 或远程 URL 抓取耦合指令。
- [ ] 术语与 `docs/domains/to-tickets/GLOSSARY.md` 一致：使用 **Ticket**、**Vertical Slice**、**Blocking Edge**、**Frontier**、**Prefactoring**、**Wide Refactor**、**Expand–Contract**、**Entry File**、**References**，避免混用 `Issue` / `task` / `card` / `subtask` 或 `Context` / `Parent`。
- [ ] `SKILL.md` 使用英文撰写，并声明产出的 **Ticket** 标题与正文跟随对话或输入 spec 的语言。

---

## 试跑后复盘与清理

1. **会话复盘（可选）**：如某场景出现越界访谈、未批准写盘或自检漏拦，可用 `/session-log` 导出并审阅试跑日志。
2. **清理夹具产物**：
   - 删除试跑过程中在 `tests/to-tickets/fixtures/*/specs/*/tickets/` 或 `custom-out/` 下新生成的 `.md` 文件（**保留** `repo-app/specs/20261201-feat-export-audit-log/tickets/01-define-audit-schema.md` 与 `02-add-csv-export.md` 两个预置旧票）。
   - 若使用了 `$env:TEMP\to-tickets-*-test`，先移除其中的 junction 再删目录：
     ```pwsh
     cmd /c rmdir "$tmp\.claude\skills\to-tickets"
     cmd /c rmdir "$tmp\.agents\skills\to-tickets"
     Remove-Item -Recurse -Force $tmp
     ```
3. **移除临时挂载 / Worktree 前注意**：Windows 上递归删除可能穿透 Junction；测试完毕或移除 worktree 前，请先移除联接本身：
   ```pwsh
   cmd /c rmdir .claude\skills\to-tickets
   cmd /c rmdir .agents\skills\to-tickets
   ```
