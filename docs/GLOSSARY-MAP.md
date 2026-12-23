# Glossary Map

## Contexts

- [grill-x](./domains/grill-x/GLOSSARY.md) 围绕当前目标澄清关键未知，收敛决策并按需交接共识。

- [session-log](./domains/session-log/GLOSSARY.md): 多 coding agent 会话日志的只读解析与按需消费上下文，将不同宿主记录的原始日志归一化为统一视图与导出包
- [skill-craft](./domains/skill-craft/GLOSSARY.md): 基于 Agent Skills 开放规范完成个人 skill 开发、改进与只读审查的元技能。
- [to-spec](./domains/to-spec/GLOSSARY.md): 将已收敛的讨论或自足文档综合为本地阶段性规格文档（Spec）的纯转换技能
- [To Tickets](./domains/to-tickets/GLOSSARY.md): breaks local plans, specs, or conversations into dependency-ordered vertical-slice tickets
- [implement](./domains/implement/GLOSSARY.md) 保留为草稿，当前[直接执行工单](./adr/0008-direct-ticket-execution.md)。
- [Review](./domains/review/GLOSSARY.md) 在真人试用前独立验收本轮交付成果。
- [research](./domains/research/GLOSSARY.md): 双模式个人调研技能，默认后台轻量查证、手动触发前台深度报告，零脚本与专用 API 依赖
- [init-doc-lifecycle](./domains/init-doc-lifecycle/GLOSSARY.md): 围绕个人文档三件套约定工作的上下文，负责三层目录的创建、阶段产物的归档与可选的门禁加固
- [skills-wizard](./domains/skills-wizard/GLOSSARY.md): 跨平台（macOS / Windows / Linux）交互式分发向导上下文，基于集中分类清单将本地 skill 链接或复制到目标项目与宿主目录

## Relationships

- **Orchestrator ↔ Review** Orchestrator 提供[独立上下文](./adr/0011-independent-review-context.md)。Review 依据 Spec 或其他明确承诺，返回逐项验收结论和证据，按需追溯到足以判断问题去向。Orchestrator 在授权内协调补修或重新规划，有 Spec 时统一更新[交付进度](./adr/0009-spec-delivery-progress.md)。

- **to-spec → to-tickets** 由 `to-spec` 在 Spec 中保留交付承诺、反馈目标和推进条件，验收条件同时记录交付进度。按 Spec 拆票时，`to-tickets` 对照验收条件、已落地成果和用户决定界定本轮工作，核实工程依赖并安排实现顺序。

- **to-tickets → 工单执行者** 由 `to-tickets` 交接当前 Round 的工单和记录依赖的工单索引。Orchestrator 依据索引调度 Worker，Worker 直接读取工单，自行选择策略并遵守工单要求的验证顺序。按 Spec 交付时，Orchestrator 在收尾时更新[交付进度](./adr/0009-spec-delivery-progress.md)并提示剩余承诺。

- **grill-x → skill-craft**: `grill-x` 负责上游需求澄清与决策收敛；`skill-craft` 承接已澄清的输入，负责 skill 工程化编写、改进与审查。
- **skill-craft → session-log**: `skill-craft` 负责静态检查与规范审查，不含自动化评测框架；真实运行后的会话回放与行为复盘交由 `session-log` 处理。
- **grill-x → to-spec** 由 `grill-x` 收敛决策，按需提供交接文档，在 docs 模式下维护术语和获批的 ADR。`to-spec` 可从当前对话或自足的本地材料综合出 `spec.md`，只读使用持久文档。
- **init-doc-lifecycle** 仅要求目标项目已有 Git 仓库，无须安装或使用特定的初始化工具。
- **skill-craft → skills-wizard**: `skill-craft` 保障各 `skills/*/SKILL.md` 遵循 Agent Skills Open Spec；`skills-wizard` 通过根目录 `catalog.json` 外部维护分类与分发，不向 `SKILL.md` 注入非标分类字段
