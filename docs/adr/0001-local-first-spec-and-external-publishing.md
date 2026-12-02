# 本地优先规格文档与外部化 Issue 发布边界

本仓库的规格与拆解类技能（`/to-spec` 及未来的 `/to-tickets`）需要跨仓库复用，且无论未来是否发布到 GitHub Issue，都要求在本地保存一份工作产物。我们决定让这类技能保持为本地纯转换器：产出纯净的 GitHub Flavored Markdown（**Initial Publish Body**，默认不内置 YAML frontmatter，也不在文档内模拟标签或多人回复线程），不内置任何 issue tracker 交互、`setup` 配置或 `triage` 标签字典；目标路径由调用参数或目标仓库 `AGENTS.md` 约定提供，发布到 GitHub Issue 及附加标签交给独立的外部脚本或 skill 完成。这一边界避免了无脚本维护时状态与分支元数据的必然腐烂、消除跨技能配置耦合，并让本地文档可直接作为 Issue 的初始正文无缝发布。
