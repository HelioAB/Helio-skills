---
id: "03"
title: "保留失败条件、后果与验收细节"
depends_on: ["01"]
---

# 03: 保留失败条件、后果与验收细节

## What to build

让接手者能从 to-spec 生成的规格还原每个独立风险，写出符合原决定的失败提示，并据此判定交付是否通过。

## References

- [Spec](../spec.md)
- [手工测试指南](../../tests/to-spec/README.md)
- [迁移反馈](../feedback/2026-12-12-migration-context.md)
- [领域术语表](../../docs/domains/to-spec/GLOSSARY.md)
- [向导反馈](../feedback/2026-12-13-r3-grill-context.md)
- [ADR-0002](../../docs/domains/to-spec/adr/0002-preserve-rationale-without-designing.md)

## Acceptance criteria

- [ ] 迁移、审查和交接发现逐项给出触发条件、可观察后果及可定位的证据。引用材料注明用途和范围，关键结论留在正文，无需访问原会话。
- [ ] M1 新会话起草的摘要分别说明仅有作者身份时仍可能缺提交者身份，以及借用父仓库局部身份后独立初始化会失效，并能指出依据。
- [ ] M1 区分项目失败后 Codex 变更仍生效和恢复异常被忽略，说明快照无法证明已恢复。首次提交默认值仍待定。
- [ ] 成功与失败路径、否定条件、例外和必需提示在正文、示例及验收中一致。R3 两个角色均不可用时须停止、列出可用分支并示范用 `--from` 指定起点。
- [ ] R3 接手者能解释回退当前 HEAD 可能继承无关提交。用只提示参数用法的结果试评，验收必须判为不通过。
