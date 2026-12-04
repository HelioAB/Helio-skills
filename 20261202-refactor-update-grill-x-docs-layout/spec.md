---
id: 20261202-refactor-update-grill-x-docs-layout
type: refactor
base_branch: main
work_branch: refactor/update-grill-x-docs-layout
status: ready
---

# 更新 `grill-x` 多上下文单体的 `docs-layout` 规范

## 1. 背景与目标

`skills/grill-x` 当前对**多上下文单体（Multi-context monolith）**的绿地默认文档布局定义为：

- `docs/GLOSSARY-MAP.md`
- `docs/domains/<ctx>.md`（每上下文单文件）
- `docs/adr/`（全局与各上下文内部共用单一 ADR 目录）

在实际工程与 skills 仓库实践（见笔记 `实践1笔记-项目目录.md`）中，多个限界上下文共用同一个 `docs/adr/` 会导致**局部架构决策混杂、产生上下文污染**，并附带引发多 worktree 并行开发不同上下文时的 ADR 编号冲突。

本次重构的目标是将 `skills/grill-x` 中多上下文单体的绿地默认布局升级为**逻辑 Colocation 镜像目录**，同步更新受影响的 5 个参考文件，使路径定义、ADR 路由与声明模板内部完全一致，同时不改变 `grill-x` 的任何其他机制。

## 2. 范围与非目标

### In-scope

- 同步更新 `skills/grill-x/references/` 下 5 个硬编码旧多上下文单体布局的参考文件：
  1. `skills/grill-x/references/docs-layout.md`
  2. `skills/grill-x/references/declaration-templates.md`
  3. `skills/grill-x/references/ADR-FORMAT.md`
  4. `skills/grill-x/references/GLOSSARY-FORMAT.md`
  5. `skills/grill-x/references/domain-modeling.md`

### Out-of-scope

- 不修改 `skills/grill-x/SKILL.md`（其本身不涉及具体路径）。
- 不改变访谈协议、问题输出格式、编号规则、docs 模式触发条件、懒创建原则、声明检测/写入时机、位置裁定矩阵或 ADR 三条准入门槛。
- 不改变**单上下文单体**（`docs/GLOSSARY.md` + `docs/adr/`）、**Monorepo**（根 `docs/GLOSSARY-MAP.md` + `docs/adr/`、各包 `<pkg>/docs/GLOSSARY.md` + `<pkg>/docs/adr/`）和**非项目目录**（`B/GLOSSARY.md` + `B/adr/`）的布局定义。

## 3. 目标目录布局

### 多上下文单体（更新后的绿地默认）

```text
docs/
├── GLOSSARY-MAP.md                 # 上下文总览与关系图（入口索引）
├── adr/                            # 全局 / 跨上下文 ADR（独立自增编号 0001、0002...）
└── domains/
    ├── <ctx-a>/
    │   ├── GLOSSARY.md             # <ctx-a> 专属术语表
    │   └── adr/                    # <ctx-a> 专属局部 ADR（懒创建，独立自增编号 0001、0002...）
    └── <ctx-b>/
        ├── GLOSSARY.md
        └── adr/
```

### ADR 双层路由规则（按影响半径 / blast radius）

- **全局 / 跨上下文 ADR → `docs/adr/`**：系统级架构形态、跨上下文集成模式、跨上下文数据所有权、全仓级技术或合规约束。
- **单上下文内部 ADR → `docs/domains/<ctx>/adr/`**：影响半径与权衡仅限于单个限界上下文内部的决策。
- 仍严格遵循懒创建（仅在首次真实写入时创建目录）与各目录独立自增编号。

### 旧布局兼容

- 旧的扁平文件布局 `docs/domains/<ctx>.md`（及仅单一 `docs/adr/` 的既有结构）在既有仓库中视为合法既有归宿（follow as found），按原样沿用、不强行迁移；上述镜像目录仅作为绿地默认。

## 4. 逐文件修改明细

### 4.1 `skills/grill-x/references/docs-layout.md`

1. **Workspace layout — Multi-context monolith 行**：
   - 将 `docs/domains/<ctx>.md` + 单一 `docs/adr/` 更新为：
     - `docs/GLOSSARY-MAP.md`
     - `docs/adr/`（全局 / 跨上下文 ADR）
     - 每个上下文一个镜像目录 `docs/domains/<ctx>/`，内含 `docs/domains/<ctx>/GLOSSARY.md`（局部术语表）与 `docs/domains/<ctx>/adr/`（局部 ADR，独立编号、按影响半径路由）。
2. **Repo form 识别说明**：
   - 在多上下文单体判定中补充说明：skills / 插件集合类仓库（每个独立单元内部需保持纯净、不便物理混入开发期文档）同样适用多上下文单体的逻辑 Colocation 布局（`docs/domains/<name>/`）。
3. **Legacy / existing homes 说明**：
   - 明确将旧扁平布局 `docs/domains/<ctx>.md`（配合单一 `docs/adr/`）列为既有布局示例，遇到时直接沿用（follow as found）。
4. **Building the recommendation — Existing home 探测清单**：
   - 在既有 ADR 目录匹配列表中补充 `docs/domains/<ctx>/adr/`。
5. **Scope continuity, reopening, and redirects**：
   - 将 `docs/domains/<ctx>.md` 更新为 `docs/domains/<ctx>/GLOSSARY.md` 及对应上下文 ADR 目录 `docs/domains/<ctx>/adr/`。

### 4.2 `skills/grill-x/references/declaration-templates.md`

更新英文套（English set）与中文套（中文套）中 **Multi-context monolith / 多上下文单体** 的纯文本模板与目录树注记（保持单上下文、Monorepo、Custom 模板不变）：

- **English text**:
  - `Persistent docs: docs/GLOSSARY-MAP.md indexes the contexts, docs/adr/ for global/cross-context ADRs, and per-context docs/domains/<ctx>/GLOSSARY.md + docs/domains/<ctx>/adr/.`
- **English tree**:
  ```text
  docs/            # GLOSSARY-MAP.md (context index), adr/ (global ADRs), domains/<ctx>/GLOSSARY.md & domains/<ctx>/adr/ (per-context glossaries & local ADRs)
  ```
- **中文文本**：
  - `持久文档：docs/GLOSSARY-MAP.md（上下文索引）+ docs/adr/（全局 ADR）+ docs/domains/<ctx>/GLOSSARY.md 与 docs/domains/<ctx>/adr/（各上下文术语表与局部 ADR）。`
- **中文树注记**：
  ```text
  docs/            # GLOSSARY-MAP.md（上下文索引）、adr/（全局 ADR）、domains/<ctx>/GLOSSARY.md 与 domains/<ctx>/adr/（各上下文术语表与局部 ADR）
  ```

### 4.3 `skills/grill-x/references/ADR-FORMAT.md`

1. **Naming and placement — 双层路由规则**：
   - 将原 `Package ADR directory (Monorepo only, <pkg>/docs/adr/)` 扩展为 **Context / Package ADR directory**，同时覆盖：
     - 多上下文单体：`docs/domains/<ctx>/adr/`
     - Monorepo：`<pkg>/docs/adr/`
   - 删除“A multi-context monolith keeps a single ADR directory (`docs/adr/`) for system-wide and context-internal decisions alike; package-level routing exists only in the Monorepo layout”这段旧约束，改为说明：单上下文单体仅使用单一 `docs/adr/`；多上下文单体与 Monorepo 均默认按影响半径在全局 `docs/adr/` 与上下文/包局部 ADR 目录间路由（遇到既有单 ADR 目录的历史仓库则按原样沿用）。
2. **Optional sections — `Status` 跨目录引用示例**：
   - 保持相对路径前缀约定，可补充或保留跨目录示例（如 `docs/domains/<ctx>/adr/0003-slug.md` 或 `packages/auth/docs/adr/0003-slug.md`）。

### 4.4 `skills/grill-x/references/GLOSSARY-FORMAT.md`

1. **GLOSSARY-MAP.md (multi-context repos)**：
   - 将 `each context's glossary is a docs/domains/<ctx>.md file` 更新为 `each context's glossary is a docs/domains/<ctx>/GLOSSARY.md file`。
   - 将示例相对链接更新为：
     - `[Ordering](./domains/ordering/GLOSSARY.md)`
     - `[Billing](./domains/billing/GLOSSARY.md)`
     - `[Fulfillment](./domains/fulfillment/GLOSSARY.md)`

### 4.5 `skills/grill-x/references/domain-modeling.md`

1. **Writing formats (load on demand)**：
   - 将 `or any docs/domains/<ctx>.md` 更新为 `or any docs/domains/<ctx>/GLOSSARY.md`（可保留说明以兼容旧扁平布局）。

## 5. 验收标准

1. `skills/grill-x/references/` 下全部 5 个文件已按第 4 节更新完毕，`skills/grill-x/SKILL.md` 无任何改动。
2. 全目录检索 `skills/grill-x/`：`docs/domains/<ctx>.md` 仅出现在旧布局兼容（follow as found）语境下，不再作为绿地默认或模板输出；不再存在“多上下文单体仅单一 `docs/adr/`”的过时断言。
3. `docs-layout.md`、`declaration-templates.md`、`ADR-FORMAT.md`、`GLOSSARY-FORMAT.md`、`domain-modeling.md` 五处关于多上下文单体的路径、路由与示例完全自洽。
4. 除布局相关内容外，`grill-x` 的访谈协议、docs 模式触发与写入机制、ADR 准入门槛与声明写入规则均未发生变更。
