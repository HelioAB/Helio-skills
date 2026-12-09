---
id: "01"
title: "重命名技能为 init-agent-workspace 并收窄定位描述"
depends_on: []
---

# 01: 重命名技能为 init-agent-workspace 并收窄定位描述

## What to build

更新 `drafts/init-agent-workspace/SKILL.md` 的技能标识与定位描述，使宿主 Agent 读取该文件时识别到的技能名与真实能力边界一致。技能目录已位于 `drafts/init-agent-workspace/`（目录级重命名已完成），本次仅更新文件内容：

- frontmatter `name` 改为 `init-agent-workspace`，顶层一级标题改为 `# init-agent-workspace`。
- frontmatter `description` 更新为：声明面向跨平台 AI 协作开发项目的 Agent 工作区与工具环境初始化这一整体定位；触发条件仅覆盖当前已就绪模块（Codex CLI 全局配置与高危命令规则初始化/校准、`.specs/` + `meta/specs` 归档工作流与双层主干门禁初始化/校准）；显式调用示例为 `/init-agent-workspace` 或 `$init-agent-workspace`；不引入“生成 AGENTS.md”“执行 git init”“生成 .gitignore”等未实现模块的触发词。
- 正文简介与能力路由说明对齐长期定位：保留现有已就绪路由条目，并以明确标注“规划中/待实现”的方式列出后续模块蓝图——自动生成空的 `AGENTS.md` 与 `.agents/` 目录；自动执行 `git init` 并生成通用 `.gitignore`。
- 本次仅修改该文件：不新增模块脚本或参考文档，不改动 spec-archive 模块，不自动执行 `git commit`。

## References

- [Spec](../spec.md)
- [ADR-0002 多宿主显式触发策略](../../docs/adr/0002-multi-host-explicit-invocation-policy.md)

## Acceptance criteria

- [ ] `drafts/init-agent-workspace/SKILL.md` frontmatter `name` 为 `init-agent-workspace`，H1 为 `# init-agent-workspace`。
- [ ] `description` 同时包含 `/init-agent-workspace` 与 `$init-agent-workspace` 显式调用示例，且不包含“生成 AGENTS.md”“git init”“生成 .gitignore”等未实现模块触发词。
- [ ] 正文清晰区分“已就绪能力路由”与“规划中/待实现”模块蓝图，蓝图仅出现在正文而非 `description`。
- [ ] 在仓库根目录运行 `node scripts/check-triggers.mjs` 校验通过。
- [ ] `drafts/init-agent-workspace/SKILL.md` 中不再出现 `init-project` 旧名称引用。
