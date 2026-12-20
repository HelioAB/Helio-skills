---
status: accepted
---

# Git 忽略规则由目标项目管理

自动忽略安装路径可以省去手动配置，但也会替目标项目决定哪些文件进入版本控制。Git 忽略策略由目标项目或其管理工具负责，交互向导和非交互命令均停止读写忽略规则，移除 `--ignore`，已有规则原样保留。此决定取代 [ADR-0005](0005-shared-selection-and-installation-modes.md) 中选择和同步 Git 忽略规则的流程。
