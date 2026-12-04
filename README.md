# meta/specs

本分支是与代码树无共同祖先的孤儿分支（orphan branch），集中存放项目的阶段性 Spec（需求规格、拆票与绑定调研）。

## 约定

- **扁平存放、不物理归档**：所有 Spec 直接放在根目录 `<YYYYMMDD>-<type>-<slug>/` 下，不再移入 `archive/`，保证 PR 描述与历史提交中的链接永不 404。
- **状态由 frontmatter 维护**：在 `spec.md` 的 YAML frontmatter 中通过 `status: draft | ready | in_progress | done` 与 `pr:` 记录生命周期。
- **单 Spec 挂载**：各代码 worktree 通过 `node scripts/link-spec.mjs use <spec-id>` 将单个目录以 Junction 挂载为 `.spec/`，代码树不直接追踪 `specs/`。
- **双向索引**：代码 PR/合并提交附带 Trailer `Spec: <spec-id>`，本地可随时执行 `git show meta/specs:<spec-id>/spec.md` 读取。
