# Spec 归档与个人文档约定从 init-agent-workspace 拆出

`init-agent-workspace` 原先同时包含通用的环境初始化和 Spec 归档、主干门禁等只对采用 Spec 工作流的项目才有意义的能力，导致每个新项目都会被默认带上远端副作用和一套个性化约定。我们决定把 `init-agent-workspace` 的职责收窄为“Agent 前置环境 + Git 环境”，面向任何项目；Spec 归档、门禁与文档**三件套**的创建整体迁到独立的 `init-doc-lifecycle`，原有脚本、参考文档与测试迁移而非删除。两个 skill 之间保持单向依赖：`init-doc-lifecycle` 启动时检测目标是否为已初始化的 Git 仓库，不是则报错并提示先运行 `init-agent-workspace`；`init-agent-workspace` 对 `init-doc-lifecycle` 零感知，其 SKILL.md、参考文档与术语表均不提及后者。

## Considered Options

- **保留在同一个 skill 内按模块路由**：一次导入全部可用；但个性化约定与远端副作用成为每个项目的默认值，通用 skill 也被迫随个人流程演进。
- **双向衔接（`init-agent-workspace` 运行末尾提示或调用 `init-doc-lifecycle`）**：使用路径更顺；但通用 skill 因此依赖个人 skill，违背收窄的初衷。

## Consequences

- 采用完整个人流程的项目需要先后运行两个 skill。
- 截至本 ADR 写入时，Spec 模块仍在 `init-agent-workspace` 内，实际迁移随该 skill 的实现进行。
- 本仓库级的文档（本 ADR 与 `GLOSSARY-MAP.md`）同时提及两者，这不属于 skill 内容，不违反零感知的约定。
