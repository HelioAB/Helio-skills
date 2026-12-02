# Glossary Map

## Contexts

- [skill-craft](./domains/skill-craft/GLOSSARY.md): 基于 Agent Skills 开放规范完成个人 skill 开发、改进与只读审查的元技能。

## Relationships

- **grill-x → skill-craft**: `grill-x` 负责上游需求澄清与决策收敛；`skill-craft` 承接已澄清的输入，负责 skill 工程化编写、改进与审查。
- **skill-craft → session-log**: `skill-craft` 负责静态检查与规范审查，不含自动化评测框架；真实运行后的会话回放与行为复盘交由 `session-log` 处理。
