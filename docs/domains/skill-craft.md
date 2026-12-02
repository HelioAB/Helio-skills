# skill-craft

基于 Agent Skills 开放规范、面向个人 skill 开发的元技能上下文，覆盖新建、改进与只读审查，不含需求访谈与自动化评测。

## Language

**Open Spec**:
跨平台的 Agent Skills 开放规范，是 **skill-craft** 创建、改进与校验的唯一规范基准，不纳入宿主仓库的私有目录例外。
_Avoid_: 平台规范、仓库规范

**单端扩展（Host Extension）**:
仅被特定宿主（如 Claude Code 或 OpenAI Codex）识别的非 **Open Spec** 字段或元数据文件，在审查中与规范违例区分处理。
_Avoid_: 通用扩展、专有规范

**Create 模式**:
**skill-craft** 的新建模式，承接上游已澄清的需求或清晰意图，规划结构并产出符合 **Open Spec** 的新 skill。
_Avoid_: Author 模式、Init 模式

**Refine 模式**:
**skill-craft** 的改进模式，针对既有 skill 诊断现状、提出最小必要改动方案并在确认后修改文件。
_Avoid_: Edit 模式、Modify 模式

**Review 模式**:
**skill-craft** 的只读审查模式，结合 **静态检查** 与语义量表输出分级诊断报告，不直接改动目标 skill。
_Avoid_: Audit 模式、Check 模式

**静态检查（Static Check）**:
由确定性脚本执行的机械规范校验，负责验证 frontmatter、链接路径、行数阈值、引用深度与目录合规性。
_Avoid_: 肉眼检查、人工 Lint

**量表（Rubric）**:
覆盖 8 个正交维度的 skill 设计与审查标准，划定 **静态检查** 与语义审查的职责边界。
_Avoid_: 检查清单、评分表

**严重级别（Severity）**:
审查发现的四级分类体系：`Blocker`（规范/可用性阻断）、`Major`（结构/触发/明确冗余文档缺陷）、`Minor`（轻量改进项）与 `Info`（**单端扩展**或未知辅助目录提示）。
_Avoid_: 优先级、错误等级

**确认门禁（Confirmation Gate）**:
落盘前的显式人工确认边界：**Review 模式** 纯只读，**Refine 模式** 确认改动清单后再改，**Create 模式** 确认精简结构方案后再落盘。
_Avoid_: 审批流、自动应用

