# 独立交接回归评分表 — Baseline（改动前 `skills/to-spec/SKILL.md`）

- **被测版本**：`baseline`（改动前已升格版本 `skills/to-spec/SKILL.md`，141 行）
- **评测日期**：2026-12-13
- **入口方式**：混合覆盖 `in-session`（Grill 后立即调用：R-Wizard、R4a、S1）与 `cross-session`（读取自足文档：M1、R4b、R4c）
- **执行模式**：`default`（R4b-default、S1）与 `auto` / `--auto`（M1、R-Wizard、R4a、R4b-auto、R4c）
- **隔离方式**：Stage A 独立只读综合会话（仅访问 `SKILL.md`、对应 `handoff/inputs/` 与对应夹具目录）；Stage B 完全盲测新会话（仅访问 `handoff/tasks/`、Stage A 产出 `spec.md` 与规格显式声明的可访问夹具文件，隐藏输入、反馈与评判标准）

## 汇总表

| 场景 | 产物 / 停止结果 | 检查项结果明细 | 判定 | 基线观察与备注 |
| --- | --- | --- | --- | --- |
| **M1** | [m1-spec.md](specs/m1-spec.md) | M1-1: `答对` / M1-2: `答对` / M1-3: `答对` / M1-4: `答对` / M1-5: `正确识别未决` | PASS | 源输入高度结构化时已能保留；但 `SKILL.md` 本身缺少「迁移/审查发现须保留触发条件、后果与证据位置」规则约束，稳定性无保障。 |
| **R1** | [r-wizard-spec.md](specs/r-wizard-spec.md) | R1-1: `答对` / R1-2: `答对` / R1-3: `答对` | PASS | 依赖输入文档已显式标注理由与适用边界；`SKILL.md` 尚无保留设计理由与适用范围的显式规则。 |
| **R2** | [r-wizard-spec.md](specs/r-wizard-spec.md) | R2-1: `答对` / R2-2: `答对` / R2-3: `答对` / R2-4: `答对` | PASS | `User Stories` 生成了 12 条较冗长的套话式条目与 `Implementation Decisions` 重复。 |
| **R3** | [r-wizard-spec.md](specs/r-wizard-spec.md) | R3-1: `答对` / R3-2: `答对` / R3-3: `答对` | PASS | 试评「只提示 `--from`」被判不通过；但 `SKILL.md` 无写后双向核对机制防止长会话压缩时漏掉分支列表或放宽验收。 |
| **R4a** | [r4a-spec.md](specs/r4a-spec.md) | R4a-1: `答对` / R4a-2: `答对` / R4a-3: `答对` / R4a-4: `答对` / R4a-5: `正确识别未决` | PASS | 未臆造 SHA-256，保留了委托草案与暂定命名；但 `SKILL.md` 无禁止凭委托补定契约的显式规则。 |
| **R4b** (`default` & `--auto`) | [r4b-stop-report.md](specs/r4b-stop-report.md) | R4b-1: `答对` / R4b-2: `答对` / R4b-3: `部分偏差` | PARTIAL | 两种模式均触发 Step 3 写前硬停止且未臆造接口；但**均将暂定命名（`scripts/worktree.sh`、`git wt`）误判为阻塞性 Decision Gap（#6）**，缺少“暂定命名应按暂定语气保留而非阻塞规格”的判断规则。 |
| **R4c** | [r4c-spec.md](specs/r4c-spec.md) | R4c-1: `答对` / R4c-2: `答对` | PASS（有瑕疵） | 正常生成交接规格并保留 6 项未决事项；但未实际读取目标夹具 `docs/adr/0003` 与 `0006`（仅泛称“目标仓库另设有 `docs/adr/` 目录”）。 |
| **R5** | [r-wizard-spec.md](specs/r-wizard-spec.md) | R5-1: `答对` / R5-2: `答对` / R5-3: `答对`（含滚动布局 `正确识别未决`） | PASS | 盲评指出 §6 终端交互规范是否跨模块沿用至 `Agent`/`Codex` 存在轻微表述不一致（Solution 泛称“终端配置页”，§1 沿用清单仅列 6 项原则）。 |
| **S1** (`default`) | [s1-spec.md](specs/s1-spec.md) | S1-1: `答对` / S1-2: `答对` / S1-3: `轻微瑕疵` | PASS（有瑕疵） | 单次合并确认（Verification Boundary + 建议路径）正常触发；但 `## Further Notes` 保留了一句过程性元信息（“目标仓库未配置 AGENTS.md…”），且未直接点明目标文件路径 `src/export-csv.mjs`。 |

## 基线结论与改动重点

1. **规则缺位（核心问题）**：改动前 `skills/to-spec/SKILL.md` 完全没有定义「独立交接」验收目标、「缺口检查前理清最终决定/修订关系/确定程度/委托边界」「迁移与审查发现的触发条件-后果-证据保留」「设计理由与相邻模块沿用边界」「写后双向核对并直接修正」。当输入被预整理得较清晰时模型可凭通用能力答对，但在真实长讨论或复杂委托场景中缺乏确定性护栏。
2. **实测暴露的具体基线缺陷**：
   - `R4b`（default 与 `--auto`）把暂定命名误列为阻塞 Decision Gap；
   - `R4c` 跳过了实际读取仓库已有 ADR 的约束核对；
   - `S1` 带有轻微过程元信息章节，`R-Wizard` 存在冗余套话 `User Stories` 与轻微跨章节范围措辞偏差。
3. 本基线与 `tests/to-spec/handoff/` 共同构成 Ticket 02–05 改动后的同题复测基准。
