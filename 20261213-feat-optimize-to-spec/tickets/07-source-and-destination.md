---
id: "07"
title: "区分源文档与目标并复查覆盖授权"
depends_on: []
---

# 07: 区分源文档与目标并复查覆盖授权

## What to build

让调用者能安全地从当前讨论或多份材料生成一份本地规格。明确目标解析优先级，保护输入材料，并在草稿复核后、实际写入前检查目标是否仍符合授权。

## References

- [精简建议第 1、2 项](../to-spec-simplification.md)
- [独立交接规格](../spec.md)
- [手工测试指南](../../tests/to-spec/README.md)

## Acceptance criteria

- [ ] 无位置参数时使用当前会话。走查 `$to-spec auto notes.md research.md --output .specs/login/spec.md`，完整读取两份材料，只写指定目标。
- [ ] 省略 --output 时优先采用仓库约定。无约定时默认模式提出具体路径并合并确认，Auto 沿用 specs/ 命名风格或回退到 specs/<feature-slug>/spec.md，不写入 .scratch/。
- [ ] 显式或推导的目标与任一源文档指向同一文件时拒绝写入，即使已获覆盖许可。目标改变时重新核对新路径的源文件保护与覆盖条件。
- [ ] 在两种模式下模拟草稿期间目标新建、已批准内容改变，均保留现场并等待明确覆盖授权。原路径和已批准内容未变时不重复询问，目标始终不存在时正常创建。说明复查无法保证原子写入。
