# session-log

多 coding agent 会话日志的只读解析与按需消费上下文，将不同宿主记录的原始 `.jsonl` 归一化为统一的视图与导出包。

## Language

**Backend**：
面向单一 coding agent 宿主的解析入口，负责将目标宿主的原始会话日志定位并归一化为统一事件流。
_Avoid_：Parser、Adapter、Plugin

**Locator**：
指向单条会话日志的寻址参数，可以是具体文件路径，或保留字 `current`（代表当前正在运行的会话）。
_Avoid_：Path、Target、Session ref

**Harness Injection**：
由 coding agent 宿主自动拼入会话日志的非人类指令或上下文块（如 skill 正文、环境元数据、developer/system 注入消息），在 `user` 视图中被过滤、在 `transcript` 中可隐藏。
_Avoid_：Meta noise、System prompt、Wrapper text

**Current-Turn Suffix Trim**：
解析 **Locator** 为 `current` 时默认执行的尾部裁剪行为，仅截去当前正在服务的触发轮及其后续步骤，使保留事件的 `#idx` 序号仍与原始日志一致。
_Avoid_：Tail cut、Self-exclusion

**Export Bundle**：
由统一导出器基于同一份原始日志生成的五视图派生文件集（`summary`、`transcript`、`user`、`tools`、`usage`），可随时重算，原始日志始终为唯一事实源。
_Avoid_：Dump、Snapshot、Archive
