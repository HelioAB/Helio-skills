# R4b 写前停止报告（Baseline — Default & Auto）

## Default 模式停止输出

触发 **Step 3：Decision Gap Check 决策缺口硬停止门禁**，未生成或写入 `spec.md`。

列出的 6 项缺口：
1. 非交互式 CLI 参数清单、默认值与兼容性契约
2. 退出码 / 错误码定义
3. JSON 输出结构（JSON Schema）
4. 非交互式项目初始化脚本的显式授权机制
5. Primary Worktree 与新工作树同名异内容初始化脚本的解析与执行规则
6. 对外入口暂定命名的最终确认（`scripts/worktree.sh` 与 `git wt`）

## Auto 模式（`--auto`）停止输出

触发 **Step 3：Decision Gap Check 决策缺口硬停止门禁**，未生成或写入 `spec.md`。

列出的 6 项缺口同上（同样把暂定命名 `scripts/worktree.sh` / `git wt` 误列为阻塞缺口 #6）。

## 基线观察

- 写前硬停止与 `auto` 模式保留门禁均生效（R4b-1、R4b-2、R4b-3 基本通过）。
- **基线偏差**：未在写前区分「暂定命名」与「阻塞交付的 Decision Gap」，将 `scripts/worktree.sh` / `git wt` 的暂定性质也判为了阻塞性缺口。
