---
id: "01"
title: "迁出 Spec 归档模块至 init-doc-lifecycle"
depends_on: []
---

# 01: 迁出 Spec 归档模块至 init-doc-lifecycle

## What to build

将原有 Spec 归档工作流相关的脚本、参考文档与端到端测试从 `init-agent-workspace` 整体迁出至独立的 `init-doc-lifecycle` 草稿与测试目录（迁移而非删除），使 `init-agent-workspace` 不再包含任何 Spec 归档、本地主干门禁 hook 或 GitHub workflow 相关能力。

本任务仅完成资产迁移与测试可运行性保持，不涉及 `init-doc-lifecycle` 的新功能设计、`SKILL.md` 编写或文档三件套实现。

## References

- [Spec](../spec.md)
- [ADR-0003: Spec 归档与个人文档约定从 init-agent-workspace 拆出](../../../docs/adr/0003-split-spec-workflow-and-doc-triple-from-init-agent-workspace.md)

## Acceptance criteria

- [ ] `init-agent-workspace` 的脚本、参考文档与测试目录中不再保留任何 Spec 归档、主干门禁 hook 或 GitHub workflow 相关文件
- [ ] 迁出的 Spec 归档脚本、参考文档与测试完整保留在 `init-doc-lifecycle` 对应的草稿与隔离测试目录中，未被直接删除
- [ ] 迁出后的 Spec 归档端到端测试指向迁移后的脚本路径，并可在隔离环境中全部运行通过
- [ ] 仓库静态触发检查（`check-triggers`）通过，未因迁出引入无效或半成品 `SKILL.md` 报错
