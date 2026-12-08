---
name: skill-craft
description: >-
  基于 Agent Skills Open Spec 执行个人 skill 的新建（create）、改进（refine）与只读审查（review）。
  仅在用户显式按名调用 skill-craft（如 /skill-craft 或 $skill-craft）时使用；不负责多轮需求澄清（交由 grill-x），不处理普通代码审查或常规文档编辑。
---

# skill-craft

面向个人 skill 开发的元技能，以纯 **Open Spec**（Agent Skills 开放规范）为唯一规范基准，提供高信噪比的结构校验与语义指导。

## 职责边界与核心约束

- **纯 Open Spec 基准**：始终以跨平台 **Open Spec** 校验与产出 skill，不读取宿主仓库 `AGENTS.md` 为私有目录开设白名单，不默认产出 **单端扩展** 元数据。
- **不越界**：不开展多轮业务需求访谈（需求收敛由 `grill-x` 负责），不内置重型自动化评测流水线、盲评对比或自动描述优化循环（实测复盘由 `session-log` 负责），不维护脚手架初始化脚本。
- **统一路径规范**：所有文档引用与脚本路径统一使用正斜杠 `/`，禁止 Windows 反斜杠。

## 模式路由

按用户输入意图路由至对应模式（调用前缀随宿主而定，如 `/` 或 `$`），并仅按需加载对应一层深度参考文档：

| 输入形态 | 路由目标 | 必读参考文档 |
| :--- | :--- | :--- |
| `review <path>` 或“审查/检查/体检 `<path>`” | **Review 模式**（只读） | [references/mode-review.md](references/mode-review.md)、[references/rubric.md](references/rubric.md) |
| `refine <path> [要求]` 或“改进/重构/精简 `<path>`” | **Refine 模式** | [references/mode-refine.md](references/mode-refine.md)、[references/rubric.md](references/rubric.md) |
| `create <目标/规格>` 或“新建/开发 `<skill>`” | **Create 模式** | [references/mode-create.md](references/mode-create.md)、[references/rubric.md](references/rubric.md) |
| `<path>`（仅提供路径，无明确动作词） | 默认进入只读 **Review 模式** | 同 Review 模式 |

### 条件加载规则

- 仅当目标 skill 或当前讨论涉及 **单端扩展**（Claude Code frontmatter 扩展字段或 OpenAI Codex `agents/openai.yaml`）时，额外读取 [references/portability.md](references/portability.md)；未涉及时不加载，节约上下文预算。

## 静态检查调用契约

进入涉及既有 skill 的工作流时，先**直接执行**确定性 **静态检查** 脚本 `scripts/check_skill.mjs`，不要用肉眼重复数行数、检查 YAML 或人工遍历断链，也无需为运行脚本而先通读其源码：

```bash
node <skill-craft-dir>/scripts/check_skill.mjs <target-skill-dir> --json
```

- 将 `<skill-craft-dir>` 替换为本 skill 所在目录；支持 `--json`（供结构化汇总）与 `--help`（查看完整用法）。
- 退出码语义：`0` 表示无 `Blocker`（仍可能存在 `Major`/`Minor`/`Info`）；`1` 表示存在 `Blocker` 或参数/路径非法。
- 脚本负责客观指标与机械规则，模型基于脚本结果与 **量表** 聚焦语义判断。

## 共享确认门禁（Confirmation Gate）

写盘前严格遵守对应模式的人工确认边界，禁止静默修改或越权落盘：

- **Review 模式**：严格纯只读，仅输出结构化分级诊断报告；仅当用户在同一会话中明确点名采纳具体条目后，才在确认范围内实施衔接修复并复跑 **静态检查**。
- **Refine 模式**：先呈现最小必要改动清单与理由，经用户确认后再实施修改与回归对比。
- **Create 模式**：先呈现精简结构方案（含显式建议路径），经用户确认后再落盘并自检。

## 参考文档索引与读取时机

- [references/mode-review.md](references/mode-review.md)：进入 **Review 模式**（或仅传入目标路径的默认入口）时读取，包含纯只读审查流程、报告模板、按需触发样例与同会话衔接修复规则。
- [references/mode-refine.md](references/mode-refine.md)：进入 **Refine 模式** 时读取，包含基线 **静态检查**、定向根因诊断、最小必要改动清单 **确认门禁**、受控实施与回归对比模板。
- [references/mode-create.md](references/mode-create.md)：进入 **Create 模式** 时读取，包含与 `grill-x` 的三档衔接护栏、精简结构方案 **确认门禁**、按需触发样例、纯 **Open Spec** 落盘与静态自检流程。
- [references/rubric.md](references/rubric.md)：执行审查或设计质量判断时读取，定义 8 个正交维度、**静态检查**与语义审查分工、四级 **严重级别**、收益门槛与克制原则。
- [references/portability.md](references/portability.md)：仅在检测到或讨论 Claude Code / OpenAI Codex **单端扩展** 时按需读取，提供跨平台兼容性口径。
