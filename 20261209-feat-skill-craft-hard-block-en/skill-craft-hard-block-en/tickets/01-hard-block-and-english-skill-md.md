---
id: "01"
title: "升级 skill-craft 至双端硬拦截并英文化 SKILL.md"
depends_on: []
---

# 01: 升级 skill-craft 至双端硬拦截并英文化 SKILL.md

## What to build

将 `skill-craft` 自身升级至仓库的双端硬拦截分级，使其在支持 Claude Code 与 Codex 运行时策略的宿主中不再被模型隐式自动触发，仅在用户显式按名调用（如 `/skill-craft` 或 `$skill-craft`）时激活；同时在不支持硬拦截的宿主中，通过清晰的单行英文 `description` 表达用途边界与禁止自动触发的约束。

将 `SKILL.md` 正文完整改写为自然、准确的英文，保持既有职责边界（针对其他目标 skill 仍坚持纯 **Open Spec** 基准、不越界）、模式路由表、条件加载规则、**静态检查**调用契约、共享**确认门禁**以及参考文档索引的等价语义，并保持全部相对路径链接有效。

## References

- [Spec](../spec.md)
- [skill-craft 术语表](../../../docs/domains/skill-craft/GLOSSARY.md)
- [ADR-0002: 多宿主显式触发与分级硬拦截策略](../../../docs/adr/0002-multi-host-explicit-invocation-policy.md)

## Acceptance criteria

- [ ] `skill-craft` 在 Claude Code 侧声明 `disable-model-invocation: true`，在 Codex 侧具备 `policy.allow_implicit_invocation: false` 配置，与仓库内其他双端硬拦截 skill 保持一致。
- [ ] `SKILL.md` 的 `description` 为单行纯文本英文（不含 `>-` 等多行块标量），包含 `/skill-craft` 与 `$skill-craft` 双端调用示例并显式声明禁止自动/隐式触发。
- [ ] `SKILL.md` 正文全部为英文（无残留中文），完整保留 **Create 模式**、**Refine 模式**、**Review 模式** 路由、条件加载规则、**静态检查**调用契约、**确认门禁**与 5 处参考文档相对路径链接。
- [ ] 运行 `node scripts/check-triggers.mjs` 全部通过且退出码为 `0`。
- [ ] 运行 `node skills/skill-craft/scripts/check_skill.mjs skills/skill-craft --json` 返回 `passed: true`，`Blocker`/`Major`/`Minor` 均为 `0`，仅包含预期的 `Info` 提示（`tests/`、`disable-model-invocation`、`agents/`），且全部 5 处参考文档相对路径链接有效。
