# Glossary Map

## Contexts

- [session-log](./domains/session-log/GLOSSARY.md): 多 coding agent 会话日志的只读解析与按需消费上下文，将不同宿主记录的原始日志归一化为统一视图与导出包
- [skill-craft](./domains/skill-craft/GLOSSARY.md): 基于 Agent Skills 开放规范完成个人 skill 开发、改进与只读审查的元技能。
- [to-spec](./domains/to-spec/GLOSSARY.md): 将已收敛的讨论或自足文档综合为本地阶段性规格文档（Spec）的纯转换技能
- [To Tickets](./domains/to-tickets/GLOSSARY.md): breaks local plans, specs, or conversations into dependency-ordered vertical-slice tickets
- [research](./domains/research/GLOSSARY.md): 双模式个人调研技能，默认后台轻量查证、手动触发前台深度报告，零脚本与专用 API 依赖
- [init-agent-workspace](./domains/init-agent-workspace/GLOSSARY.md): 一次运行建好 Agent 前置环境与 Git 环境的通用、幂等、纯本地初始化上下文，不含任何项目个性化的约定
- [init-doc-lifecycle](./domains/init-doc-lifecycle/GLOSSARY.md): 围绕个人文档三件套约定工作的上下文，负责三层目录的创建、阶段产物的归档与可选的门禁加固


## Relationships

- **grill-x → skill-craft**: `grill-x` 负责上游需求澄清与决策收敛；`skill-craft` 承接已澄清的输入，负责 skill 工程化编写、改进与审查。
- **skill-craft → session-log**: `skill-craft` 负责静态检查与规范审查，不含自动化评测框架；真实运行后的会话回放与行为复盘交由 `session-log` 处理。
- **grill-x → to-spec**: `grill-x` 在访谈中收敛决策并将持久术语与决策落入 GLOSSARY/ADR；`to-spec` 读取已收敛上下文与持久文档，只读消费并产出本地 `spec.md`
- **init-agent-workspace → init-doc-lifecycle**: 前者建好 Git 环境；后者单向依赖该结果，不是已初始化的 Git 仓库时拒绝运行并提示先运行前者。前者对后者零感知。
