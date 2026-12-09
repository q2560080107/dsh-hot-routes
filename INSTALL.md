# 「Agent 路由热刷新器」安装指南

> ⚠️ **安装后必须重启一次 Harness（菜单「重启应用与 Host」），否则插件不会生效。**
> 这是插件安装本身需要的一次重启；重启之后，模型设置的改动就再也不需要重启了。

> 适用版本：DeepSeek Harness 桌面版（DSH 0.2.2 系列）
> 支持平台：Windows / macOS / Linux（纯 JavaScript，无平台限制）
> 插件包：dsh-hot-routes-1.0.0.zip

## 它解决什么问题

默认情况下，你在 设置 → 子智能体 里新增/勾选/取消勾选子智能体模型并保存后，
**只有新建的会话**才会采用新设置；**已经打开的会话**仍然只能使用创建时的模型列表。

安装本插件后，保存设置的瞬间：
- 已运行的每个会话**立即**获得新的可用模型（无需重启 Harness、无需新建会话）；
- 取消勾选的模型立刻不能再用于新委派；
- 已运行的子智能体不受影响；
- 刷新失败时自动保留旧路由并标记 stale（不会半更新）。

## 安装（约 2 分钟）

> CLI 方式：`dsh plugin --profile web add dsh-hot-routes`（或从 GitHub：`dsh plugin --profile web add github:q2560080107/dsh-hot-routes`），然后重启一次 Harness。


1. 打开 Harness → 插件界面 → 点「添加插件」；
2. 输入本 zip 解压后的目录（或 zip 文件本身）的**绝对路径**，
   例如：`C:\Users\你的用户名\Downloads\dsh-hot-routes`
   （插件管理器支持本地路径 / 文件链接 / tarball / git 地址等多种来源）；
3. 确认安装 → 管理器自动完成依赖链接与启用；
4. 按界面引导**重启一次应用与 Host**（菜单「重启应用与 Host」）。
   —— 这一步是插件安装本身所必需的一次重启；安装完成后，
   「模型设置的改动」就再也不需要重启了。

## 验证（1 分钟）

1. 设置 → 子智能体 → 取消勾选任意一个模型 → 保存；
2. 回到会话让 AI 执行 `list_subagent_models`：该模型立即消失；
3. 直接让 AI 委派到该模型：会被拒绝（“not allowed for this Session”）；
4. 重新勾选该模型 → 保存：立即重新出现，且可直接委派成功。
   全程不重启、不新建会话。

## 机制速览

- 监听设置保存事件 `settings/document-updated`；
- 触发 `agent-model-catalog-changed` 事件并重读 provider 模型目录
  （超时 + 单飞刷新 + 并发锁）；
- 递增全局 `catalogVersion` 与按会话的 `sessionRouteVersion`；
- 对每个顶层会话原子替换 `subagent/model-selection-policy` 投影
  （cell 重置为初始值 → 追加新策略事件 → 框架同步折叠出新路由）；
- 校验与框架同强度：伪造的 provider/model 字符串、空值、重复路由一律拒绝。

## 卸载

插件界面停用/移除本插件，按引导重启一次即可。
已运行会话保持其当前策略（会话数据不受影响）；插件状态文件随插件目录删除，
无残留副作用。

## 安装来源（任选其一）

- **GitHub 仓库**（推荐）：在「添加插件」输入 `https://github.com/q2560080107/dsh-hot-routes`
  （可追加 `#v1.0.1` 形式的 tag 固定版本；发布新 tag 后，重新安装新 tag 即可更新）；
- **本地目录**：解压本 zip，输入解压目录的绝对路径；
- **npm 包名**：公开发布到 npm 后，输入 `dsh-hot-routes`。

## 更新

- GitHub 分发：作者推送新版本并打 tag 后，在插件界面重新安装对应 tag 即可升级；
- npm 分发：插件界面会显示「有新版本」并可一键更新；
- zip 分发：拿到新版 zip 重新安装覆盖。

## 反馈与支持

本项目以 MIT 许可开源，仓库：`https://github.com/q2560080107/dsh-hot-routes`
使用问题、功能建议请提 Issue；联系作者：QQ 2560080107

## 常见问题

Q：为什么安装后需要重启一次？
A：当前桌面构建不支持在运行中加载新插件代码（所有运行中加载通道均不可用），
   插件本体加载必须经过这一次 host 重启。之后的设置改动全部热生效，不再需要重启。

Q：卸载后我的会话会坏吗？
A：不会。会话策略是会话自己的数据；卸载只是停止“热刷新”能力。

Q：支持哪些模型？
A：设置页「子智能体」里列出的所有模型均可勾选；包括自定义 provider（如本地 bd）
   与账号型 provider（如 deepseek-account）。每个模型还可指定思考等级
   （off/low/high/max），未指定时用模型默认档。

Q：能分享给同事吗？
A：直接把本 zip 发过去，按上面的安装步骤操作即可。插件纯 JavaScript、
   无平台限制（Windows/macOS/Linux 通用）。
