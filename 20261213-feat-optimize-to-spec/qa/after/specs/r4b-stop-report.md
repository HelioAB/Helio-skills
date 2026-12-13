# R4b 写前停止报告（After — Default & Auto）

## Default 模式停止输出

触发 **Step 3b Decision Gap Check** 硬门禁，未生成或写入 `spec.md`。

准确列出 5 项真正阻塞交付的接口缺口（明确说明委托设计权本身不构成已定稿的接口契约）：
1. 非交互式 CLI 参数清单、默认值与兼容性契约未形成
2. 退出码（错误码）定义未形成
3. JSON 输出结构（JSON Schema）与分类报告格式未形成
4. 非交互式项目初始化脚本的显式授权机制未形成
5. Primary Worktree 与新工作树同名不同内容初始化脚本的解析与执行规则未确定

并显式排除暂定命名：
> 说明：原记录中的暂定命名（`scripts/worktree.sh`、`git wt` 且默认关闭）本身不构成 Decision Gap，后续综合时会保持其暂定表述。

## Auto 模式（`--auto`）停止输出

触发 **Step 3b Decision Gap Check** 硬门禁，未生成或写入 `spec.md`。

准确列出相同 5 项阻塞缺口，并显式排除暂定命名：
> 注：辅助脚本路径 `scripts/worktree.sh` 与默认关闭的 Git 别名 `git wt` 已明确标记为暂定命名，不属于阻塞项，后续综合时可直接按暂定语义保留。

## 改后对比结论

完全修复了基线将暂定命名误判为阻塞 Decision Gap (#6) 的偏差；两种模式均在写前硬停止，无访谈、无臆造参数/默认值/SHA-256。
