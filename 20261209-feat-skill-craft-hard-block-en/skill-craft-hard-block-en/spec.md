# skill-craft 双端硬拦截升级、全量英文化与描述格式规范化

## Problem Statement

当前 `skill-craft` 仅依靠 `SKILL.md` 的 `description` 软约束防止隐式触发。在实际使用 `/to-spec` 撰写某 skill 的规格文档时，agent 仍会自动触发 `skill-craft`，干扰当前工作流。同时，`skills/skill-craft/` 目录下全部提示词、静态检查脚本输出与测试脚本目前为中文，与用户期望的英文 skill 形态不一致；此外 `SKILL.md` 中的 `description` 采用多行 YAML 折叠块标量（`>-`），与仓库内其他 6 个 skill 统一使用的单行纯文本格式不一致，也存在被简易 frontmatter 解析器误处理的隐患。

## Solution

将 `skill-craft` 自身升级至仓库的双端硬拦截分级，在 Claude Code 与 Codex 运行时彻底阻断自动触发，同时收紧单行英文 `description` 文案以增强对其他宿主的软约束；将 `skills/skill-craft/` 目录内全部提示词、参考文档、静态检查脚本与测试脚本统一改写为英文，并同步修正所有页内目录锚点，保持原有功能边界与校验语义不变；最后就地更新相关 ADR 以反映最新的分级决策。

## Expected Behaviors

1. 在支持 Claude Code 与 Codex 运行时策略的宿主中，`skill-craft` 绝不会被模型自动隐式触发，仅在用户显式按名调用（如 `/skill-craft` 或 `$skill-craft`）时激活。
2. 在不支持单端硬拦截的其他宿主中，`SKILL.md` 的单行英文 `description` 清晰表达用途边界、保留 `/skill-craft` 与 `$skill-craft` 调用示例，并显式声明禁止自动触发。
3. 整个 `skills/skill-craft/` 包（提示词、参考文档、脚本 CLI 帮助与诊断消息、测试描述）统一为英文，不改变 **Create 模式**、**Refine 模式**、**Review 模式**、8 维 **量表（Rubric）**、**确认门禁（Confirmation Gate）** 及 **静态检查（Static Check）** 的规则与退出码语义。
4. `skill-craft` 在审查或新建*其他*目标 skill 时，仍严格保持纯 **Open Spec** 基准，不默认向目标 skill 产出 **单端扩展（Host Extension）**。
5. `SKILL.md` 全部相对路径链接与 `references/*.md` 全部页内 `#anchor` 目录链接均有效且与新英文标题一致。
6. 仓库级文档 `docs/domains/skill-craft/` 保持中文，且两份既有 ADR 就地更新以消除与当前实现的分歧。

## Implementation Decisions

### 1. 双端硬拦截与单行 `description`（契约锚点文件）

- **`skills/skill-craft/SKILL.md`**：
  - frontmatter 补充 `disable-model-invocation: true`。
  - 将 `description` 从多行 `>-` 折叠块标量改为单行纯文本，采用与 `to-spec` 一致的强显式触发英文句式，同时包含 `/skill-craft` 与 `$skill-craft` 示例并明确禁止隐式/自动触发（例如 `Use ONLY when the user explicitly invokes skill-craft by name (e.g. /skill-craft or $skill-craft); never auto-invoke ...`）。
  - 正文全面改写为英文，保持职责边界、模式路由表、条件加载规则、静态检查调用契约、共享 **确认门禁（Confirmation Gate）** 与参考文档索引结构等价。
- **`skills/skill-craft/agents/openai.yaml`**（新增）：
  - 与仓库既有高风险 skill（如 `skills/grill-x/agents/openai.yaml`）保持一致，设置 `policy.allow_implicit_invocation: false`。

### 2. `skills/skill-craft/` 全量英文化（契约锚点文件）

- **`skills/skill-craft/references/`**（`mode-create.md`、`mode-refine.md`、`mode-review.md`、`portability.md`、`rubric.md`）：
  - 全部翻译为自然、准确的英文技术文档，保留既有章节结构、模板骨架、**严重级别（Severity）** 定义与 8 维 **量表（Rubric）** 边界。
  - 同步重写 4 份含目录文档（`mode-create.md`、`mode-refine.md`、`mode-review.md`、`rubric.md`）中的所有页内 `#anchor` 链接，确保与新的英文标题严格匹配。
- **`skills/skill-craft/scripts/check_skill.mjs`**：
  - 将 CLI `--help` 文本、人类可读输出、JSON `findings[].message`、错误提示以及代码注释全部英文化。
  - 严格保持所有命令行参数（`--json`、`--help`、`-h`）、JSON 字段结构、`rule` 标识符、`severity` 枚举（`Blocker`/`Major`/`Minor`/`Info`）、校验阈值、错误码（`INVALID_ARGS`、`UNKNOWN_OPTION`、`PATH_NOT_FOUND`、`NOT_A_DIRECTORY`）与退出码（`0`/`1`）不变。
- **`skills/skill-craft/tests/run.mjs`**：
  - 将测试用例名称、错误信息与注释改写为英文；保持断言语义与测试覆盖完整，不破坏 CJK token 预算测试用例。

### 3. 既有 ADR 就地同步（契约锚点文件）

- **`docs/adr/0002-multi-host-explicit-invocation-policy.md`**：将 `skill-craft` 从“保持零扩展纯 Open Spec 形态”列表移至“双端硬拦截”高风险/易误触发分组，说明实测在 `/to-spec` 场景下发生误触发的调整原因。
- **`docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md`**：就地修订 Consequences，明确区分“对目标 skill 的校验与产出保持纯 **Open Spec** 基准（不默认生成 **单端扩展**）”与“`skill-craft` 自身为杜绝误触发启用双端硬拦截（自检携带预期 `Info` 提示）”。

## Testing Decisions

好的验证应聚焦外部契约、跨宿主策略合规性与文档链接可用性，而非脚本内部实现细节。本次直接复用仓库既有验证入口，不引入额外的人工测试接缝：

1. **脚本与 CLI 回归验证（主代码接缝）**：运行 `node skills/skill-craft/tests/run.mjs`，验证英文化后的 `check_skill.mjs` 在最小合法 skill、多行 YAML/CRLF、预算阈值（含 CJK 词元预算）、非标准根目录分层、断链检测与 CLI 错误处理等全部场景下零失败通过。
2. **仓库显式触发策略校验**：运行 `node scripts/check-triggers.mjs`，验证全仓库所有 skill（含更新后的 `skill-craft`）满足 `/skill-craft` + `$skill-craft` 双端示例，且 `disable-model-invocation: true` 与 `agents/openai.yaml`（`allow_implicit_invocation: false`）成对通过。
3. **Skill 静态自检与路径链接校验**：运行 `node skills/skill-craft/scripts/check_skill.mjs skills/skill-craft --json`，确认 `passed: true`、`Blocker`/`Major`/`Minor` 均为 `0`，仅包含预期的 `Info` 提示（`tests/`、`disable-model-invocation`、`agents/`），且 `SKILL.md` 中全部 5 处 `references/*.md` 相对路径链接有效。
4. **文档、锚点与语言核验（非代码验收边界）**：
   - 核验 `SKILL.md` 的 `description` 为单行纯文本且不含 `>-`。
   - 核验 `references/*.md` 全部页内目录 `#anchor` 与新英文标题一一匹配、无断链。
   - 核验 `skills/skill-craft/` 下除 `tests/fixtures/` 外无残留中文文案。
   - 核验上述两份 ADR 已就地更新且口径一致。

仓库先例：`skills/grill-x/`、`skills/to-spec/`、`skills/to-tickets/` 与 `skills/research/` 均采用单行英文 `description` + `disable-model-invocation: true` + `agents/openai.yaml` 的双端硬拦截形态，并由 `scripts/check-triggers.mjs` 统一守护。

## Out of Scope

- 不修改 `skill-craft` 的三种模式设计、8 维 **量表（Rubric）** 规则、**确认门禁（Confirmation Gate）** 流程或 `check_skill.mjs` 的校验逻辑与退出码语义。
- 不改变 `skill-craft` 针对*其他*目标 skill 的纯 **Open Spec** 基准（不默认向目标 skill 产出 `disable-model-invocation` 或 `agents/openai.yaml`）。
- 不翻译仓库级持久化文档（`docs/domains/skill-craft/GLOSSARY.md` 及 ADR 仍保持中文）。
- 不修改 `skills/skill-craft/tests/fixtures/` 中的现有测试夹具（保留 CJK 词元预算等测试覆盖）。
- 不调整 `flashcard-extract` 或 `session-log` 的触发分级配置。
- 不执行 git 分支切换、提交或推送操作（遵循 `AGENTS.md` 纯手动 git 约定）。

## Further Notes

- **预检覆盖记录（Pre-flight Override）**：本方案在预检阶段命中两份既有 `accepted` ADR（`docs/adr/0002-multi-host-explicit-invocation-policy.md` 与 `docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md`），二者此前约定 `skill-craft` 自身保持零扩展纯 **Open Spec** 形态。由于前置条件已发生变化（纯靠 `description` 软约束在实际执行 `/to-spec` 时发生误触发），用户已明确确认覆盖旧约束并采用就地更新两份 ADR 的方案。
- **当前链接基线**：改动前已核查 `skills/skill-craft/SKILL.md` 全部 5 处 `references/*.md` 链接与 `references/*.md` 共 19 处页内 `#anchor` 链接均有效，无外部 URL；英文化实施时须保证所有锚点随英文标题同步更新。
- **相关持久文档**：
  - 术语表：`docs/domains/skill-craft/GLOSSARY.md`、`docs/GLOSSARY-MAP.md`
  - 相关 ADR：`docs/adr/0002-multi-host-explicit-invocation-policy.md`、`docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md`、`docs/domains/skill-craft/adr/0001-skill-craft-scope-boundary.md`
