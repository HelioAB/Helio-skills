---
id: "07"
title: "核对随包回归与自身检查"
depends_on: ["01","03","04","05","06"]
---

# 07: 核对随包回归与自身检查

## What to build

从仓库的 skill-craft 隔离测试环境复验完整交付包，记录自动化结果、会话走查证据及未覆盖项。

## References

- [Spec](../spec.md)
- [ADR-0001](../../../docs/domains/skill-craft/adr/0001-skill-craft-scope-boundary.md)
- [ADR-0002](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [x] 从 tests/skill-craft/ 运行规格末尾两条命令，记录退出码。原 14 项覆盖与新增隔离样例全部通过，采用修正后的规则预期。
- [x] 自身 JSON 检查的 Blocker、Major、Minor 均为零。逐项核对 tests/、agents/ 和 disable-model-invocation 等 Info 来源，不固定总数或假定本机存在 .DS_Store。
- [x] 核对最终包的新会话发现结果、独立复制检查、三模式确认范围、本地转换与模拟发布记录。区分实际执行、模拟和未验证项，不用真实发布补测。
