# 截图（Screenshots）

本目录存放插件的展示与测试截图，供 README、插件市场投稿使用。

## 建议截取的 4 张图

| 文件名 | 内容 | 说明 |
| --- | --- | --- |
| `01-plugin-manager.png` | 插件管理器中的 dsh-hot-routes 卡片（版本号可见） | 证明已安装/可更新 |
| `02-subagent-settings.png` | 设置 → 子智能体 的模型勾选页 | 证明"保存即热刷新"的操作入口 |
| `03-hot-refresh-demo.png` | 取消勾选某模型后，运行中会话立即被拒绝委派的错误提示 | 证明热刷新生效 |
| `04-resolve-route.png` | `resolve_subagent_route` 的实际返回（解析出 bd/[GPT]-gpt-6.2-astra） | 证明显示名→精确路由 |

## 截图注意事项（隐私）

- 只截**插件相关区域**：插件卡片、设置面板、工具输出；不要把侧边栏的会话标题、项目名、账号、聊天内容拍进去；
- 截完可以用画图/截图工具裁掉多余部分再保存；
- 不要包含 API Key、账号、手机号、公司/项目名称。

## 如何补充

1. 按上表截取并裁剪，保存到本目录（PNG）；
2. 在仓库根目录 README 的「截图」章节引用：`![插件管理器](docs/screenshots/01-plugin-manager.png)`；
3. 提交并推送到 GitHub（README 会直接在仓库页渲染图片）。
