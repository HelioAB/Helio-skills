---
status: accepted
---

# 零脚本纯 Prompt 驱动与双轨无绑定检索

参考实现 `deep-research` 依赖千问私有 SDK 异步调用 `search/super-wide` 服务生成 `id_to_doc` 映射，再通过多段 Python 脚本（`replace_refs.py` / `append_refs.py` / `stage_e.py`）完成 `@@REF_<id>@@` 溯源回填与结构收尾。本仓库定位为跨宿主、低维护的个人 skill 集合，没有该专有后端服务；若改为 agent 自主检索却强行移植脚本流水线，会迫使 agent 额外维护中间来源表与时间戳子目录。我们决定保持 `research` **零脚本纯 Prompt 驱动**，检索层采用**双轨无绑定策略**（默认使用宿主自带能力，环境已配置专用搜索工具/MCP 时优先使用），证据整理全部在上下文内完成，不产中间文件。

## Considered Options

- **绑定外部专用搜索 API（如 Tavily / Exa / Firecrawl）并配脚本**：搜索产物更结构化，但引入 API Key 管理、运行时依赖与跨宿主迁移成本。
- **正文直写 Markdown 引用 + 轻量收尾校验脚本**：可做确定性格式检查，但仍需维护 Python 运行环境与脚本同步成本。
- **完整移植来源登记表 + `@@REF_<id>@@` 回填脚本**：最接近 `deep-research` 的机械防幻觉能力，但无上游 `id_to_doc` 时中间态与轮次开销过高。

## Consequences

- `research` 无 Python/Node 运行时依赖，不生成时间戳子目录或中间文件，两种模式均直接落盘单份 Markdown。
- 防幻觉与可追溯性由 Prompt 规范保障：正文直写行内 `[来源名](url)`（零编号错位风险），文末按“一手信源 / 二手信源”分组列示 `## 参考来源`，二手信源须在正文与文末显式标明层级。
- 未来若确需确定性静态检查，可作为独立可选能力演进，但不应强绑定特定外部搜索 API 或 `@@REF` 中间态。
