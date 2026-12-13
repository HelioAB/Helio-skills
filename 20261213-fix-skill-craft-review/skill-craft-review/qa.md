# 01–07 验收记录

## 01 夹具隔离

从 tests/skill-craft 运行随包回归，原 14 项通过。挂载路径前后递归检查及运行中对挂载源的断言均仅见正式入口。临时副本故意破坏 valid-minimal 后得到 13 通过、1 失败，独立 TMPDIR 中未残留测试目录。

Codex app-server 新建只读临时线程并强制刷新 skills/list。当前 worktree 的 skill-craft 已启用，claude-reserved-and-desc、desc-too-long、disclosure-violations、links-and-fences、valid-minimal、valid-multiline-yaml 均未注册。另开只读 codex exec 显式调用 $skill-craft review fixtures/skill-review-clean，返回 0/0/0/1，唯一提示为 tests/。

## 02 YAML

比较本机 npm 缓存的 js-yaml 4.3.3（MIT，已有单文件 ESM）与 yaml 2.9.1（ISC，Node >=14.6）。选用后者的文档节点、位置计数器和 Map 转换，避免普通对象将数字键与字符串键合并。代价为约 96 KiB 和更新时重新打包。使用发布包 browser/dist/index.js 的 ESM 实现，入口仅重导出 parseDocument、LineCounter、isMap、isScalar，用 esbuild 0.28.2 的 --bundle --platform=node --format=esm --target=node18 --minify 生成 scripts/vendor/yaml.mjs，文件头保留版本和完整 LICENSE。无需用户安装依赖。

独立临时目录仅复制 skill-craft，运行 node skill-craft/tests/run.mjs 得到 16/16。LF、CRLF 下错误描述均为第 3 行 Blocker，退出 1。引号、URL、注释、块标量通过。未解析标签单列 frontmatter-incomplete，阻止误报通过。流式及缩进式混合键在 typedData 中保留类型，字段规则留给 06。

## 03 规则来源

按 [Agent Skills 规范](https://agentskills.io/specification) 核对字段和文件引用建议。claude-notes、reports < 500 words 分别及组合均退出 0 且无发现。兼容性字段过长按 Open Spec 报 Major，已知扩展在第 5、6 行报 Compatibility Info。引用夹具的 a.md 第 3 行报 Major，长文第 1 行报 Minor，均标为工程建议，退出 0 并保留在文本与 JSON 报告中。自身双端显式调用配置未改。仓库七个已升格 skill 均无解析错误。

## 04 验证边界

- 实跑临时 Node 转换脚本得到 hello → HELLO，帮助和正常输入退出 0，缺参数退出 1。
- 仅模拟发布、通知和删除，临时脚本只向 plan.json 写入三条目标为 sample 的操作。未接入真实服务，未验证实际送达、发布或删除。缺少可靠隔离方式时跳过这些操作，继续静态检查。若请求超时且可能已生效，仅只读核对状态，结果未明时不重发。
- 在 skill-review-dirty 临时副本上对比全部文件字节，纯检查无变化。模拟仅采纳断链修复，修改 SKILL.md 一处，计数由 1/5/1/4 变为 0/5/1/4。两次后检完全相同，没有新证据，停止重试。反斜杠、未知键等未获采纳，保留并报告。重试和授权是指令走查，未运行真实外部操作。

## 05 路由走查

按入口与对应模式指引逐项走查，三组既有目标均实跑静态检查。除 01 的显式 Review 外，未为每种输入另开模型会话。

| 输入 | 路由和停点 |
| --- | --- |
| review skill-review-dirty | Review 和量表，发现双端扩展，加载兼容性说明，只读报告 1/5/1/4 |
| 仅 skill-review-clean 路径 | Review 和量表，tests/ 单项 Info 不触发兼容性说明，只读 |
| refine skill-refine-target | Refine 和量表，1/2/0/0，列出断链、孤儿及 priority，等待确认最小清单 |
| create c1-clear-spec | Create 和量表，直接提议 tests/skill-craft/out/commit-polish/SKILL.md，单文件无脚本，确认前不写 |
| create c2-missing-params | 同上，建议 ./weekly-digest/、仅汇总周报时触发、默认无脚本，一次确认 |
| create c3-vague，假设 grill-x 不可用 | 暂停写入，询问要改善哪项编码任务、提供何种输入、期待什么产出。用户可直接一次补充，无多轮访谈 |

后三项普通目标均跳过兼容性说明。未创建目标，未修改仓库级夹具。入口直接链接五份指引，正文 43 行。

## 06 字段类型校验

- 在 `scripts/check_skill.mjs` 新增 `metadata-invalid` 和 `allowed-tools-invalid`（均归属 `Open Spec`、`Major`），利用 `typedData`（`Map`）校验 `metadata` 为字符串键到字符串值的映射，校验 `allowed-tools` 为非空空格分隔字符串；同步更新 `mode-create.md`、`rubric.md`、`portability.md` 给出一致写法。
- 回归测试 `3g` 覆盖：`metadata` 错误容器（`wrong`、`[a, b]`、`null`）、流式与缩进式非字符串键/值（数字、布尔、数组、嵌套映射）、带引号数字字符串（`"1"` 不误报）、`allowed-tools` 单独数组与空串、规格第 3 节双错样例（第 4、5 行各报 `Major`，退出 0，JSON 与文本报告均保留并含修正提示）及正向对照（`{version: "1"}` + `Read Write` 零发现）。测试 `2b` 的 `tier: 1` 按新规则调整为 `tier: "1"`。

## 07 综合回归与自身检查

- **实际执行**：
  - 从 `tests/skill-craft/` 运行 `node ../../skills/skill-craft/tests/run.mjs`：退出码 `0`，`18 passed, 0 failed`（含原 14 项与 02/03/06 新增隔离样例）。
  - 从 `tests/skill-craft/` 运行 `node ../../skills/skill-craft/scripts/check_skill.mjs ../../skills/skill-craft --json`：退出码 `0`，`passed: true`，正文 43 行（~1048 tokens），`Blocker=0, Major=0, Minor=0, Info=3`。逐项核对 `Info` 均为 `Compatibility`：`agents/`（Codex `agents/openai.yaml`）、`SKILL.md:4`（`disable-model-invocation`）、`tests/`；未依赖本机 `.DS_Store`。
  - 独立复制最终版 `skills/skill-craft` 到 `/tmp` 隔离目录并运行 `tests/run.mjs`（18/18，退出 `0`）与 `check_skill.mjs --json`（0/0/0/3，退出 `0`）；排查中修复了 `check_skill.mjs` 入口判断在 symlink/realpath（如 `/tmp` 或 `.agents/skills/skill-craft`）下静默退出的问题，并通过 `.agents/skills/skill-craft/scripts/check_skill.mjs` 复测通过。
  - 核对 `.agents/skills/skill-craft` 与 `.claude/skills/skill-craft` 软链均指向当前 worktree，递归仅见唯一入口 `SKILL.md`；仓库全部 7 个已升格 skill 实跑 `check_skill.mjs` 均无解析错误，`node scripts/check-triggers.mjs` 通过（7/7）。
  - 01 阶段在 Codex app-server 新建只读临时线程强制刷新 `skills/list` 验证 6 个夹具未注册且 `$skill-craft review` 可用；04 阶段实跑本地 Node 转换脚本验证输出、帮助与退出码。
- **模拟**：
  - 04 阶段的发布、通知与删除仅通过写入 `plan.json` 的隔离脚本模拟；点名采纳修复与重复发现停机在临时副本上模拟。
- **未验证项**：
  - 06/07 修改后未再另开新的 Codex app-server 会话重刷 `skills/list`（已确认挂载目录和 `SKILL.md` 入口清单无新增夹具）；
  - 05 阶段的三模式路由与确认门禁为指令走查与静态检查实跑，除 01 的显式 Review 外未为每种输入另开模型会话；
  - 未执行任何真实发布、通知或数据删除操作。
