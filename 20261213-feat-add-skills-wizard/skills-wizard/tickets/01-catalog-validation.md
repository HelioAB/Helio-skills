---
id: "01"
title: "分类清单与一致性校验"
depends_on: []
---
# 01: 分类清单与一致性校验

## What to build

维护者在根目录 catalog.json 集中定义 Skill Catalog。用户按一个或多个场景获得去重后的 skill 集合，维护者可在安装前离线检查清单。按已确认的仓库现状，以 7 个 skill 为准，排除已迁出的 init-agent-workspace。

## References

- [Spec](../spec.md)
- [术语表](../../../docs/domains/skills-wizard/GLOSSARY.md)
- [分类清单 ADR](../../../docs/adr/0003-external-skill-catalog.md)
- [工作区初始化迁出 ADR](../../../docs/adr/0004-extract-init-agent-workspace-cli.md)
- [显式触发 ADR](../../../docs/adr/0002-multi-host-explicit-invocation-policy.md)

## Acceptance criteria

- [x] categories 按展示顺序提供 id、label、description，skills 以目录名映射到 categories 数组。追加分类只需修改清单，现有 SKILL.md 及触发策略保持不变。
- [x] engineering 包含 grill-x、to-spec、to-tickets、session-log、research。learning 包含 flashcard-extract、research、grill-x。general 包含 grill-x、research、session-log。meta-skill 仅包含 skill-craft。
- [x] 合选 engineering 和 learning 得到 6 个不同的 skill。内置 all 动态返回全部 7 项，不在清单中重复登记。
- [x] 运行校验命令或启动检查时，真实清单通过。用 node:test 在离线临时目录分别模拟漏登目录、悬空登记、未定义分类，均能报错并指出问题项，同时覆盖组合去重和动态 all。
