# 文档维护

## 术语与决策

从 [GLOSSARY-MAP.md](../GLOSSARY-MAP.md) 查找上下文、术语表入口和跨上下文关系。新增上下文或调整关系时更新索引。

| 范围 | 术语 | 架构决策记录（ADR） |
| --- | --- | --- |
| 全仓库 | 通过上下文索引定位概念的归属，跨域关系写入索引 | [docs/adr/](../adr/) |
| 单个 Skill | `docs/domains/<skill>/GLOSSARY.md` | `docs/domains/<skill>/adr/` |

[CHANGELOG.md](../../CHANGELOG.md) 是仓库唯一持久摘要。阶段性讨论、工单和 QA 记录按[过程材料管理](spec-lifecycle.md)存放。所有 `*/research/` 下的外部材料仅供只读参考。

## 排除记录

在 [.out-of-scope/](../../.out-of-scope/) 按概念组织记录。只有同时满足以下三项才收录。

1. 已明确决定排除该职责。
2. 以后容易再次提出。
3. 遗忘决定会导致重复开发或职责混乱。

“本轮暂不做”、尚未排期、优先级低或仍在讨论的需求均不收录。这些状态无法说明职责已经划归别处或明确排除。

记录写明当前边界、能力归属、允许的集成和决策出处。历史权衡保留在全局 ADR。可参考[工作区初始化](../../.out-of-scope/agent-workspace-initialization.md)及其[迁出决策](../adr/0004-extract-init-agent-workspace-cli.md)。实施前的判断和暂停条件见[职责边界](../../AGENTS.md#职责边界)。
