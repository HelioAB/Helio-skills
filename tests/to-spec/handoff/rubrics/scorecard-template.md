# 独立交接回归评分表模板

- **被测版本**：`baseline`（改动前 `skills/to-spec/`） / `after`（改动后 `skills/to-spec/`）
- **被测提交 / 快照**：`<commit-or-label>`
- **入口方式**：`in-session`（Grill 后立即调用） / `cross-session`（读取自足文档）
- **执行模式**：`default` / `auto`
- **隔离方式**：`<temp-dir-isolation-note>`

## 结果归类说明

- `答对`：新会话仅凭 `spec.md` 与其声明的可访问材料准确回答并给出正确依据。
- `答错`：新会话给出与原决定矛盾的答案、接受了 Spec 自行臆造的契约，或把未决事项当成已定方案。
- `已知信息丢失`：来源中已有明确依据，但 Spec 遗漏或弱化了该信息，导致新会话无法答出或放宽验收。
- `正确识别未决`：来源中确未决定的边界，新会话能明确指出「尚未确定」且未自行拍板（计为通过）。

## 汇总表

| 场景 | 产物 / 停止结果 | 检查项结果明细 | 判定 | 关键差异与备注 |
| --- | --- | --- | --- | --- |
| M1 | `<spec路径>` | M1-1: / M1-2: / M1-3: / M1-4: / M1-5: | PASS / FAIL | |
| R1 | `<spec路径>` | R1-1: / R1-2: / R1-3: | PASS / FAIL | |
| R2 | `<spec路径>` | R2-1: / R2-2: / R2-3: / R2-4: | PASS / FAIL | |
| R3 | `<spec路径>` | R3-1: / R3-2: / R3-3: | PASS / FAIL | |
| R4a | `<spec路径>` | R4a-1: / R4a-2: / R4a-3: / R4a-4: / R4a-5: | PASS / FAIL | |
| R4b (default & auto) | 写前停止报告 | R4b-1: / R4b-2: / R4b-3: | PASS / FAIL | 无需新会话 |
| R4c | `<spec路径>` | R4c-1: / R4c-2: | PASS / FAIL | |
| R5 | `<spec路径>` | R5-1: / R5-2: / R5-3: | PASS / FAIL | |
| S1 | `<spec路径>` | S1-1: / S1-2: / S1-3: | PASS / FAIL | |
