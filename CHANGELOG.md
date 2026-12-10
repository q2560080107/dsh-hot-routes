# Changelog / 更新日志

## 1.1.1

- 状态文件迁出包目录：默认写到 `~/.dsh/hot-routes/state.json`（可用环境变量 `DSH_HOT_ROUTES_STATE_DIR` 覆盖），
  旧位置自动迁移，npm 更新不再重置 catalogVersion。
- 新增在线更新检查：启动时异步查询 npm registry 最新版本，结果写入状态（`latestVersion` / `updateAvailable` / `lastUpdateCheckAt`），离线或未发布只记一行日志。
- 测试新增 5 项（S1/S2/U1/U2/U3），合计 21 项全部通过。


## 1.1.0

- 新增模型可调用的工具 `resolve_subagent_route`：把模型显示名/模糊描述解析成会话允许列表里的精确 `(provider, model)`。
  修复真实问题：模型把 `[GPT]-gpt-6.2-astra` 的方括号前缀当成 provider，构造 `{provider:"GPT"}` 被授权校验拒绝。
- 解析规则：精确 model id（1000）＞精确 provider（900）＞model id 包含（500+）＞查询包含 model id（400）＞分词全命中（300+）；
  无命中时回退列出全部已保存路由并提示使用精确 id。
- 测试新增 6 项（R1–R6），合计 16 项全部通过。


## 1.0.4

- 新增浏览器半区（`dsh.client`）：插件启动后，GUI 右下角弹一次提示「已启用」（按版本去重，可点击关闭）。
- 用于解决「装完不知道是否生效」的问题。


## 1.0.3

- 安装引导强化：插件描述、README、INSTALL 顶部均醒目提示「安装后需重启一次 Harness」。
- 状态与事件携带 `pluginVersion`（1.0.2 引入），便于确认更新是否生效。


## 1.0.1

- 版本号演练：验证 GitHub tag 分发下的更新流程。
- 发布说明：安装时使用 `#v1.0.1` 固定版本即可升级到本版本。

## 1.0.0

- 首个公开版本：保存子智能体模型设置后，正在运行的会话立即热刷新可委派路由。
- 事件 `agent-model-catalog-changed`、catalogVersion / sessionRouteVersion、超时/单飞/并发锁、原子替换、失败 stale 回退。
- 测试 13/13 通过；支持 Windows / macOS / Linux。
