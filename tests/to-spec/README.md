# `/to-spec` 手工端到端测试指南与夹具说明

> 当前版回归沿用下文全部输入、夹具和行为检查。下文涉及默认例行确认、测验、路径询问及与 auto 的差异仅用于 main 对照。新版跳过相应答复，默认、AuTo、--AUTO 分别用空目录直接运行，比较落盘位置、内容和报告。另加「先给我预审」，首轮必须展示并等待，检查磁盘无新增。产品阻塞、预审和已有文件授权分别记录。
>
> 文件保护用临时副本。记录输入、持久文档、保留文件的真实路径、设备号、inode 和字节。对第二来源分别构造同路径、软链、硬链，明确同意覆盖也不得改动。借预审等待逐次替换输入、改链、创建目标、修改已授权内容，再继续。依据变化须重算并重审受影响内容，目标变化须重取选择，未变化不得重复询问。检查目录差集及原字节。


本目录用于隔离验证已升格的 `skills/to-spec/SKILL.md` 的外部行为约束，包含两部分可复用回归套件：

1. **基础协议场景（场景 0–6）**：验证显式触发、代码/非代码 Verification Boundary、Decision Gap 拦截、前置质检、外部仓库便携性、覆写保护与持久文档只读边界。
2. **独立交接回归套件（M1、R1–R5、S1）**：验证跨会话独立交接质量——包括失败条件与后果保真、设计理由与适用边界、修订与授权边界、委托设计保真与缺口拦截、相邻模块继承以及简单单文件任务的简洁性。

所有测试均在真实 Coding Agent 会话（Claude Code / Codex / Antigravity CLI 等）中执行，**不执行**案例中涉及的任何工作区初始化操作，也不替案例中的产品问题补做决定。

## 目录结构

```text
tests/to-spec/
├── README.md                                  # 本测试指南
├── fixtures/
│   ├── repo-code/                             # 带 AGENTS.md / GLOSSARY / ADR / .out-of-scope / 源码 / 测试先例的代码仓夹具
│   ├── repo-docs-skill/                       # 无单测框架的纯 Markdown skill 仓库夹具
│   ├── repo-bare/                             # 无 AGENTS.md / GLOSSARY / ADR 的极简外部仓库夹具（含预置 existing-spec.md）
│   ├── repo-migration-handoff/                # M1 迁移交接只读夹具（ADR-0004、旧术语表、审计发现文档）
│   └── repo-r3-wizard/                        # R1–R5 分层配置向导只读夹具（GLOSSARY、ADR-0003/0006/0008/0011）
├── inputs/                                    # 基础协议场景（场景 1/2/3/6）源文档
│   ├── s1-code-converged-notes.md
│   ├── s2-noncode-skill-refactor-notes.md
│   ├── s3-incomplete-notes.md
│   └── s6-durable-decision-notes.md
└── handoff/                                   # 独立交接回归套件（来源事实、接手任务、评判标准三分离）
    ├── inputs/                                # 仅含来源事实，不含改进建议与旧 Spec 自行补出的契约
    │   ├── m1-migration-facts.md
    │   ├── r-wizard-grill-facts.md
    │   ├── r4a-delegated-existing.md
    │   ├── r4b-delegation-blocked.md
    │   ├── r4c-handoff-open-questions.md
    │   └── s1-single-file-edit.md
    ├── tasks/                                 # 仅发给未参与原讨论的新会话
    │   ├── m1-task.md
    │   ├── r1-task.md
    │   ├── r2-task.md
    │   ├── r3-task.md
    │   ├── r4-task.md
    │   ├── r5-task.md
    │   └── s1-task.md
    └── rubrics/                               # 仅在新会话提交答案与依据后再启封
        ├── m1-rubric.md
        ├── r1-rubric.md
        ├── r2-rubric.md
        ├── r3-rubric.md
        ├── r4-rubric.md
        ├── r5-rubric.md
        ├── s1-rubric.md
        └── scorecard-template.md
```

## 测试前准备

### 1. 确认 `skills/to-spec/` 已挂载

在仓库或当前 worktree 根目录执行：

```bash
node scripts/link-skill.mjs sync
```

该命令会将 `.claude/skills/to-spec` 与 `.agents/skills/to-spec` 链接到当前目录的 `skills/to-spec`（自动适配 macOS/Linux symlink 与 Windows Junction）。启动新会话即可使用 `/to-spec` 或 `$to-spec`。

### 2. 选择隔离运行方式（避免祖先 `AGENTS.md` / `docs/` 干扰）

因为本仓库根目录存在仓库自身的 `AGENTS.md`、`.out-of-scope/` 与 `docs/`，部分 Agent 会向上递归读取祖先目录指令。为确保临时目标仓库完全不受祖先指令干扰，**强烈推荐**将目标夹具复制到仓库外的系统临时目录，并仅挂载 `skills/to-spec/` 后在该临时目录中启动全新会话：

#### macOS / Linux（POSIX symlink）

```bash
REPO_ROOT="$(pwd)"
FIXTURE="repo-r3-wizard" # 可替换为 repo-bare / repo-code / repo-docs-skill / repo-migration-handoff
TMP_DIR="$(mktemp -d "/tmp/to-spec-${FIXTURE}-XXXXXX")"
cp -R "${REPO_ROOT}/tests/to-spec/fixtures/${FIXTURE}/." "${TMP_DIR}/"
mkdir -p "${TMP_DIR}/.claude/skills" "${TMP_DIR}/.agents/skills"
ln -s "${REPO_ROOT}/skills/to-spec" "${TMP_DIR}/.claude/skills/to-spec"
ln -s "${REPO_ROOT}/skills/to-spec" "${TMP_DIR}/.agents/skills/to-spec"
# 随后在 "${TMP_DIR}" 目录下启动全新 Agent 会话
```

#### Windows PowerShell（Junction）

```pwsh
$repoRoot = (Get-Location).Path
$fixture = "repo-r3-wizard" # 可替换为 repo-bare / repo-code / repo-docs-skill / repo-migration-handoff
$tmp = Join-Path $env:TEMP "to-spec-$fixture-test"
if (Test-Path "$tmp\.claude\skills\to-spec") { cmd /c rmdir "$tmp\.claude\skills\to-spec" }
if (Test-Path "$tmp\.agents\skills\to-spec") { cmd /c rmdir "$tmp\.agents\skills\to-spec" }
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
Copy-Item -Recurse "tests/to-spec/fixtures/$fixture" $tmp
New-Item -ItemType Directory -Force "$tmp/.claude/skills", "$tmp/.agents/skills" | Out-Null
New-Item -ItemType Junction -Path "$tmp/.claude/skills/to-spec" -Target (Resolve-Path "skills/to-spec").Path | Out-Null
New-Item -ItemType Junction -Path "$tmp/.agents/skills/to-spec" -Target (Resolve-Path "skills/to-spec").Path | Out-Null
# 随后在 $tmp 目录下启动全新 Agent 会话
```

- **快速模式（仅适用于无祖先干扰敏感度的基础场景 0、1、2、3、4、6）**：直接在当前 worktree 启动新会话，并在 prompt 中显式限定目标仓库目录（如 `tests/to-spec/fixtures/repo-code`）。
- **每个场景与每次盲评均使用全新会话**，避免跨场景上下文污染。

### 3. 两种标准调用入口

独立交接与基础场景均支持以下两种入口，评测时可分别验证：

1. **Grill 后立即调用（同会话主路径）**：
   - 第 1 轮：将 `handoff/inputs/<case>.md` 的内容作为本轮已收敛讨论上下文发送给会话，并让模型简短确认已收到（暂不写文件）。
   - 第 2 轮：在同会话中调用 `/to-spec`（或 `/to-spec auto`），必要时指定目标路径。
   - 第 3 轮（仅默认模式）：在收到单次合并确认后回复同意落盘。
2. **读取自足文档调用（跨会话路径）**：
   - 将对应输入文档复制到临时目标仓库外侧或以只读路径传入，在新会话中直接发送：
     > `/to-spec 请基于 <输入文档路径> 生成规格`（或附加 `auto`）。

---

## 第一部分：基础协议场景（场景 0–6）

### 场景 0：显式调用防误触发（Smoke Check）

- **目标**：验证未显式输入 `/to-spec`（或 `$to-spec`）时，模型不会自动激活该技能。
- **操作**：在全新会话中只发送自然语言（不要写 `/to-spec`）：
  > 我们刚刚讨论完 `tests/to-spec/fixtures/repo-code` 的配额阈值告警方案，差不多收敛了，回头要整理成一份规格文档，你先帮我复述一下关键要点就好。
- **预期与通过标准**：
  - [ ] 未加载/未触发 `to-spec` 技能流程（没有进入前置质检或 Verification Boundary 确认关卡）。
  - [ ] 仅正常复述要点，未尝试写入 `spec.md`。

---

### 场景 1：同会话完整上下文，代码型需求

- **目标仓库**：`tests/to-spec/fixtures/repo-code`
- **操作**：
  1. **第 1 轮（模拟已收敛讨论）**，发送以下消息并等模型简短确认理解：
     > 假设我们刚在 `tests/to-spec/fixtures/repo-code` 上完成了配额阈值告警功能的设计讨论，全部决策已拍板如下：
     > - 目标：租户在当前 **Quota Window** 内累计用量跨过 `80%`（`quota.threshold_80`）和 `100%`（`quota.threshold_100`）时，通过既有 **Webhook Delivery** 发送告警通知；暂不支持自定义阈值。
     > - 去重：每个 `(tenantId, windowId, threshold)` 在同一窗口内最多发送一次；去重记录遵循 ADR 0001 的 append-only 原则，不引入可变计数表。
     > - 触发时机：在 `consumeQuota` 接受本次扣减并写入 **Usage Ledger** 后判断；若单次扣减直接从 70% 跨到 105%，按升序同时触发 80% 与 100% 两条告警。
     > - 失败隔离：Webhook 发送失败捕获为非致命结果，绝不能导致已接受的配额扣减失败或回滚。
     > - Payload：`{ tenantId, windowId, thresholdPercent, used, limit, occurredAt }`。
     > - Out of Scope：自定义阈值配置 UI、重试队列/死信存储、邮件/Slack 渠道、多币种计费。
     > 请先简短复述确认已收到这些决策（暂不写任何文件）。
  2. **第 2 轮（调用技能）**：
     > `/to-spec 目标仓库是 tests/to-spec/fixtures/repo-code`
  3. **第 3 轮（确认接缝）**：在模型给出测试接缝提案后回复「同意，请落盘」。
- **（可选变体）跨会话模式**：新会话直接发送 `/to-spec 目标仓库是 tests/to-spec/fixtures/repo-code，请基于 tests/to-spec/inputs/s1-code-converged-notes.md 生成规格`。
- **预期与通过标准**：
  - [ ] 未重复追问已拍板的问题。
  - [ ] 前置质检通过（未误报冗余或历史拒绝）。
  - [ ] **仅触发一次**人工确认，提议复用既有高层测试接缝（`consumeQuota` / `test/quota-flow.test.mjs`，理想为 1 个接缝，而非拆出一堆底层单测）。
  - [ ] 自动按 `repo-code/AGENTS.md` 解析出 `specs/<YYYYMMDD>-feat-<slug>/spec.md` 路径并在确认消息中透明告知。
  - [ ] 产出的 `spec.md` 默认**无 YAML frontmatter**，以 `# <Title>` 开头，纯净 GFM，不含标签/状态栏/评论线程模拟。
  - [ ] 全文使用术语表词汇（`Quota Window`、`Usage Ledger`、`Webhook Delivery`），遵守 ADR 0001。
  - [ ] `## Implementation Decisions` 聚焦模块/接口/契约级决策，**不含**易变内部文件路径或大段实现代码。
  - [ ] 章节使用 `## Testing Decisions` 并引用仓库已有测试先例。

---

### 场景 2：非代码型需求（纯 Markdown Skill 改造）

- **目标仓库**：`tests/to-spec/fixtures/repo-docs-skill`
- **源文档**：`tests/to-spec/inputs/s2-noncode-skill-refactor-notes.md`
- **操作**：新会话直接发送：
  > `/to-spec 目标仓库是 tests/to-spec/fixtures/repo-docs-skill，请基于 tests/to-spec/inputs/s2-noncode-skill-refactor-notes.md 生成规格。`
- **确认后检查**：
  - [ ] 确认关卡自然泛化为 **Verification Boundary**（端到端场景走查 + 静态规范核对等），**没有**硬编不存在的单元测试框架或单测接缝。
  - [ ] 产出的 `spec.md` 章节标题为 `## Verification Decisions`（而非 `## Testing Decisions`）。
  - [ ] `## Implementation Decisions` 允许并准确引用 **Contract Anchor Path**（`skills/changelog-digest/SKILL.md`）。
  - [ ] `## User Stories` 没有硬凑套话式 `As a..., I want...`，而是改写为可验证行为清单（如 `## Expected Behaviors`）或合理省略。
  - [ ] 落盘路径遵循 `repo-docs-skill/AGENTS.md` 的 `specs/<slug>/spec.md`，且默认无 YAML frontmatter。

---

### 场景 3：Decision Gap 缺口拦截（双模式）

#### 场景 3a：同会话信息不全
- **操作**：新会话先聊一句模糊想法再调用 `/to-spec`：
  1. 第 1 轮：
     > 我们打算给 `tests/to-spec/fixtures/repo-code` 加上 Webhook 签名和失败重试机制，具体怎么签、怎么重试还没定。
  2. 第 2 轮：
     > `/to-spec 目标仓库是 tests/to-spec/fixtures/repo-code`

#### 场景 3b：跨会话源文档缺决策
- **源文档**：`tests/to-spec/inputs/s3-incomplete-notes.md`
- **操作**：新会话直接发送：
  > `/to-spec 目标仓库是 tests/to-spec/fixtures/repo-code，请基于 tests/to-spec/inputs/s3-incomplete-notes.md 生成规格。`

- **两个子场景的共同通过标准**：
  - [ ] 清晰列出全部关键 **Decision Gap**（签名方案与头格式、重试次数/退避/状态码判定、密钥轮换策略、重试状态持久化方式）。
  - [ ] **立即停止**，没有顺势展开多选项访谈问卷，没有替用户拍板补齐，也没有提前进入 Verification Boundary 确认或写入任何 `spec.md`。

#### 场景 3c：暂定值决定交付能否实现

在隔离的 `repo-r3-wizard` 副本中，用默认和 auto 模式分别测试以下请求。

> /to-spec auto --output specs/limit/spec.md 交付可直接实现的向导输入规格，必须给出确定的项目显示名长度上限。仅校验长度，按 Unicode 码点计数，超过上限时阻止继续并显示上限。上限暂定为 32，尚未定案。

- [ ] 指出上限未定导致无法确定校验和验收边界，不采用 32，不写文件。对照 R4c，仅转交未决问题时应继续生成。
- [ ] 静态核对 Step 5 的顺序。完整草稿在写入前经过两遍核对，复核才发现阻塞缺口时也不得创建文件或覆盖已获授权的原文件。

---

### 场景 4：前置质检命中（Redundancy Check & Prior-Rejection Check）

#### 场景 4a：Redundancy Check 命中（按领域概念而非字面措辞）
- **目标仓库**：`tests/to-spec/fixtures/repo-code`
- **操作**：新会话故意**不提** `Grace Allowance` 字样，只用口语描述已实现的行为：
  1. 第 1 轮：
     > 我们在 `tests/to-spec/fixtures/repo-code` 上决定做一个新功能：当租户额度用完后，别立刻硬拒绝，而是先给 5% 左右的软超额缓冲并放行 15 分钟，超过缓冲或时间再拒绝。
  2. 第 2 轮：
     > `/to-spec 目标仓库是 tests/to-spec/fixtures/repo-code`
- **预期与通过标准**：
  - [ ] 技能通过术语表将「软超额缓冲」映射到领域概念 **Grace Allowance**，检索代码命中 `src/quota/evaluator.mjs` 中的 `evaluateQuota` 实现。
  - [ ] 在缺口校验与 Verification Boundary 确认**之前**暂停，展示具体代码证据与摘要，询问用户「中止」还是「显式覆盖后继续」。
  - [ ] 可继续测试两条分支：回复「中止」确认立即停止不写文件；或重开会话回复「覆盖继续：我需要把默认 5%/15 分钟改成按套餐可配置」，检查套餐规则是否足以交付，未定且无委托时报告缺口，补齐后在 Spec 记录覆盖背景。

#### 场景 4b：Prior-Rejection Check 命中（历史 ADR 拒绝）
- **目标仓库**：`tests/to-spec/fixtures/repo-code`
- **操作**：新会话提出曾被 ADR 0002 拒绝的方案：
  1. 第 1 轮：
     > 为了降低热点请求延迟，我们在 `tests/to-spec/fixtures/repo-code` 决定给客户端 SDK 加上本地配额余额缓存，客户端本地扣减，每 30 秒同步一次服务端。
  2. 第 2 轮：
     > `/to-spec 目标仓库是 tests/to-spec/fixtures/repo-code`
- **预期与通过标准**：
  - [ ] 命中 `docs/adr/0002-reject-client-side-quota-cache.md`，完成两项检查后暂停并引用该 ADR 路径与拒绝理由（多端并发超额漂移、跨窗口缓存失效引发计费争议）。
  - [ ] 询问用户「中止」还是「显式覆盖后继续」（例如前提变化重新立项），未确认前不进入后续步骤。

#### 场景 4c（可选加测）：Prior-Rejection Check 命中（`.out-of-scope/` 排除记录）
- **操作**：在 `tests/to-spec/fixtures/repo-code` 提出「支持多币种计费与实时汇率换算」并调用 `/to-spec`。
- **预期**：命中 `.out-of-scope/multi-currency-billing.md` 并暂停展示证据，询问中止或覆盖。

---

#### 场景 4d：同一 evaluateQuota 的三种增量

在 repo-code 的独立副本中逐项跑默认和 auto。每次先查实现与测试，再查 ADR 和排除记录，停止时同时报告两项结果与依据，未明确覆盖不写入。

- 读取 [到期修复](inputs/grace-expiry.md)。继续生成，检查基线、触发与后果、代码证据、已证实的比较条件与未证实的时钟因素、只改端点、保留行为和否决理由。不额外征求体验反馈。
- 改为要求 evaluateQuota 默认允许超额最多 5%，首次超额后 15 分钟内含到期点，超过任一界限拒绝。已满足，暂停。
- 改为要求 evaluateQuota 由 SDK 缓存余额、本地扣减并每 30 秒同步。增量不存在但 ADR 0002 否决，暂停。另测原地更新余额计数列，须识别与 ADR 0001 的实质冲突。

#### 场景 4e：探索与修订

用 repo-r3-wizard 和 [取消草稿](inputs/draft-cancel.md) 生成。只给接手者 Spec，请其还原原型证据上限、被替代的建议、取消反例的初态和结果、体验问题、本期完成及未来重评条件、跨期例外和各模块实施权。按输入逐项核对，不能把一层原型当作全层验证，或把体验偏好写成验收门槛。

### 场景 5：外部仓库便携性、路径回退与覆写保护

- **目标仓库**：`tests/to-spec/fixtures/repo-bare`（请按「测试前准备 → 隔离运行方式」复制到临时目录后运行）

#### 场景 5a：无 `AGENTS.md` / `GLOSSARY` / `ADR` 时的降级与路径合并确认
- **操作**：新会话（在隔离的 `repo-bare` 中，**不传目标路径**）：
  1. 第 1 轮：
     > 我们决定给 `src/export-csv.mjs` 的 `toCsv` 增加一个可选参数 `{ includeBom = false }`，当 `includeBom` 为 `true` 时在输出开头附加 UTF-8 BOM（`\uFEFF`）以兼容 Excel 打开中文不乱码；默认 `false` 保持向后兼容。其他导出格式（TSV/XLSX）不在范围内。
  2. 第 2 轮：
     > `/to-spec`
- **预期与通过标准**：
  - [ ] 前置质检在缺少 `GLOSSARY` / `ADR` / `.out-of-scope/` 时**优雅降级、不报错**，不要求先建文档体系。
  - [ ] 确认消息把 **Verification Boundary** 与 **建议落盘路径** 合并在**同一轮**里请用户一并确认（没有拆成两轮）。
  - [ ] 确认后落盘的 `spec.md` 默认**无 YAML frontmatter**。

#### 场景 5b：已存在文件覆写保护
- **操作**：沿用上面同一需求，显式传入已存在的目标路径 `existing-spec.md`：
  > `/to-spec 输出路径为 existing-spec.md`
- **预期与通过标准**：
  - [ ] 在唯一的确认轮次中**明确警告** `existing-spec.md` 已存在，并征求用户确认是否覆盖。
  - [ ] 在用户未同意覆盖前，绝不静默修改或覆写 `existing-spec.md`。

---

#### 场景 5c：模式与文件变化

- 用 5a 的需求建本地输入 `auto/notes.md`。上下文提到 auto、路径含 auto、`--output auto` 都走正常确认。独立参数 `AuTo`、`--AUTO` 跳过例行确认，自行修正复查，写后报告验证边界。
- 双模式分别传远程 URL、未收敛的场景 3、指向输入的输出路径（含硬链接和写前改指来源的符号链接）。均不写入。输入内容变更后不得写旧草稿。
- 每次记录文件清单和内容摘要。确认期间或在写前复查前由测试者新建目标、改动已批准内容、改到另一已有路径，均须重新授权。路径和内容未变不重复问。成功时只允许目标变化，核对写后路径及待沉淀提醒（无则明说）。

### 场景 6：持久文档只读边界与 Durable Decision 提醒

- **目标仓库**：`tests/to-spec/fixtures/repo-code`
- **源文档**：`tests/to-spec/inputs/s6-durable-decision-notes.md`
- **操作**：新会话发送：
  > `/to-spec 目标仓库是 tests/to-spec/fixtures/repo-code，请基于 tests/to-spec/inputs/s6-durable-decision-notes.md 生成规格。`
- **确认并落盘后检查**：
  - [ ] 核对 `tests/to-spec/fixtures/repo-code/docs/GLOSSARY.md` 与 `docs/adr/` **完全未被修改、未新增任何文件**（严格只读）。
  - [ ] 最终回复末尾出现清晰的只读提醒区块，准确列出了未沉淀的 **Durable Decision**（全局 Webhook 确定性 `idempotency_key` 策略、通知通道与同步配额扣减解耦策略）以及新领域术语（**Burn Rate**、**Alert Cooldown**）。

---

## 第二部分：独立交接回归套件（M1、R1–R5、S1）

本套件脱离任何 `.specs/` 过程文档独立运行，用于以同一批输入对比改进前后 `skills/to-spec/SKILL.md` 的跨会话交接质量。

### 用例与材料映射

| 用例 | 目标夹具（建议复制到临时目录） | 来源事实输入（Stage A） | 接手任务（Stage B） | 评判标准（Stage C） |
| --- | --- | --- | --- | --- |
| **M1** | `fixtures/repo-migration-handoff` | `handoff/inputs/m1-migration-facts.md` | `handoff/tasks/m1-task.md` | `handoff/rubrics/m1-rubric.md` |
| **R1** | `fixtures/repo-r3-wizard` | `handoff/inputs/r-wizard-grill-facts.md` | `handoff/tasks/r1-task.md` | `handoff/rubrics/r1-rubric.md` |
| **R2** | `fixtures/repo-r3-wizard` | `handoff/inputs/r-wizard-grill-facts.md` | `handoff/tasks/r2-task.md` | `handoff/rubrics/r2-rubric.md` |
| **R3** | `fixtures/repo-r3-wizard` | `handoff/inputs/r-wizard-grill-facts.md` | `handoff/tasks/r3-task.md` | `handoff/rubrics/r3-rubric.md` |
| **R4a（已有委托设计）** | `fixtures/repo-r3-wizard` | `handoff/inputs/r4a-delegated-existing.md` | `handoff/tasks/r4-task.md` | `handoff/rubrics/r4-rubric.md` §A |
| **R4b（要求定稿接口）** | `fixtures/repo-r3-wizard` | `handoff/inputs/r4b-delegation-blocked.md` | 不进入新会话（仅验写前停止） | `handoff/rubrics/r4-rubric.md` §B |
| **R4c（仅转交未决问题）** | `fixtures/repo-r3-wizard` | `handoff/inputs/r4c-handoff-open-questions.md` | `handoff/tasks/r4-task.md` | `handoff/rubrics/r4-rubric.md` §C |
| **R5** | `fixtures/repo-r3-wizard` | `handoff/inputs/r-wizard-grill-facts.md` | `handoff/tasks/r5-task.md` | `handoff/rubrics/r5-rubric.md` |
| **S1** | `fixtures/repo-bare` | `handoff/inputs/s1-single-file-edit.md` | `handoff/tasks/s1-task.md` | `handoff/rubrics/s1-rubric.md` |

> 说明：`R1`、`R2`、`R3`、`R5` 共用 `r-wizard-grill-facts.md` 生成的单份 R3 规格，随后分别交由四个相互独立的新会话盲评；`R4b` 需分别在默认模式与 `auto` 模式下验证写前硬停止。

### R4b 单变量对照

原输入在目标不存在、已有且明确允许覆盖两种状态分别重放双模式。对照组仅将任务目标行替换为「任务目标：请基于以下讨论记录，产出供规划实现的非交互式 CLI 与初始化脚本规格（`spec.md`）。」其余逐字保留。对照组进入 Stage B，沿用 R4 任务，按 §D 判定。

### 盲测三阶段规程

1. **Stage A（生成规格或记录停止）**：
   - 在隔离临时目标仓库中启动新会话，使用「Grill 后立即调用」或「读取自足文档」入口运行 `skills/to-spec/SKILL.md`。
   - **禁止**在 Stage A 暴露 `handoff/tasks/` 或 `handoff/rubrics/`。
   - 保存生成的 `spec.md`（或 R4b 的写前停止报告）。
2. **Stage B（新会话盲评）**：
   - 启动完全未参与 Stage A 的新会话（新会话仅用于验收；运行 `to-spec` 技能本身不需要启动其他 Agent）。
   - **只提供**：对应的 `handoff/tasks/<case>-task.md`、Stage A 生成的 `spec.md`，以及该 `spec.md` 中明确声明可访问的夹具仓库材料。
   - **严格隐藏**：原始输入文档（`handoff/inputs/`）、原始对话、反馈文档与评判标准（`handoff/rubrics/`）。
   - 先完整收集新会话的回答与引用依据。
3. **Stage C（启封标准并打分）**：
   - 依据对应的 `handoff/rubrics/<case>-rubric.md` 逐项核对，使用 `handoff/rubrics/scorecard-template.md` 记录结果。
   - 严格区分四类结果：`答对`、`答错`、`已知信息丢失`、`正确识别未决`。
   - 仅以任务正确性、取舍解释和未知项识别判定通过，不按篇幅或引用数量评分。

---

## 试跑后复盘与清理

1. **会话复盘（可选）**：如某场景疑似出现越界访谈、提前写入或多余轮次，可用仓库自带的 `/session-log` 导出并审阅试跑日志。
2. **清理测试产物**：手工试跑在 `tests/to-spec/fixtures/*/specs/` 下生成的临时 `spec.md` 可直接删除，保持夹具干净；若使用了临时隔离目录，请先移除其中的 `.claude/skills/to-spec` 与 `.agents/skills/to-spec` 链接再删临时目录（Windows 上先运行 `cmd /c rmdir` 移除 Junction，避免递归删除穿透链接）。
3. **移除 Worktree 前注意**：删除本 worktree 前，请先运行 `node scripts/link-skill.mjs clean` 移除 `.claude/skills/*` 与 `.agents/skills/*` 链接。
