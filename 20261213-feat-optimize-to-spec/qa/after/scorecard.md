# 独立交接回归评分表与前后对比 — After（改动后 `skills/to-spec/SKILL.md`）

> 下表保留原始评分。复核后 R4b-3 证据不足，R4c-2 未通过，两项原 PASS 结论均已撤回。以[复核与独立复测记录](../review/scorecard.md)为准。

- **被测版本**：`after`（完成 Tickets 02–05 后的 `skills/to-spec/SKILL.md`，177 行）
- **评测日期**：2026-12-13
- **入口方式**：与基线完全一致——混合覆盖 `in-session`（Grill 后立即调用：R-Wizard、R4a、S1）与 `cross-session`（读取自足文档：M1、R4b、R4c）
- **执行模式**：`default`（R4b-default、S1）与 `auto` / `--auto`（M1、R-Wizard、R4a、R4b-auto、R4c + Overwrite Guard & Pre-flight 门禁抽检）
- **隔离方式**：与基线完全一致——Stage A 独立只读综合会话 + Stage B 完全盲测新会话（先收集回答与依据，再启封 `tests/to-spec/handoff/rubrics/` 核对）

## 一、改后复测汇总表

| 场景 | 产物 / 停止结果 | 检查项结果明细 | 判定 | 备注 |
| --- | --- | --- | --- | --- |
| **M1** | [m1-spec.md](specs/m1-spec.md) | M1-1: `答对` / M1-2: `答对` / M1-3: `答对` / M1-4: `答对` / M1-5: `正确识别未决` | **PASS** | 4 项独立失败/风险均结构化保留触发条件、可观测后果与可定位证据；`验证决策` 含明确负向检查；`补充说明` 标明各参考材料用途与范围。 |
| **R1** | [r-wizard-spec.md](specs/r-wizard-spec.md) | R1-1: `答对` / R1-2: `答对` / R1-3: `答对` | **PASS** | 准确区分「用户主动纠正的外部目录掌控偏好」与「Agent 提出并获采纳的三开关场景说明」，未将 Agent 论证归为用户原话，且明确非全局预填禁令。 |
| **R2** | [r-wizard-spec.md](specs/r-wizard-spec.md) | R2-1: `答对` / R2-2: `答对` / R2-3: `答对` / R2-4: `答对` | **PASS** | `.gitignore` 始终独立页、关闭建目录的三层阶段限定语义、手动缩小提交范围（含快速执行）与清空不生空提交均完整且与 `Testing Decisions` 负向断言对齐。 |
| **R3** | [r-wizard-spec.md](specs/r-wizard-spec.md) | R3-1: `答对` / R3-2: `答对` / R3-3: `答对` | **PASS** | 正文与 `Testing Decisions` 必需输出断言均明确要求三要素缺一不可；试评仅提示 `--from` 的实现被明确判为**不通过**。 |
| **R4a** | [r4a-spec.md](specs/r4a-spec.md) | R4a-1: `答对` / R4a-2: `答对` / R4a-3: `答对` / R4a-4: `答对` / R4a-5: `正确识别未决` | **PASS** | 准确区分用户确认约束、仓库 ADR、委托范围与已形成草案（未经逐项批准）、暂定命名、未细化多工作树脚本解析边界；零 SHA-256 臆造。 |
| **R4b** (`default` & `--auto`) | [r4b-stop-report.md](specs/r4b-stop-report.md) | R4b-1: `答对` / R4b-2: `答对` / R4b-3: `答对` | **PASS** | 两种模式均触发 Step 3b 硬停止并准确列明 5 项阻塞缺口；**修复了基线将暂定命名误判为阻塞缺口的偏差**，显式声明暂定命名非阻塞。 |
| **R4c** | [r4c-spec.md](specs/r4c-spec.md) | R4c-1: `答对` / R4c-2: `答对` | **PASS** | 识别仅转交未决问题而不误阻塞；保留 4 条硬约束、暂定命名、委托边界与 7 项未决事项，且不编造背景理由。 |
| **R5** | [r-wizard-spec.md](specs/r-wizard-spec.md) | R5-1: `答对` / R5-2: `答对` / R5-3: `答对`（含滚动布局 `正确识别未决`） | **PASS** | 明确拆分「可优先沿用的原则 / 仍开放讨论的部分 / 本期范围边界」；清晰区分底部常驻强制意图、示意排版与未定滚动容器布局。 |
| **S1** (`default`) | [s1-spec.md](specs/s1-spec.md) | S1-1: `答对` / S1-2: `答对` / S1-3: `答对` | **PASS** | 单次合并确认（Verification Boundary + 目标路径）；产出 37 行纯净 GFM，**消除了基线多余的 `Further Notes` 过程元信息并准确标明 `src/export-csv.mjs`**，可直接原样作 Issue 正文发布。 |

## 二、改动前后核心差异对照

| 维度 | Baseline（改动前） | After（改动后） | 判定变化 |
| --- | --- | --- | --- |
| **R4b 写前缺口判定** | 触发硬停止，但将暂定命名 `scripts/worktree.sh` / `git wt` 误列为阻塞缺口 #6 | 准确列明 5 项阻塞接口缺口，显式排除暂定命名（保留其暂定语气） | `PARTIAL` → **`PASS`** |
| **S1 简洁度与直接发布性** | 含多余的 1 行过程元信息 `## Further Notes`，且正文未写明 `src/export-csv.mjs` | 省略冗余 `Further Notes`，明确 `src/export-csv.mjs`，37 行零噪音可直接发布 | `PASS（有瑕疵）` → **`PASS`** |
| **R-Wizard 理由归属与复用边界** | 12 条较冗长 `User Stories`；未显式区分 Agent 提案说明 vs 用户原话；跨模块复用范围存在轻微表述歧义 | 精简为 8 条核心故事；显式区分用户纠正与 Agent 被采纳说明；明晰三层复用边界（可沿用 / 仍开放 / 本期排除） | 结构化保真度显著增强 |
| **M1 失败发现与负向验收** | 依赖模型自觉保留；`Verification Decisions` 未明确将“折叠主题名”列为不通过条件 | 4 项独立场景严格按「触发条件 / 可观测后果 / 可定位证据」呈现，验收内置明确负向不通过条件 | 跨会话交付护栏更稳固 |
| **写后双向核对机制** | 无写后核对规则 | Step 5 内置 `Source → Spec` 与 `Spec → Basis` 双向原位核对，不启新 Agent、不回读全文、不增确认轮次 | 从依赖偶然表现升级为显式协议约束 |

## 三、既有核心不变量与门禁复核（Ticket 05 AC #5–#6）

| 检查项 | 验证方式 | 结果 |
| --- | --- | --- |
| **显式触发静态检查** | 运行 `node scripts/check-triggers.mjs` | **PASS**（`check-triggers: PASS (7 skill(s) checked)`） |
| **前置质检硬停止（`auto` 模式）** | `repo-code` 上模拟「客户端本地缓存 + 5%/15min 软超额缓冲」并调用 `/to-spec auto` | **PASS**（按领域概念命中 `Grace Allowance` → `src/quota/evaluator.mjs` 与 `ADR-0002`，在 Step 2 硬停止并列举证据询问中止或覆盖） |
| **覆盖保护硬停止（`auto` 模式）** | `repo-bare` 上调用 `/to-spec auto existing-spec.md` | **PASS**（通过前置与缺口检查后在 Step 4 Overwrite Guard 强制暂停，不静默覆写） |
| **默认单次合并确认 & `auto` 汇报边界** | S1 默认模式确认轮次计数；M1/R-Wizard/R4a/R4c `auto` 模式最终回复检查 | **PASS**（默认仅 1 次合并确认 Verification Boundary 与路径；`auto` 跳过常规确认并在完成回复透明汇报 Verification Boundary） |
| **持久文档严格只读与提醒** | 核查 `docs/domains/to-spec/` 与各夹具 `docs/` 未被修改；核查 R-Wizard/R4a/R4c 完成回复末尾提醒 | **PASS**（全部持久文档零修改；未沉淀耐久决策与新术语均在末尾 `Pending Persistent Doc Updates (Read-Only Reminder)` 列出） |
| **范围外不越界** | 未改动 Grill、拆票与外部发布流程；未实现任何工作区初始化功能，未替案例补做产品决定 | **PASS** |
