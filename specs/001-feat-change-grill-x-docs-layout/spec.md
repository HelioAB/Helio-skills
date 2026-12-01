---
id: 001-feat-change-grill-x-docs-layout
type: feat
base_branch: main
work_branch: feat/change-grill-x-docs-layout
status: ready
---

# 001 — feat — change grill-x docs layout

## 背景与动机

`skills/grill-x` 现行 docs layout 为门面契约派（体系A）：单上下文 `GLOSSARY.md` 放仓库根，多上下文 `CONTEXT-MAP.md` 放根 + `src/<ctx>/GLOSSARY.md` 就近共置。依据 `research/实践1笔记-项目目录.md` 的偏好结论（体系B：文档收口派），本仓库 AGENTS.md 已按体系B描述 `docs/`，grill-x 的 docs-mode 布局定义需同步收口。

## 决策

### 1. 布局规则（docs-layout.md 重写）

体系B三行放置规则全盘采纳：

- 单上下文单体：`docs/GLOSSARY.md` + `docs/adr/`
- 多上下文单体：`docs/GLOSSARY-MAP.md` + `docs/domains/<ctx>.md` + `docs/adr/`
- Monorepo：根 `docs/GLOSSARY-MAP.md` + `docs/adr/`；各包 `<pkg>/docs/GLOSSARY.md`，局部 ADR 用 `<pkg>/docs/adr/`

`CONTEXT-MAP.md` 更名 `GLOSSARY-MAP.md`（取与 GLOSSARY 的对应演化关系，舍与 DDD context map 的术语对应），旧名进 legacy 识别清单，遇到即跟随。

已有 home 一律跟随：体系A现场、legacy 变体写在其现有位置，继续其编号、命名、文件名风格；体系B仅为绿地默认。

### 2. 位置政策四格矩阵

| 场景 | 行为 |
| --- | --- |
| 已声明（AGENTS.md/CLAUDE.md 路径级匹配） | 自动定居，不问 |
| 未声明 + 唯一明确覆盖 home | 自动跟随，一行公告，不问，不写声明 |
| 未声明 + 无 home | 问一次（体系B推荐）；用户显式点名路径亦即定居；新定居触发声明写入 |
| 多 home 竞争 / 覆盖不清 / 声明与 home 矛盾 | question block（推荐=跟随现有，矛盾如实呈现） |

跟随不写声明的理由：结构已在盘上，声明冗余；跟随的是仓库主人的既有决定，非本次定居；结构本身是单一事实来源，再写声明制造双源。

半覆盖仓库（如 有 GLOSSARY 无 `adr/`）：未成形的 home 类型按自己格子走，其定居触发的声明记录两类 home 的最终位置。

声明检测规则：AGENTS.md/CLAUDE.md 中的路径/结构级匹配（`docs/GLOSSARY.md`、`docs/adr/`、`GLOSSARY-MAP.md`、`domains/` 等）；抽象提及不算；检测永远宽于模板，手写声明同样识别。

### 3. 声明写入机制（新增）

- 触发：新定居（无声明且无现有 home）后下一 turn 开头自动写入、一行报告；跟随现有 home 不写。
- 目标文件：AGENTS.md 优先，仅当其不存在才写 CLAUDE.md；两者皆无 → 位置问题块附带问是否新建最小 AGENTS.md；检测时两文件都扫。
- 形式：目标文件有目录树 → 并入树及注释（仅增改 docs 相关条目）；无树 → 文字说明。
- 内容全模板化：docs-layout.md 新增 Declaration templates 小节，三行布局各配逐字模板（文字版 + 树注记版，中英两套按目标文件主语言选用）；自定义路径用单槽位 `持久文档：{glossary 路径} + {ADR 目录}`；只记录实际定居位置，不宣传理念。
- 升级：仅用户显式改定居时原位替换旧模板；手写声明只提议、不代改；声明机制仅适用于代码仓库。

### 4. 仓库形态判定

- `packages/`/`apps/` 下各自带 manifest 的多包 → Monorepo 行
- 单产品内的上下文子树/模块 → `docs/domains/`
- 拿不准 → 并入位置问题块一起问
- `docs/domains/` 文件名用上下文 slug（如 `ordering.md`）

## 变更范围（5 个文件，全为 grill-x 内部）

1. `skills/grill-x/references/docs-layout.md`：四节骨架不变换内容，新增 Declaration templates 小节
2. `skills/grill-x/SKILL.md`：docs mode 的 unsettled-location 与 touch boundary 机械同步（boundary = GLOSSARY/GLOSSARY-MAP、ADR 文件、AGENTS.md/CLAUDE.md 声明部分，其余内容仍为只读证据）
3. `skills/grill-x/references/GLOSSARY-FORMAT.md`：CONTEXT-MAP 小节 → GLOSSARY-MAP，示例链接改指 `docs/domains/<ctx>.md`
4. `skills/grill-x/references/domain-modeling.md`：CONTEXT-MAP 提及同步
5. `skills/grill-x/references/ADR-FORMAT.md`：多上下文路由同步——单体多上下文仅 `docs/adr/` 一个 ADR 目录，包级路由仅 Monorepo 形态存在

## 不变项

- 非项目多主题目录维持 `B/GLOSSARY.md` + `B/adr/`，声明机制不适用
- 惰性建文件/建目录不变
- 本仓库自身无需迁移（`docs/` 尚不存在，AGENTS.md 已按体系B手写声明）；只改 grill-x 一个 skill

## 依据

- `research/实践1笔记-项目目录.md`：体系B定义、三行放置规则、GLOSSARY 定性两派对比
- 2026-12-01 grill-x 会话共识（Q1–Q8）
