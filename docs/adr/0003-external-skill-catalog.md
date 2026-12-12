---
status: accepted
---

# 分类元数据外置为根目录 `catalog.json`

跨项目分发需要按使用场景（`engineering`、`learning`、`general`、`meta-skill` 及动态 `all`）批量筛选 skill，且单个 skill 常同时属于多个场景。我们决定在仓库根目录维护独立的 `catalog.json` 作为分类定义与多对多映射的唯一事实源，同时保持 `skills/<name>/` 扁平目录结构且不向各 `SKILL.md` frontmatter 注入非标准分类字段，并配套双向一致性校验确保 `skills/` 与 `catalog.json` 对齐。

## Considered Options

- **写入各 `SKILL.md` frontmatter（如 `metadata.categories`）**：元数据随 skill 走，但会污染 Agent Skills Open Spec 纯净基线（与 `docs/adr/0002-multi-host-explicit-invocation-policy.md` 及 `skill-craft` 校验方向冲突），且分类自身的展示名、说明与排序仍需独立配置。
- **按分类拆分子目录（`skills/<category>/<name>/`）**：目录即分类、无需清单文件，但会破坏现有 `skills/<name>/` 约定与 `scripts/link-skill.mjs`，且无法表达一 skill 多分类。

## Consequences

- 新增或删除 `skills/` 下的 skill 时，必须同步更新根目录 `catalog.json`（由一致性校验兜底拦截遗漏或悬空登记）。
- 新增分类只需在 `catalog.json` 的 `categories` 中追加条目，无需改动分发代码或迁移任何 skill 目录。
