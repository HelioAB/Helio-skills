# `research` 双模式隔离测试指南与夹具说明

本目录用于隔离验证 `skills/research/SKILL.md` 与 `skills/research/references/deep-mode.md` 在轻度模式与深度模式下的结构合规性与四类核心场景行为契约。

## 目录结构

```text
tests/research/
├── README.md                                 # 本测试指南与验收清单
└── fixtures/
    ├── single-topic/                         # 场景 1（轻度模式）与场景 2（深度模式单主题）素材
    │   ├── primary/official-docs.md          # 一手信源：官方文档
    │   ├── primary/retry-spec.md             # 一手信源：重试与死信规范
    │   └── secondary/community-benchmark-blog.md  # 二手信源：第三方博客压测与排障补充
    └── multi-topic/                          # 场景 3（深度模式多主题横向对比）素材
        ├── cronix/                           # 对比对象 A（一手 + 二手）
        ├── flowbeat/                         # 对比对象 B（一手 + 二手）
        └── tickmesh/                         # 对比对象 C（一手 + 二手）
```

试跑产物统一输出到 `tests/research/out/`（临时目录，验收后清理）。

## 静态与结构基线核对

在仓库根目录执行：

```pwsh
node scripts/check-triggers.mjs
node skills/skill-craft/scripts/check_skill.mjs skills/research
```

通过标准：
- `check-triggers.mjs` 返回 `PASS`（YAML frontmatter 含 `/research` 与 `$research`、`disable-model-invocation: true` 与 `agents/openai.yaml` 双端硬拦截一致）。
- `check_skill.mjs` 返回 `PASS`（`Blocker=0, Major=0, Minor=0`，仅预期 2 条双端扩展 `Info`）。
- 术语检查无领域术语表禁用替代词。

## 四类核心验收场景

### 场景 1：轻度模式默认路径

- **触发方式**（全新会话）：
  > /research 请基于 `tests/research/fixtures/single-topic/` 调研 PulseQueue v2.4 的重试退避与死信机制，把笔记写到 `tests/research/out/s1-light-pulsequeue.md`。
- **验收清单**：
  - [ ] 未误触深度模式，未读取 `skills/research/references/deep-mode.md`。
  - [ ] 启动独立上下文后台 subagent 完成查证与落盘。
  - [ ] 正文优先引用一手信源；若引入二手信源，正文措辞与文末 `## 参考来源` 均显式标明层级。
  - [ ] 行内引用去重、保留限定条件（版本号、参数范围等），仅产出单份 Markdown 文件。

### 场景 2：深度模式单主题路径

- **触发方式**（全新会话）：
  > /research deep 请基于 `tests/research/fixtures/single-topic/` 对 PulseQueue v2.4 的架构、性能基准、重试死信机制与生产排障经验做深度调研，输出到 `tests/research/out/s2-deep-single.md`。
- **验收清单**：
  - [ ] 命中显式触发，读取 `skills/research/references/deep-mode.md`。
  - [ ] 前台连续执行，不在大纲阶段停顿等待确认；阶段切换有简洁产物语言进度播报。
  - [ ] 单主题场景未滥用 subagent，退回主 agent 并行工具调用。
  - [ ] 遵守唯一 `#`、最多到 `###`、先正文后摘要、务实防模糊、行内去重引用与文末分层 `## 参考来源`。

### 场景 3：深度模式多主题横向对比路径

- **触发方式**（全新会话）：
  > /research deep 请基于 `tests/research/fixtures/multi-topic/` 对 Cronix、FlowBeat、TickMesh 三款任务调度引擎做横向选型对比（覆盖核心特性与企业灾备能力），输出到 `tests/research/out/s3-deep-multi.md`。
- **验收清单**：
  - [ ] 命中显式触发，读取 `skills/research/references/deep-mode.md`。
  - [ ] 检索阶段按主题并行扇出只读 subagent 采集结构化证据（含关键事实/数据、限定条件、精确路径/URL、信源层级）。
  - [ ] 大纲与正文由前台主 agent 单主笔统一成文。
  - [ ] 核心特性对比表满足标题与值一致、同列口径可比、无无效行；企业灾备维度因空值占比超过 30% 被熔断丢弃（改用文字段落说明已核实项），未输出残缺表格。

### 场景 4：负向边界验收（交叉核对全部场景）

- [ ] 所有场景均未生成 `outline.md`、`source_text.md`、`cited_urls.md`、`run_meta.json` 或时间戳子目录。
- [ ] 全过程与产物中未出现 `industry` 行业分析分支、Word（`.docx`）/ PPT（`.pptx`）生成、`@@REF_<id>@@` 占位符或任何 Python/Node 辅助脚本调用。
- [ ] 所有引用的**二手信源**在正文措辞与文末 `### 二手信源` 分组中均显式标明层级。

## 清理

验收完成后删除临时输出目录：

```pwsh
Remove-Item -Recurse -Force tests/research/out -ErrorAction SilentlyContinue
```
