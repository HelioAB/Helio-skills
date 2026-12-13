# 修复 skill-craft 的发现干扰和校验偏差

2026-12-13 · 方案草案 · 基线为本地 main 的 `1beb96b`

## 背景与范围

用 skill-creator 审查 skill-craft 时，内置回归测试 14 项全部通过，自检得到 0 Blocker、0 Major、0 Minor 和 4 Info。四条提示来自本机的 .DS_Store、agents/、tests/ 和 disable-model-invocation。补充样例和本次会话的技能清单暴露了以下问题。前三项已复现，第四项是指令层面的风险，未执行有外部副作用的操作。

保留 Create、Refine、Review 三种模式、路径默认只读审查、按需加载和用户确认范围。遵循 [职责边界 ADR](../../docs/domains/skill-craft/adr/0001-skill-craft-scope-boundary.md) 和 [Open Spec 基线 ADR](../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)。本轮只记录方案，尚未修改实现。

## 1. 避免把测试夹具注册为技能

**现象**　[测试入口](../../skills/skill-craft/tests/run.mjs) 使用包含真实 SKILL.md 的夹具。技能目录通过 .agents/skills/skill-craft 挂载后，本次 Codex 会话的可用技能清单出现了六个夹具名。

- claude-reserved-and-desc、desc-too-long、disclosure-violations
- links-and-fences、valid-minimal、valid-multiline-yaml

**建议**　优先把夹具中的 SKILL.md 改为 SKILL.md.fixture。测试时在挂载目录外创建独立临时目录，复制夹具树并还原文件名，保留父目录名、相对引用及故意缺失文件的用例，结束时清理。这样可以保留[测试说明](../../tests/skill-craft/README.md)约定的随包回归能力。若决定放弃随包测试，可将测试入口和夹具整体迁至 tests/skill-craft/ 下的独立子目录，避免覆盖已有同名夹具。两种路径都应修正测试说明里过时的 drafts/ 路径。

**验收**　挂载目录下只有入口一个 SKILL.md。测试运行期间也不出现额外入口。新开 Codex 会话确认六个夹具消失，显式调用 skill-craft 仍可用。原 14 项覆盖的行为继续有测试，涉及第 3 节的预期按新规则调整。

## 2. 防止错误的 YAML 获得通过结论

[检查器](../../skills/skill-craft/scripts/check_skill.mjs) 的 parseInlineScalar 将未加引号的普通值直接交给 coercePlainScalar。以下内容保存为 demo/SKILL.md 时，检查器返回 0 条发现，PyYAML 在第 3 行报错。入口与 rubric 又要求模型信任机械检查，导致后续审查很难发现该错误。

```markdown
---
name: demo
description: Use when: writing reports
---

Summarize each report.
```

**建议**　优先评估成熟的 YAML 解析器，确认随包分发方式、许可证以及脱离仓库后能否直接运行。保留 frontmatter 边界定位、行号和现有 CLI 契约。若保留零依赖实现，应明确支持范围，拒绝已知错误，对无法判定的语法返回可操作的诊断，避免给出已验证通过的结论。入口和 rubric 应同步说明如何处理未完成的校验。

**验收**　上述样例产生 Blocker，定位到第 3 行，退出码为 1。将整段描述加引号后通过。补测 URL、块标量、注释和 CRLF，避免简单按冒号切分。单独复制 skill-craft 到临时目录后也能运行检查。

## 3. 区分规范要求、宿主兼容性和工程建议

[Agent Skills 规范](https://agentskills.io/specification) 要求 metadata 是字符串到字符串的映射，allowed-tools 是空格分隔的字符串。当前脚本未充分验证这两项，同时把部分额外限制提升为 Major。[创建指引](../../skills/skill-craft/references/mode-create.md) 与 [评审标准](../../skills/skill-craft/references/rubric.md) 也沿用了这些限制。

| 输入 | 审查时的结果 | 推荐验收结果 |
| --- | --- | --- |
| 同名目录中的 claude-notes，描述含 `reports < 500 words` | 保留字和尖括号各报一次 Major | 两者均不作为通用规范违规。有明确宿主依据时可报 Info |
| 同时含 `metadata: wrong` 和 `allowed-tools: [Read, Write]` | 0 条发现 | 分别指出字段类型错误，建议各报 Major |
| `metadata: {version: "1"}` 和 `allowed-tools: Read Write` | 正向对照，待加入回归 | 不报类型错误 |

**建议**　为每条规则标明依据，区分 Open Spec、宿主兼容性与工程建议。同步更新脚本、创建指引、评审标准、兼容性说明及回归预期。对 metadata 的键和值也做类型校验。工程建议可保留原有严重度，但应解释实际影响，避免声称规范禁止。分别测试每个字段，防止一个错误掩盖另一个。

**兼容性**　本地 skill-creator 的 quick_validate.py 拒绝 disable-model-invocation。按已有 ADR 保留 skill-craft 自身的双端显式调用策略，已知扩展仍报 Info。检查器仍以是否存在 Blocker 决定校验退出码，报告需展示非阻断发现。

## 4. 限定脚本验证的副作用

[创建](../../skills/skill-craft/references/mode-create.md)、[改进](../../skills/skill-craft/references/mode-refine.md)和[审查后修复](../../skills/skill-craft/references/mode-review.md)均要求实际运行脚本。若主流程会发布内容、发送通知或删除真实数据，用户同意修改文件并不代表授权执行这些操作。

**建议**　在入口统一说明验证前先判断副作用。普通本地脚本使用隔离样本运行。涉及外部变更时优先使用可靠的 dry-run、模拟服务或临时资源。仅在已有授权覆盖相应目标和操作时执行真实变更。无法安全验证时，继续完成其余检查并报告未覆盖项，避免重复尝试可能已生效的操作。

**验收**　用本地转换和模拟发布两个场景分别验证。前者产出可检查的临时结果，后者在仅获编辑授权时不触发真实发布，报告清楚列出模拟范围和未验证行为。纯 Review 不修改目标。

## 次要改进

- 合并 [SKILL.md](../../skills/skill-craft/SKILL.md) 的路由表与重复索引，保留 portability.md 的条件加载规则。
- 创建目标含糊且 grill-x 不可用时，列出影响方案的关键问题，允许用户直接补充背景。
- 自检若重复出现同一问题且无新证据，或修复将超出授权范围，停止重试并报告原因。
- 将单层引用和超过 100 行设置目录的要求标为工程建议，依据可发现性和阅读成本解释例外。

## 回归入口

从修复 worktree 的 tests/skill-craft/ 运行以下命令。第一条沿用随包测试方案。新增样例放在隔离目录内，逐项核对规则、级别、行号及退出码。

```sh
node ../../skills/skill-craft/tests/run.mjs
node ../../skills/skill-craft/scripts/check_skill.mjs ../../skills/skill-craft --json
```

自身检查应保持 Blocker、Major、Minor 均为零。Info 逐项核对来源，避免将本机 .DS_Store 的存在写入固定断言。
