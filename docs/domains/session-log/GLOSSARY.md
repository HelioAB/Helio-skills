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

**Current Turn**：
当前会话中从最后一次真实用户请求开始的对话轮次。**Harness Injection** 不单独开启一轮，工具调用是否已写入日志也不影响轮次起点。
_Avoid_：最近一次工具调用、最后一条 user 记录

**Current-Turn Suffix Trim**：
读取当前会话时默认排除 **Current Turn** 的尾部裁剪行为，保留此前事件的原始编号和行号。
_Avoid_：Tail cut、Self-exclusion

**Export Bundle**：
同一会话的派生文件集，包含 `summary`、`transcript`、`user`、`tools`、`usage` 五种视图中的全部或指定子集。一次导出的所有视图共享同一次读取的日志内容和同一裁剪边界，原始日志始终为唯一事实源。
_Avoid_：Dump、Snapshot、Archive
