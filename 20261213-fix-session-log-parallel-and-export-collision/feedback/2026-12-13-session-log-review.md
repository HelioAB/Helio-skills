# session-log 审查反馈与修复建议

2026-12-13，基于 `fix/session-log-parallel-and-export-collision` 的 `1beb96b`。本次用 `skill-creator` 审查了 [session-log](../../skills/session-log/SKILL.md) 的指令与脚本。本文记录六项发现和候选方案，尚未修改实现。

## 使用背景与验证范围

用户既可以用 `current` 分析正在进行的会话，也可以指定旧日志，在新会话里按事件编号恢复上下文。导出器将摘要、对话、用户输入、工具调用和用量写成五份可重复生成的文件。这个流程依赖三个条件：定位到正确的日志，同一组文件来自同一会话，默认只裁掉正在执行的这一轮。任一条件失效，接手者可能在没有报错的情况下读到错误或残缺的历史。

原审查中，`quick_validate.py`、`node scripts/check-triggers.mjs` 和既有的 25 项测试全部通过。下列复现使用隔离夹具，未访问真实会话。文中源码路径相对仓库根目录，行号对应上述提交。建议先处理两项 P1，再处理两项 P2，最后精简指令。

## 1. P1 · Claude Code 并行会话可能选错日志

[claude-code.mjs 第 78–158 行](../../skills/session-log/scripts/claude-code.mjs#L78) · 已复现

**背景与复现**　为兼容 `--continue` 或 `--resume` 后环境变量仍指向启动会话的情况，脚本会比较文件修改时间。在同一项目目录中用 `minimal.jsonl` 创建会话 A 和 B，将文件名和内部 sessionId 分别对应到 A、B。设置 `CLAUDE_CODE_SESSION_ID=A`，让 B 比 A 晚写入两秒，且都在十分钟窗口内。

**实际影响**　运行 `user current` 时，即使 A 存在，脚本仍警告环境变量过期并选择 B。显式读取 B 也会把它当作当前会话，从第 10 行开始裁剪。导出器在子进程成功时没有转发该警告，且命名和每个视图分别解析 `current`，并行写入还可能让同一组文件取自不同会话。

**建议与验收**　优先使用能准确匹配的环境 ID。仅凭修改时间无法区分恢复会话与并行会话，可提示用户用显式路径纠正过期 ID。显式路径只在身份匹配时裁剪。一次导出先确定文件和裁剪语义，再供所有视图复用。回归时验证 A、B 交替写入仍选 A，显式 B 保留末轮，无环境 ID 时保留原有启发式定位，并覆盖恢复会话的处理方式。

## 2. P1 · 不同会话可能覆盖同一组导出文件

[export.mjs 第 100–117、139–162 行](../../skills/session-log/scripts/export.mjs#L100) · 已复现

**背景与复现**　文件名约定为 `<uuid8>-<view>.md`，同一会话重复导出允许覆盖。将 `codex-rollout.jsonl` 复制为两个样本，分别把会话 ID 改为 `019abcd0-1000-7000-8000-111111111111` 和 `019abcd0-2000-7000-8000-222222222222`，依次执行 `node skills/session-log/scripts/export.mjs codex <样本> --out <同一目录> --views summary`。

**实际影响**　两次都成功写入 `019abcd0-summary.md`，最终只剩第二个 ID。若第二次仅更新部分视图，目录中可能同时留有两个会话的内容。原始日志仍在。

**建议与验收**　优先用完整会话 ID 确定文件名。若要兼容八位短名，需要能核对归属，冲突时稳定延长前缀。缺少 ID 时也要处理文件名回退产生的重名。同步更新导出与导入示例，说明已有短名文件如何处理。验证两个会话按任意顺序导出都能共存，同一会话重跑只更新自身，单独导出某个视图与整包导出使用相同前缀。

## 3. P2 · transcript 的 JSON 输出与公共选项说明不符

[SKILL.md 第 41 行](../../skills/session-log/SKILL.md#L41) · [render.mjs 第 211–231、309–334 行](../../skills/session-log/scripts/lib/render.mjs#L211) · 已复现

**背景与复现**　公共说明承诺 `--json` 按记录输出 NDJSON，单列了 summary 例外。执行 `node skills/session-log/scripts/codex.mjs transcript skills/session-log/tests/fixtures/codex-rollout.jsonl --json --no-meta --no-tools`，结果仍有装饰分隔线和对话正文。另一个特例 `get` 默认输出多行格式化的单个 JSON 对象。逐行解析的调用者无法统一消费两者。

**建议与验收**　先明确哪些命令支持逐行解析。若保留公共承诺，为 transcript 实现逐事件 JSON，并复用文本模式的角色、元数据及工具过滤规则。若仅支持文本，建议对不支持的选项明确报错。将 get 的单对象语义写入说明。用 JSON 解析器验证约定的输出，并核对过滤后的事件范围与编号。

## 4. P2 · 当前工具调用尚未写入时可能误裁历史

[codex.mjs 第 207–239 行](../../skills/session-log/scripts/codex.mjs#L207) · [claude-code.mjs 第 162–194 行](../../skills/session-log/scripts/claude-code.mjs#L162) · 原审查为静态发现，本次补充复现了 Codex，Claude Code 待验证

**背景与复现**　两个后端都从日志末尾向前寻找匹配脚本名的工具调用，再寻找其之前的用户输入。用隔离的 CODEX_HOME 和匹配的 CODEX_THREAD_ID 将 `codex-rollout.jsonl` 设为当前日志。保留原有调用，依次追加用户输入 `keep-middle`、助手回复 `ok` 和用户输入 `current-request`，模拟最新工具调用尚未落盘。

**实际影响**　`user current --include-current` 显示 #2、#7、#10、#12。默认模式从旧调用所在轮的 L15 截断，只剩 #2。预期只去掉 #12，保留旧调用 #7 和中间请求 #10。此处影响解析结果，源文件未被删除。

**建议与验收**　先识别当前轮的起点，将脚本调用匹配限定在该轮。缺少本轮调用记录时，避免跨轮回溯到历史调用。补测调用写入前后、连续调用和 Claude 斜杠命令附带元数据的情形。核对 user、grep、get 与导出视图使用相同边界，保留事件的编号和原始行号不变，`--include-current` 可恢复全量。

## 5. 指令优化 · 缩小 description 的能力声明

[SKILL.md 第 3 行](../../skills/session-log/SKILL.md#L3) · [显式调用约定](../../docs/adr/0002-multi-host-explicit-invocation-policy.md)

当前描述声称能解析任意 coding agent 的日志，又列出全部视图。实际只提供三个后端。建议直接写出支持的宿主和核心任务，保留仓库的显式调用要求。候选文案如下。

```yaml
description: Parse, search, and export recorded Claude Code, Codex, or Antigravity sessions, or selectively recover context from a previous session. Use ONLY when the user explicitly invokes session-log by name (e.g. /session-log or $session-log).
```

验收时运行结构校验和仓库触发检查，并核对用户指定未知宿主时仍会得到支持范围说明。

## 6. 指令优化 · 按需提供后端细节

[SKILL.md 第 43–75 行](../../skills/session-log/SKILL.md#L43)

一次调用只用一个后端，入口却同时加载三个后端的内部字段、工具配对和 token 映射规则。脚本已承担这些转换，重复描述还可能随实现变化而失准。

建议入口保留宿主选择、别名、日志定位与识别、裁剪规则、读写边界、命令选择和导入导出流程。删除仅复述实现的内容。确有排障价值的格式差异可放入 references，并在对应后端旁说明何时查阅。验收时分别走查当前会话查询、显式旧日志导入和指定视图导出，确认仅凭入口即可选择正确命令与参数，无需加载其他后端细节。
