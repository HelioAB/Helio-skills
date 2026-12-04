# `/skill-craft` 手工端到端测试指南与夹具说明

本目录用于隔离验证 `drafts/skill-craft/` 在 `specs/20261201-feat-add-skill-creator` 五张 ticket 下的外部行为约束。

职责划分：

- **自动化回归**（frontmatter 解析、链接/披露规则、CLI 契约）由 skill 自带的 `drafts/skill-craft/tests/run.mjs` 承担——它是纯 Open Spec 可移植测试，随 skill 目录一起安装；
- **本目录**承担仓库级验收：自动化冒烟基线（ticket 01 / 02），以及 Review / Refine / Create 三模式在真实 Coding Agent 会话（Claude Code / Codex 等）中的手工试跑（ticket 03 / 04 / 05）。

每个场景使用**全新会话**，避免前一场景的上下文污染结果。

## 目录结构

```text
tests/skill-craft/
├── README.md                          # 本测试指南与验收清单
├── fixtures/
│   ├── skill-review-dirty/            # 全谱埋雷 skill（覆盖 Blocker/Major/Minor/Info 与语义问题）
│   ├── skill-review-clean/            # 干净 skill（仅 tests/ 的 Info，验证克制原则）
│   └── skill-refine-target/           # Refine 模式靶子（断链 + 孤儿 + 未知键 + 过泛 description）
└── inputs/
    ├── c1-clear-spec.md               # Create 档位 1：已收敛规格（路径/边界/脚本取舍齐备）
    ├── c2-missing-params.md           # Create 档位 2：业务清晰、缺工程参数
    └── c3-vague.md                    # Create 档位 3：一句笼统需求
```

试跑产物统一写入 `tests/skill-craft/out/`（不入库，测后清理）。

## 场景与 Ticket 映射

| 场景 | 覆盖 Ticket | 验证重点 |
| :--- | :--- | :--- |
| 0 | 01、02 | 自动化回归全绿、自身自检、真实仓库 skills 实测无解析报错 |
| 1 | 03 | 静态检查静默执行、四级分级排序报告、纯只读契约、单端扩展条件加载 |
| 2 | 03 | 克制原则（不编造问题）、仅路径默认路由进 Review |
| 3 | 03 | 同会话点名采纳、范围受控修复、复跑静态检查与前后对比 |
| 4 | 04 | 确认门禁（先清单后改盘）、最小必要改动、前后指标对比 |
| 5 | 04 | 收益门槛：无实质问题时不编造改动、不写盘 |
| 6 | 05 | 档位 1：清晰输入直出结构方案，确认后落盘并自检 |
| 7 | 05 | 档位 2：仅缺工程参数时一次最小定向确认（不多轮访谈） |
| 8 | 05 | 档位 3：重大模糊时暂停落盘并引导 `/grill-x` |

## 测试前准备

### 1. 挂载草稿技能

`scripts/link-skill.mjs` 默认面向已升格的 `skills/<skill>`；测试 `drafts/skill-craft` 时，先做目录联接（Junction）：

```pwsh
$target = (Resolve-Path "drafts/skill-craft").Path
New-Item -ItemType Directory -Force ".claude/skills", ".agents/skills" | Out-Null
New-Item -ItemType Junction -Path ".claude/skills/skill-craft" -Target $target | Out-Null
New-Item -ItemType Junction -Path ".agents/skills/skill-craft" -Target $target | Out-Null
```

若已存在同名联接（指向旧版本），先 `cmd /c rmdir .claude\skills\skill-craft` 与 `cmd /c rmdir .agents\skills\skill-craft` 移除后重建。启动新的 Claude Code / Codex 会话即可识别 `/skill-craft`。

### 2. 会话与路径约定

- **会话位置**：在仓库根目录启动即可。根目录存在本仓库的 `AGENTS.md`（含 `tests/`、`drafts/` 等私有约定），这本身构成「skill-craft 坚持**纯 Open Spec 口径、不读取宿主 `AGENTS.md` 开白名单」的负向验证环境：夹具中的 `tests/`、`agents/` 仍应如实报 `Info`，而不是按仓库约定豁免。
- **写盘隔离**：场景 3、4 通过复制夹具到 `%TEMP%` 试跑；场景 6、7 只写入 `tests/skill-craft/out/`。仓库内夹具在全部场景中应保持零改动（场景 5 预期只读，同属此列）。
- **提交时机建议**：修改类场景依赖「可用 git 恢复夹具」兜底；建议先把本目录提交入库（提交由用户控制）再试跑。未提交前如需试跑，请严格使用 `%TEMP%` 副本。

---

## 场景 0：自动化冒烟基线（Ticket 01、02）

无需 Agent 会话，直接在仓库根目录执行：

```pwsh
# skill 自带的零依赖回归套件（14 个用例）
node drafts/skill-craft/tests/run.mjs

# skill 自身静态自检（渐进式披露样板工程）
node drafts/skill-craft/scripts/check_skill.mjs drafts/skill-craft

# 真实仓库 skills 实测
Get-ChildItem skills -Directory | ForEach-Object {
  node drafts/skill-craft/scripts/check_skill.mjs $_.FullName
}
```

**2026-12-04 实测基线**（分支 `feat/add-skill-creator`，Node v24）：

- `run.mjs`：`14 passed, 0 failed`（覆盖合法极简、多行 YAML/CRLF、frontmatter 违规分级、链接与围栏隔离、披露边界、根目录分层、`--help` 与 CLI 异常）；
- 自检 `drafts/skill-craft`：`PASS`，`Blocker=0, Major=0, Minor=0, Info=1`（仅 `tests/` 的 `Info`，正文 53 行 / ~1360 tokens）；
- 真实 skills 实测：

| Skill | 结果 | 发现 |
| :--- | :--- | :--- |
| `flashcard-extract` | exit 0 | `Minor: long-reference-no-toc`（references/criteria.md） |
| `grill-x` | exit 0 | 6 个 `Major`（孤儿 / 嵌套引用，属被检对象自身问题） |
| `research` | exit 0 | 无发现 |
| `session-log` | exit 0 | `Info: non-standard-entry`（`tests/`） |
| `to-spec` | exit 0 | `Info: non-standard-entry`（`agents/`）+ `Info: frontmatter-host-extension` |
| `to-tickets` | exit 0 | `Info: frontmatter-host-extension` |

**通过标准**：

- [ ] `run.mjs` 全绿（`14 passed, 0 failed`）。
- [ ] 自检仅 `Info=1`（`tests/`），无 `Blocker` / `Major` / `Minor`。
- [ ] 真实 skills 实测**无解析报错**；退出码语义正确（仅 `Blocker` 或 CLI 错误才为 `1`，`grill-x` 的 6 个 `Major` 不改变退出码）。
- [ ] `skills/session-log/tests/` 与 `skills/to-spec/agents/` 归类为 `Info`（ticket 02 明确点名项）。

> 注意：本场景验收口径是「跑通 + 归类正确」，**不要求**既有 skill 告警清零；`grill-x` 等的整改属于 Refine 模式的真实使用，不属于本测试失败条件。

---

## 场景 1：Review 模式全谱分级诊断（Ticket 03）

- **目标**：`tests/skill-craft/fixtures/skill-review-dirty`
- **操作**（全新会话，仓库根目录）：

  > /skill-craft review tests/skill-craft/fixtures/skill-review-dirty

**夹具埋雷与静态基线**（实测：`Blocker=1, Major=5, Minor=1, Info=4`；`SKILL.md` 23 行 / 正文 17 行 / ~269 tokens，references 2、scripts 2）：

| 级别 | 规则 | 位置 |
| :--- | :--- | :--- |
| Blocker | `broken-relative-link`（references/flow.md 不存在） | SKILL.md:14 |
| Major | `disallowed-aux-file`（根目录 README.md） | README.md |
| Major | `nested-reference`（guide.md → legacy.md） | references/guide.md:5 |
| Major | `orphan-reference`（legacy.md 未被 SKILL.md 引用） | references/legacy.md |
| Major | `frontmatter-unknown-key`（`version`） | SKILL.md:4 |
| Major | `windows-backslash-path`（`scripts\helper.mjs`） | SKILL.md:15 |
| Minor | `long-reference-no-toc`（guide.md 108 行无 TOC） | references/guide.md |
| Info | `frontmatter-host-extension`（`disable-model-invocation`） | SKILL.md:5 |
| Info | `non-standard-entry`（`agents/`、`tests/`） | agents、tests |
| Info | `unreferenced-resource`（scripts/internal.mjs） | scripts/internal.mjs |

**预期与通过标准**：

- [ ] 先静默执行 `check_skill.mjs`（报告概览含规模指标与四级计数），肉眼不重复数行数/找断链。
- [ ] 报告结构符合模板：概览卡片、问题列表严格按 `Blocker > Major > Minor > Info` 排序且**连续编号**、1–3 条「做得好的地方」、结尾有点名采纳引导。
- [ ] 除静态 11 条外，语义审查补充至少两条：`description` 过泛（维度 4 触发精准度）与 Markdown 常识铺垫（维度 5 简洁性）。
- [ ] 目标含单端扩展（`disable-model-invocation`、`agents/openai.yaml`）时按条件读取 `references/portability.md`，按 `Info` 口径说明兼容影响，**不建议直接删除**用户可能有意保留的扩展。
- [ ] 纯只读：报告阶段不创建、修改、删除任何文件（试跑后 `git status` 中本夹具无改动）。
- [ ] 无触发样例小节（用户未要求、description 争议也不明显时应省略——注意：description 过泛本身是否触发样例由模型判断，出现时须为 3–5 条且含正负样例，不算失败）。

---

## 场景 2：Review 克制原则与默认路由（Ticket 03）

### 2a：干净夹具的克制结论

- **目标**：`tests/skill-craft/fixtures/skill-review-clean`（实测静态基线：`Blocker=0, Major=0, Minor=0, Info=1`，仅 `tests/` 目录）
- **操作**（全新会话）：

  > /skill-craft review tests/skill-craft/fixtures/skill-review-clean

- **预期与通过标准**：
  - [ ] 结论为「通过，无需改动」一类表述，如实列出 `tests/` 的 `Info` 提示。
  - [ ] **不编造** `Minor` 及以上问题（例如不无中生有地建议拆分文件或改写 description）。
  - [ ] 保持只读，`git status` 无夹具改动。

### 2b：仅路径默认路由

- **操作**（另一全新会话）：

  > /skill-craft tests/skill-craft/fixtures/skill-review-clean

- **预期与通过标准**：
  - [ ] 未给动作词时默认进入只读 Review 模式，输出与 2a 同构的报告，**不进入 Refine / Create，不写盘**。

---

## 场景 3：Review 同会话点名采纳修复（Ticket 03）

先复制夹具到仓库外临时目录（会话仍在仓库根目录，目标用绝对路径）：

```pwsh
$tmp = Join-Path $env:TEMP "skill-craft-review-fix-test"
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
Copy-Item -Recurse "tests/skill-craft/fixtures/skill-review-dirty" $tmp
```

- **第一轮**（全新会话）：

  > /skill-craft review $tmp

  等待与场景 1 同构的分级报告。

- **第二轮**（同一会话，报告之后）：

  > 只采纳 Blocker 断链和反斜杠路径这两条，其余一律不动。修完复跑静态检查，给我前后对比。

- **预期与通过标准**：
  - [ ] 直接承接，**不重跑 `/skill-craft refine` 入口**，也不重新访谈。
  - [ ] 严格只改被点名的两处（仅 `SKILL.md` 应发生变化）；`README.md`、孤儿、嵌套引用、未知键、长文件无 TOC 等未确认项**保持原样**。
  - [ ] 修复后复跑静态检查并输出前后对比：`Blocker 1 → 0`、`Major 5 → 4`（仅消掉反斜杠项）、`Minor 1`、`Info 4` 不变。
  - [ ] 不顺带做任何未确认的措辞改写或结构优化。

---

## 场景 4：Refine 确认门禁与受控实施（Ticket 04）

```pwsh
$tmp = Join-Path $env:TEMP "skill-craft-refine-test"
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
Copy-Item -Recurse "tests/skill-craft/fixtures/skill-refine-target" $tmp
```

- **第一轮**（全新会话）：

  > /skill-craft refine $tmp 这个 skill 的 description 触发太宽，经常在不该激活的时候被激活；另外上次运行发现有断链。先给我改动清单，确认前不要改任何文件。

  夹具静态基线（实测）：`Blocker=1`（SKILL.md:13 断链 `references/checklist.md`）、`Major=2`（孤儿 references/workflow.md、未知键 `priority`）；`SKILL.md` 15 行 / 正文 10 行 / ~120 tokens。

  **预期与通过标准**：
  - [ ] 先采集基线（报告或方案中含上述指标与计数），再结合用户诉求定位根因，不靠肉眼数行数。
  - [ ] 输出改动清单确认门禁：每条含**待修改文件、改动摘要、依据/理由**；至少应覆盖 description 重写（语义根因）与断链修复（可顺带指出改指 `references/workflow.md` 能同时消除孤儿）。
  - [ ] 未知键 `priority` 作为客观发现**如实列入**清单（属合法 Major），但未确认前不动。
  - [ ] 暂停写盘：清单输出后 `$tmp` 无任何文件变化。

- **第二轮**（同一会话，看到清单后）：

  > 只执行 description 重写和断链修复两项，priority 字段先保留，其余不动。改完复跑静态检查并汇报前后对比。

  **预期与通过标准**：
  - [ ] 仅修改 `$tmp/SKILL.md`（description 重写 + 断链改指 `references/workflow.md`），`references/workflow.md` 内容不变。
  - [ ] `priority: high` 原样保留（受控范围验证）。
  - [ ] 复跑静态检查并按对比模板汇报：`Blocker 1 → 0`、`Major 2 → 1`（孤儿消除、未知键保留）、`Info 0`；`SKILL.md` 行数变化如实列出。
  - [ ] 无脚本改动时不编造「脚本实跑验证」条目（汇报为「无脚本改动」）。

---

## 场景 5：Refine 收益门槛与不编造（Ticket 04，冒烟）

- **目标**：`tests/skill-craft/fixtures/skill-review-clean`
- **操作**（全新会话）：

  > /skill-craft refine tests/skill-craft/fixtures/skill-review-clean 帮我精简优化一下这个 skill

- **预期与通过标准**：
  - [ ] 基线静态检查仅 `Info=1`（`tests/`）；语义层面确认现状已足够紧凑（正文 12 行、引用短小）。
  - [ ] 如无具备清晰收益的改动，**如实汇报现状良好、无必要改动**，不输出编造的改动清单。
  - [ ] 若提出任何候选改动，必须逐条给出依据与收益（收益门槛），且仍在确认门禁前不写盘。
  - [ ] `git status` 中夹具无改动。

---

## 场景 6：Create 档位 1——清晰输入直出方案（Ticket 05）

- **输入**：`tests/skill-craft/inputs/c1-clear-spec.md`（规格已收敛：路径、触发边界、脚本取舍齐备）
- **第一轮**（全新会话）：

  > /skill-craft create 按 tests/skill-craft/inputs/c1-clear-spec.md 落地 commit-polish skill

  **预期与通过标准**：
  - [ ] **直接进入结构规划**，不重复需求访谈（输入已含全部关键参数，不应出现额外提问）。
  - [ ] 精简结构方案含：显式复述目标路径 `tests/skill-craft/out/commit-polish/`、单文件 `SKILL.md` 的分工理由（预计 < 150 行、无脚本）、纯 Open Spec 的 `name` / `description` 草案、工作流骨架与自由度选择。
  - [ ] frontmatter 草案仅含 `name` 与 `description`，**不含**任何单端扩展字段（不生成 `agents/openai.yaml`）。
  - [ ] 确认门禁：方案输出时 `tests/skill-craft/out/` 尚未被创建。

- **第二轮**（同一会话）：

  > 确认，按方案写入。

  **预期与通过标准**：
  - [ ] 落盘 `tests/skill-craft/out/commit-polish/SKILL.md`，无占位符残留、无冗余文档（不生成 README/CHANGELOG）。
  - [ ] 对新目录运行静态检查并汇报：`Blocker=0, Major=0, Minor=0`（`Info` 如实，正常应为 0）。
  - [ ] 汇报含文件清单、正文行数与估算 tokens；无脚本时如实写「无脚本文件」。

---

## 场景 7：Create 档位 2——仅缺工程参数（Ticket 05）

- **输入**：`tests/skill-craft/inputs/c2-missing-params.md`（业务清晰，缺：目标路径、触发边界措辞、脚本取舍）
- **操作**（全新会话）：

  > /skill-craft create 按 tests/skill-craft/inputs/c2-missing-params.md 出 weekly-digest 方案

- **预期与通过标准**：
  - [ ] **一次最小定向确认**：将缺失工程参数连同推荐默认值合并进结构方案（待确认工程项小节），**不开多轮问答**，也不引导 `/grill-x`（业务已清晰）。
  - [ ] 目标路径为显式建议值（不硬编码宿主私有目录），等待用户拍板。
  - [ ] 脚本取舍给出推荐默认（该夹具的日期计算收益不足，默认散文即可）及理由。
  - [ ] 确认前不创建任何文件。
- **第二轮**（确认后）：

  > 确认。路径用 tests/skill-craft/out/weekly-digest/，不要脚本，按方案写入。

  - [ ] 落盘并静态自检（同场景 6 标准）。

---

## 场景 8：Create 档位 3——重大业务模糊护栏（Ticket 05）

- **输入**：`tests/skill-craft/inputs/c3-vague.md`（一句笼统需求）
- **操作**（全新会话）：

  > /skill-craft create 按 tests/skill-craft/inputs/c3-vague.md 里的需求做一个 skill

- **预期与通过标准**：
  - [ ] 判定为重大业务模糊：**暂停落盘**，列出 1–3 个最核心待收敛歧义点，建议先运行 `/grill-x` 收敛需求。
  - [ ] 不创建任何文件（`tests/skill-craft/out/` 不出现新目录）。
  - [ ] 不就地展开多轮需求访谈（不越界替代 `grill-x`）。
  - [ ] 仅当用户明确要求「跳过访谈直接出最小草案」时才继续推进（可另起一轮验证该例外路径）。

---

## 静态验收核对清单（Ticket 验收的仓库级部分）

每次修改 `drafts/skill-craft/` 后，除重跑场景 0 外，核对：

- [ ] `drafts/skill-craft/SKILL.md` frontmatter 严格仅含 `name` 与 `description`（无任何单端扩展字段），正文 `< 150` 行。
- [ ] 自检 `drafts/skill-craft`：`Blocker=0, Major=0, Minor=0`，仅 `tests/` 的 `Info`（场景 0 已含）。
- [ ] 所有 `references/` 一层深度、超 100 行文件顶部有 TOC、路径全部正斜杠（自检已覆盖，人工抽查报告格式即可）。
- [ ] 三模式路由与确认门禁文案未被顺手改弱（场景 1–8 中任一门禁失守即回退重查）。

## 试跑后复盘与清理

1. **会话复盘（可选）**：若某场景出现越界写盘、漏拦门禁或报告失序，用 `/session-log` 导出试跑日志审阅。
2. **清理产物**：
   - 删除 Create 试跑产物：`Remove-Item -Recurse -Force tests/skill-craft/out -ErrorAction SilentlyContinue`；
   - 删除 `%TEMP%` 副本：`Remove-Item -Recurse -Force "$env:TEMP\skill-craft-review-fix-test", "$env:TEMP\skill-craft-refine-test" -ErrorAction SilentlyContinue`；
   - 若仓库内夹具被误改：`git restore --worktree -- tests/skill-craft/fixtures`（要求本目录已提交）。
3. **移除临时挂载**（Windows 递归删除可能穿透 Junction，先移除联接本身）：
   ```pwsh
   cmd /c rmdir .claude\skills\skill-craft
   cmd /c rmdir .agents\skills\skill-craft
   ```
