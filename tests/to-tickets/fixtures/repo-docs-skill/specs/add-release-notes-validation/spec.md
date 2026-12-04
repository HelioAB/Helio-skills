# 为 `release-notes` 技能增加 Draft Gate 与端到端验证夹具

## Problem Statement

当前 `skills/release-notes/SKILL.md` 直接将草稿覆盖写入 `RELEASE.md`，既缺少落盘前人工确认（**Draft Gate**），也没有明确的空变更处理规范与手工试跑夹具，导致发版说明质量不稳定。

## Solution

升级 `release-notes` 技能文档并补齐可重复使用的验证夹具与检查清单：

1. **技能边界与元数据**：为 `skills/release-notes/SKILL.md` 加上显式调用边界声明与输入范围说明（仅消费本地 git 历史或本地 diff 文件，拒绝远程 PR 链接）。
2. **Draft Gate 流程**：落盘前先展示按 Added / Changed / Fixed 分组的 **Release Summary** 预览，经用户明确批准后再写入；当无用户可见变更时提示停止而不生成空文件。
3. **验证夹具与核对表**：新增 `tests/release-notes/README.md` 与示例 diff 夹具，覆盖正常生成、空变更拦截与远程链接拒绝三个场景。

## Verification Decisions

- 纯 Markdown 仓库无单元测试框架，通过端到端会话走查 + frontmatter / 术语静态核对验证每项增量。

## Out of Scope

- 自动发布 GitHub Release 或推送 git tag。
