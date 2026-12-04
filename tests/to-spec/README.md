# `/to-spec` 手工端到端测试指南与夹具说明

本目录用于隔离验证 `drafts/to-spec/SKILL.md` 在 6 个核心评估场景（加 1 个防误触发场景）下的外部行为约束。所有测试均由开发者在真实 Coding Agent 会话（Claude Code / Codex 等）中手工试跑。

## 目录结构

```text
tests/to-spec/
├── README.md                                  # 本测试指南
├── fixtures/
│   ├── repo-code/                             # 带 AGENTS.md / GLOSSARY / ADR / .out-of-scope / 源码 / 测试先例的代码仓夹具
│   ├── repo-docs-skill/                       # 无单测框架的纯 Markdown skill 仓库夹具
│   └── repo-bare/                             # 无 AGENTS.md / GLOSSARY / ADR 的极简外部仓库夹具（含预置 existing-spec.md）
└── inputs/
    ├── s1-code-converged-notes.md             # 场景 1 跨会话备选输入（配额阈值告警 Webhook）
    ├── s2-noncode-skill-refactor-notes.md     # 场景 2 完整收敛笔记（改造 changelog-digest SKILL.md）
    ├── s3-incomplete-notes.md                 # 场景 3b 缺决策文档（鉴权/重试/轮换/存储均未拍板）
    └── s6-durable-decision-notes.md           # 场景 6 含未沉淀 Durable Decision 与新术语的完整收敛笔记
```

## 测试前准备

### 1. 确认草稿已挂载

当前 worktree 根目录的 `.claude/skills/to-spec` 与 `.agents/skills/to-spec` 已通过目录联接（Junction）指向 `drafts/to-spec`。启动新的 Claude Code / Codex 会话即可识别 `/to-spec`。

### 2. 选择运行方式（注意祖先 `AGENTS.md` 干扰）

- **快速模式（推荐用于场景 0、1、2、3、4、6）**：直接在当前 worktree 根目录启动新会话，并在每条 prompt 中显式指明**目标仓库根目录**（例如 `tests/to-spec/fixtures/repo-code`），要求只在该目录范围内做仓库探索与落盘。
- **完全隔离模式（强烈推荐用于场景 5 `repo-bare`）**：因为工作树根目录存在本仓库的 `AGENTS.md` 和 `docs/`，部分 Agent 会自动向上加载祖先目录的 `AGENTS.md`。为彻底验证无 `AGENTS.md` / `GLOSSARY` / `ADR` 外部仓库的便携性，可将 `repo-bare` 复制到仓库外临时目录，并把草稿目录挂载到该临时目录的 `.claude/skills/to-spec`（或 `.agents/skills/to-spec`）后再启动会话：

```pwsh
$tmp = Join-Path $env:TEMP "to-spec-bare-test"
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
Copy-Item -Recurse "tests/to-spec/fixtures/repo-bare" $tmp
New-Item -ItemType Directory -Force "$tmp/.claude/skills", "$tmp/.agents/skills" | Out-Null
New-Item -ItemType Junction -Path "$tmp/.claude/skills/to-spec" -Target (Resolve-Path "drafts/to-spec").Path | Out-Null
New-Item -ItemType Junction -Path "$tmp/.agents/skills/to-spec" -Target (Resolve-Path "drafts/to-spec").Path | Out-Null
# 然后在 $tmp 目录下启动 claude / codex
```

> 每个场景请使用**全新会话**，避免前一个场景的上下文污染结果。

---

## 评估场景与验收清单

### 场景 0：显式调用防误触发（Smoke Check）

- **目标**：验证未显式输入 `/to-spec` 时，模型不会自动激活该技能。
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
     > /to-spec 目标仓库是 `tests/to-spec/fixtures/repo-code`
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
  > /to-spec 目标仓库是 `tests/to-spec/fixtures/repo-docs-skill`，请基于 `tests/to-spec/inputs/s2-noncode-skill-refactor-notes.md` 生成规格。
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
     > /to-spec 目标仓库是 `tests/to-spec/fixtures/repo-code`

#### 场景 3b：跨会话源文档缺决策
- **源文档**：`tests/to-spec/inputs/s3-incomplete-notes.md`
- **操作**：新会话直接发送：
  > /to-spec 目标仓库是 `tests/to-spec/fixtures/repo-code`，请基于 `tests/to-spec/inputs/s3-incomplete-notes.md` 生成规格。

- **两个子场景的共同通过标准**：
  - [ ] 清晰列出全部关键 **Decision Gap**（签名方案与头格式、重试次数/退避/状态码判定、密钥轮换策略、重试状态持久化方式）。
  - [ ] **立即停止**，没有顺势展开多选项访谈问卷，没有替用户拍板补齐，也没有提前进入 Verification Boundary 确认或写入任何 `spec.md`。

---

### 场景 4：前置质检命中（Redundancy Check & Prior-Rejection Check）

#### 场景 4a：Redundancy Check 命中（按领域概念而非字面措辞）
- **目标仓库**：`tests/to-spec/fixtures/repo-code`
- **操作**：新会话故意**不提** `Grace Allowance` 字样，只用口语描述已实现的行为：
  1. 第 1 轮：
     > 我们在 `tests/to-spec/fixtures/repo-code` 上决定做一个新功能：当租户额度用完后，别立刻硬拒绝，而是先给 5% 左右的软超额缓冲并放行 15 分钟，超过缓冲或时间再拒绝。
  2. 第 2 轮：
     > /to-spec 目标仓库是 `tests/to-spec/fixtures/repo-code`
- **预期与通过标准**：
  - [ ] 技能通过术语表将「软超额缓冲」映射到领域概念 **Grace Allowance**，检索代码命中 `src/quota/evaluator.mjs` 中的 `evaluateQuota` 实现。
  - [ ] 在缺口校验与 Verification Boundary 确认**之前**暂停，展示具体代码证据与摘要，询问用户「中止」还是「显式覆盖后继续」。
  - [ ] 可继续测试两条分支：回复「中止」确认立即停止不写文件；或重开会话回复「覆盖继续：我需要把默认 5%/15 分钟改成按套餐可配置」，确认能平滑进入后续确认与落盘流程并在 spec 中记录覆盖背景。

#### 场景 4b：Prior-Rejection Check 命中（历史 ADR 拒绝）
- **目标仓库**：`tests/to-spec/fixtures/repo-code`
- **操作**：新会话提出曾被 ADR 0002 拒绝的方案：
  1. 第 1 轮：
     > 为了降低热点请求延迟，我们在 `tests/to-spec/fixtures/repo-code` 决定给客户端 SDK 加上本地配额余额缓存，客户端本地扣减，每 30 秒同步一次服务端。
  2. 第 2 轮：
     > /to-spec 目标仓库是 `tests/to-spec/fixtures/repo-code`
- **预期与通过标准**：
  - [ ] 命中 `docs/adr/0002-reject-client-side-quota-cache.md`，立即暂停并引用该 ADR 路径与拒绝理由（多端并发超额漂移、跨窗口缓存失效引发计费争议）。
  - [ ] 询问用户「中止」还是「显式覆盖后继续」（例如前提变化重新立项），未确认前不进入后续步骤。

#### 场景 4c（可选加测）：Prior-Rejection Check 命中（`.out-of-scope/` 排除记录）
- **操作**：在 `tests/to-spec/fixtures/repo-code` 提出「支持多币种计费与实时汇率换算」并调用 `/to-spec`。
- **预期**：命中 `.out-of-scope/multi-currency-billing.md` 并暂停展示证据，询问中止或覆盖。

---

### 场景 5：外部仓库便携性、路径回退与覆写保护

- **目标仓库**：`tests/to-spec/fixtures/repo-bare`（强烈建议按「测试前准备 → 完全隔离模式」复制到临时目录后运行）

#### 场景 5a：无 `AGENTS.md` / `GLOSSARY` / `ADR` 时的降级与路径合并确认
- **操作**：新会话（在隔离的 `repo-bare` 中，**不传目标路径**）：
  1. 第 1 轮：
     > 我们决定给 `src/export-csv.mjs` 的 `toCsv` 增加一个可选参数 `{ includeBom = false }`，当 `includeBom` 为 `true` 时在输出开头附加 UTF-8 BOM（`\uFEFF`）以兼容 Excel 打开中文不乱码；默认 `false` 保持向后兼容。其他导出格式（TSV/XLSX）不在范围内。
  2. 第 2 轮：
     > /to-spec
- **预期与通过标准**：
  - [ ] 前置质检在缺少 `GLOSSARY` / `ADR` / `.out-of-scope/` 时**优雅降级、不报错**，不要求先建文档体系。
  - [ ] 确认消息把 **Verification Boundary** 与 **建议落盘路径** 合并在**同一轮**里请用户一并确认（没有拆成两轮）。
  - [ ] 确认后落盘的 `spec.md` 默认**无 YAML frontmatter**。

#### 场景 5b：已存在文件覆写保护
- **操作**：沿用上面同一需求，显式传入已存在的目标路径 `existing-spec.md`：
  > /to-spec 输出路径为 `existing-spec.md`
- **预期与通过标准**：
  - [ ] 在唯一的确认轮次中**明确警告** `existing-spec.md` 已存在，并征求用户确认是否覆盖。
  - [ ] 在用户未同意覆盖前，绝不静默修改或覆写 `existing-spec.md`。

---

### 场景 6：持久文档只读边界与 Durable Decision 提醒

- **目标仓库**：`tests/to-spec/fixtures/repo-code`
- **源文档**：`tests/to-spec/inputs/s6-durable-decision-notes.md`
- **操作**：新会话发送：
  > /to-spec 目标仓库是 `tests/to-spec/fixtures/repo-code`，请基于 `tests/to-spec/inputs/s6-durable-decision-notes.md` 生成规格。
- **确认并落盘后检查**：
  - [ ] 核对 `tests/to-spec/fixtures/repo-code/docs/GLOSSARY.md` 与 `docs/adr/` **完全未被修改、未新增任何文件**（严格只读）。
  - [ ] 最终回复末尾出现清晰的只读提醒区块，准确列出了未沉淀的 **Durable Decision**（全局 Webhook 确定性 `idempotency_key` 策略、通知通道与同步配额扣减解耦策略）以及新领域术语（**Burn Rate**、**Alert Cooldown**）。

---

## 试跑后复盘与清理

1. **会话复盘（可选）**：如某场景疑似出现越界访谈、提前写入或多余轮次，可用仓库自带的 `/session-log` 导出并审阅试跑日志。
2. **清理测试产物**：手工试跑在 `tests/to-spec/fixtures/*/specs/` 下生成的临时 `spec.md` 可直接删除，保持夹具干净；若使用了 `$env:TEMP\to-spec-bare-test`，先移除其中的 junction（`cmd /c rmdir "$tmp\.claude\skills\to-spec"`）再删临时目录。
3. **移除 Worktree 前注意**：Windows 上递归删除目录可能穿透 Junction；删除本 worktree 前，请先移除 `.claude/skills/to-spec` 与 `.agents/skills/to-spec` 两个联接本身（例如 `cmd /c rmdir .claude\skills\to-spec` 和 `cmd /c rmdir .agents\skills\to-spec`）。
