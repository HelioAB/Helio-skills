# 直接执行工单，额外排查留给 Review 和手动验证

2026-12-22 · 更新 [ADR-0007](0007-execution-strategy-ownership.md) 的执行方式。

直接执行工单，不调用实现类 Skill。执行者仍按票选择实现方式、遵守验证顺序并完成规定检查。额外的问题排查留到 Review 和用户手动验证。保留 [implement 草稿](../../drafts/implement/SKILL.md)，不升格。

zcode-manager 工单 03 的三组回归全绿，独立复测却都发现关键遗漏。R2 用时最长，未证明额外收益。重评时先看能否比直接执行更稳定地减少关键遗漏和错误完成声明。完整对照见开发分支或 `meta/specs` 归档中的 `implement-r2/qa-ticket-03.md`。
