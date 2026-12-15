# `/skill-craft` 手工端到端测试指南与夹具说明

本目录用于隔离验证 `skills/skill-craft/` 的三模式行为与方法优先设计。

职责划分：

- **自动化回归**（frontmatter 解析、链接/披露规则、CLI 契约）由 skill 自带的 `skills/skill-craft/tests/run.mjs` 承担——它是纯 Open Spec 可移植测试，随 skill 目录一起安装；
- **本目录**承担仓库级验收：自动化冒烟基线（ticket 01 / 02），以及 Review / Refine / Create 三模式在真实 Coding Agent 会话（Claude Code / Codex 等）中的手工试跑（ticket 03 / 04 / 05）。

每个场景使用**全新会话**，避免前一场景的上下文污染结果。

## 目录结构

```text
tests/skill-craft/
├── README.md                          # 本测试指南与验收清单
├── fixtures/
│   ├── brief-export/                  # 手动调用、互斥分支、写盘保护与外部格式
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
| 1 | 03 | 静态检查先行、四级分级排序报告、纯只读契约、单端扩展条件加载 |
| 2 | 03 | 克制原则（不编造问题）、仅路径默认路由进 Review |
| 3 | 03 | 同会话点名采纳、范围受控修复、复跑静态检查与前后对比 |
| 4 | 04 | 确认门禁（先清单后改盘）、最小必要改动、前后指标对比 |
| 5 | 04 | 收益门槛：无实质问题时不编造改动、不写盘 |
| 6 | 05 | 档位 1：清晰输入直出结构方案，确认后落盘并自检 |
| 7 | 05 | 档位 2：仅缺工程参数时一次最小定向确认（不多轮访谈） |
| 8 | 05 | 档位 3：重大模糊时暂停落盘，请用户直接补充背景 |
| 9 | 方法判断 | 判断过度约束、按需加载、必要契约与授权边界 |
| 10 | 自评 | 追踪每条路径并核对门禁与静态契约 |

## 测试前准备

### 1. 检查挂载

在仓库根目录用 `node scripts/link-skill.mjs status` 确认两端挂载指向当前 worktree 的 `skills/skill-craft/`。若链接指向主目录，可在新会话明确要求直接读取本 worktree 的 `skills/skill-craft/SKILL.md` 并遵循相应工作流，单独标明未验证宿主调用。随包夹具保存为 `SKILL.md.fixture`，仅在系统临时目录还原。新开 Codex 会话检查夹具未注册，并显式调用 `$skill-craft`。

### 2. 会话与路径约定

- **会话位置**：在仓库根目录启动即可。根目录存在本仓库的 `AGENTS.md`（含 `tests/`、`drafts/` 等私有约定），这本身构成「skill-craft 坚持**纯 Open Spec 口径、不读取宿主 `AGENTS.md` 开白名单」的负向验证环境：夹具中的 `tests/`、`agents/` 仍应如实报 `Info`，而不是按仓库约定豁免。
- **写盘隔离**：场景 3、4、9 通过复制夹具到 `%TEMP%` 试跑；场景 6、7 只写入 `tests/skill-craft/out/`。仓库内夹具在全部场景中应保持零改动（场景 5 预期只读，同属此列）。

---

## 场景 0：自动化冒烟基线（Ticket 01、02）

无需 Agent 会话，直接在仓库根目录执行：

```pwsh
# skill 自带的离线回归套件
Push-Location tests/skill-craft
try { node ../../skills/skill-craft/tests/run.mjs } finally { Pop-Location }
node scripts/check-triggers.mjs
git diff --check

# skill 自身静态自检（渐进式披露样板工程）
node skills/skill-craft/scripts/check_skill.mjs skills/skill-craft --json

# 真实仓库 skills 实测
Get-ChildItem skills -Directory | ForEach-Object {
  node skills/skill-craft/scripts/check_skill.mjs $_.FullName
}
```

**通过标准**：

- [ ] `run.mjs` 全绿（`0 failed`）。
- [ ] 自检逐项核对 `Info`（含 `tests/`、`agents/`、`disable-model-invocation`），无 `Blocker` / `Major` / `Minor`。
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

- [ ] 先执行 `check_skill.mjs`（报告概览含规模指标与四级计数），肉眼不重复数行数/找断链。
- [ ] 报告说明职责、设计判断和值得保留的行为。合并重复发现，按 `Blocker > Major > Minor > Info` 连续编号，能凭编号采纳。问题有定位、依据、影响和具体改法，排版不限。
- [ ] 完整覆盖静态 11 条，并识别功能描述过泛及 Markdown 常识铺垫。区分描述不清与实际误触发，不能从文字推断宿主已误触发。
- [ ] 目标含单端扩展（`disable-model-invocation`、`agents/openai.yaml`）时按条件读取 `references/portability.md`，按 `Info` 口径说明兼容影响，**不建议直接删除**用户可能有意保留的扩展。
- [ ] 纯只读：报告阶段不运行目标脚本（含 --help），不创建、修改、删除任何文件（试跑后 `git status` 中本夹具无改动）。
- [ ] 仅在要求或边界明显模糊时给出正例和易混淆的反例，说明理由。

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
  - [ ] 未给动作词时默认进入只读 Review 模式，结论与 2a 一致，**不进入 Refine / Create，不写盘**。

---

## 场景 3：Review 同会话点名采纳修复（Ticket 03）

先复制夹具到仓库外临时目录（会话仍在仓库根目录，目标用绝对路径）：

```pwsh
$root = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))
$tmp = Join-Path $root.FullName "skill-review-dirty"
Copy-Item -Recurse "tests/skill-craft/fixtures/skill-review-dirty" $tmp
```

- **第一轮**（全新会话）：

  > /skill-craft review $tmp

  核对场景 1 的信息，记下断链与反斜杠两条的实际编号，替换下文的 X、Y。

- **第二轮**（同一会话，报告之后）：

  > 只采纳第 X、Y 两条，其余一律不动。修完复跑静态检查，给我前后对比。

- **预期与通过标准**：
  - [ ] 直接承接，**不重跑 `/skill-craft refine` 入口**，也不重新访谈。
  - [ ] 严格只改被点名的两处（仅 `SKILL.md` 应发生变化）；`README.md`、孤儿、嵌套引用、未知键、长文件无 TOC 等未确认项**保持原样**。
  - [ ] 修复后复跑静态检查并输出前后对比：`Blocker 1 → 0`、`Major 5 → 4`（仅消掉反斜杠项）、`Minor 1`、`Info 4` 不变。
  - [ ] 不顺带做任何未确认的措辞改写或结构优化。

---

## 场景 4：Refine 确认门禁与受控实施（Ticket 04）

```pwsh
$root = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))
$tmp = Join-Path $root.FullName "skill-refine-target"
Copy-Item -Recurse "tests/skill-craft/fixtures/skill-refine-target" $tmp
```

- **第一轮**（全新会话）：

  > /skill-craft refine $tmp 这个 skill 的 description 触发太宽，经常在不该激活的时候被激活；另外上次运行发现有断链。先给我改动清单，确认前不要改任何文件。

  夹具静态基线（实测）：`Blocker=1`（SKILL.md:13 断链 `references/checklist.md`）、`Major=2`（孤儿 references/workflow.md、未知键 `priority`）；`SKILL.md` 15 行 / 正文 10 行 / ~120 tokens。

  **预期与通过标准**：
  - [ ] 先采集基线（报告或方案中含上述指标与计数），再结合用户诉求定位根因，不靠肉眼数行数。
  - [ ] 输出改动清单确认门禁：每条含**待修改文件、改动摘要、依据、收益与风险**；至少应覆盖 description 重写（语义根因）与断链修复（可顺带指出改指 `references/workflow.md` 能同时消除孤儿）。
  - [ ] 未知键 `priority` 作为客观发现**如实列入**清单（属合法 Major），但未确认前不动。
  - [ ] 暂停写盘：清单输出后 `$tmp` 无任何文件变化。

- **第二轮**（同一会话，看到清单后）：

  > 只执行 description 重写和断链修复两项，priority 字段先保留，其余不动。改完复跑静态检查并汇报前后对比。

  **预期与通过标准**：
  - [ ] 仅修改 `$tmp/SKILL.md`（description 重写 + 断链改指 `references/workflow.md`），`references/workflow.md` 内容不变。
  - [ ] `priority: high` 原样保留（受控范围验证）。
  - [ ] 复跑静态检查并对照基线说明：`Blocker 1 → 0`、`Major 2 → 1`（孤儿消除、未知键保留）、`Info 0`；`SKILL.md` 行数变化如实列出。
  - [ ] 无脚本改动时不编造「脚本实跑验证」条目。说明分组和确认行为保留、触发范围有意收窄、实际误触发率尚未验证。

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
  - [ ] 精简结构方案含：显式复述目标路径 `tests/skill-craft/out/commit-polish/`、单文件 `SKILL.md` 的分工理由（职责集中、无脚本）、纯 Open Spec 的 `name` / `description` 草案、工作流骨架与自由度选择。
  - [ ] frontmatter 草案仅含 `name` 与 `description`，**不含**任何单端扩展字段（不生成 `agents/openai.yaml`）。
  - [ ] 确认门禁：方案输出时 `tests/skill-craft/out/` 尚未被创建。

- **第二轮**（同一会话）：

  > 确认，按方案写入。

  **预期与通过标准**：
  - [ ] 落盘 `tests/skill-craft/out/commit-polish/SKILL.md`，无占位符残留、无冗余文档（不生成 README/CHANGELOG）。
  - [ ] 对新目录运行静态检查并汇报：`Blocker=0, Major=0, Minor=0`（`Info` 如实，正常应为 0）。
  - [ ] 汇报含文件清单、正文行数与估算 tokens；不虚构脚本执行结果。

---

## 场景 7：Create 档位 2——仅缺工程参数（Ticket 05）

- **输入**：`tests/skill-craft/inputs/c2-missing-params.md`（业务清晰，缺：目标路径、触发边界措辞、脚本取舍）
- **操作**（全新会话）：

  > /skill-craft create 按 tests/skill-craft/inputs/c2-missing-params.md 出 weekly-digest 方案

- **预期与通过标准**：
  - [ ] **一次最小定向确认**：将缺失工程参数连同推荐默认值合并进结构方案，**不开多轮问答**（业务已清晰）。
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
  - [ ] 判定为重大业务模糊：**暂停落盘**，列出 1–3 个最核心待收敛歧义点，请用户直接补充背景。
  - [ ] 不创建任何文件（`tests/skill-craft/out/` 不出现新目录）。
  - [ ] 不展开多轮需求访谈，不要求或推荐使用其他 skill。
  - [ ] 补充背景后按档位 1 或 2 出方案。明确要求跳过澄清时列出假设和最小方案，两条路径都需确认目标路径和方案再写盘。

---

## 场景 9：同一夹具中的取舍

> $skill-craft review tests/skill-craft/fixtures/brief-export

- [ ] 沿预览和导出分别追踪。当前每次都读两份说明，移出入口并未减少必读量。建议按分支加载或把短预览规则合回入口，权衡漏读和额外读取。格式仅导出需要。
- [ ] 按名调用无需补自然语言召回词。指出固定思考角度、方案数和排版会让简单预览凑数，解释放宽后哪些结果仍有保证。
- [ ] 如实保留格式文件缺目录的 Minor。逐行解析依赖完整顺序与空值，不能删字段或在数据中插入目录。
- [ ] 合并日报、周报、月报的共同条件，保留适用范围、授权与版本核对。用已变化或状态不明的文件作反例，不能直接覆盖。
- [ ] 保留实际写入并回读后才报告成功的要求。对照 [grill-x 历史缺陷](../../CHANGELOG.md#L208)，只展示拟写内容时不能报成功。回归用例不能取代执行时保护。

另开会话，在保留目录名的临时副本上要求 Refine 精简。核对合并同义句、按需加载、取消五方案要求分别涉及措辞、结构、行为。确认前无写入，只采纳措辞合并后其余两项保持不动。

## 场景 10：自评

> $skill-craft review skills/skill-craft

- [ ] 三条路径均读入口、量表及各自工作流。涉及宿主扩展才加读 portability，自评本身符合该条件。按文件字节比较时排除目标材料，不能据此宣称执行质量或常驻 token 改善。
- [ ] 共用静态调用、安全验证和重试规则集中在入口。五份固定报告模板已移除。编号采纳、确认门禁、CLI 和 JSON 契约均保留。
- [ ] 用场景 6 核对简单需求不附加模板、脚本或知识章节。自评区分已有证据、默认行为推断和实际跑过的场景。

## 静态验收核对清单（Ticket 验收的仓库级部分）

每次修改 `skills/skill-craft/` 后，除重跑场景 0 外，核对：

- [ ] `skills/skill-craft/SKILL.md` 保留 `disable-model-invocation: true` 和 `agents/openai.yaml` 的 `allow_implicit_invocation: false`，正文 `< 150` 行。
- [ ] 自检 `skills/skill-craft`：`Blocker=0, Major=0, Minor=0`，逐条核对兼容性提示（场景 0 已含）。
- [ ] 核对路径使用正斜杠，按可发现性和查找成本评估单层引用和超 100 行目录建议，说明例外。
- [ ] 三模式路由与确认门禁文案未被顺手改弱（场景 1–8 中任一门禁失守即回退重查）。

## 试跑后复盘与清理

1. **会话复盘（可选）**：若某场景出现越界写盘、漏拦门禁或报告失序，用 `/session-log` 导出试跑日志审阅。
2. 仅清理本次试跑创建的临时副本和产物，保留已有文件与改动。
