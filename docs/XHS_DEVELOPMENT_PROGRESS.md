# 小红书适配开发记录

## 当前开发入口

- 分支：`feat/xhs-minitool-adaptation`
- Web 入口仍为根目录 `index.html` 与 `vite.config.js`。
- 小红书离线包入口为 `xhs/index.html`，独立构建配置为 `vite.config.xhs.js`。
- 构建输出：`dist-xhs/`；最终 ZIP 必须直接压缩该目录内容，确保 `index.html` 位于 ZIP 根目录。
- 小红书入口使用 Vite library IIFE 构建，目标 ES2017 / Chrome 61，避免 Vite 默认输出 module script。

## 已完成的第一阶段基础

- 增加独立小红书入口和 IIFE 构建配置，不改 Web 入口。
- 增加容器 API 适配层：客户端版本读取、Storage / 文件系统门槛、照片与背景图片持久化、图片保存相册、MP4 带入视频笔记发布页。
- 照片文件使用版本化路径写入，索引确认成功后再清理旧文件；未变化的照片与背景图复用原文件路径，避免切换月份时重复写入大图。
- 小红书构建入口通过独立 Vite 配置输出单个 IIFE 脚本和外置 CSS；专用 draft adapter 从小红书包中排除 IndexedDB 实现。
- Chrome 61 兼容 CSS 已隔离到 `xhs/compat.css` 与 `xhs/main.js`，不再改写 Web 端样式；包含 Flex gap 实际布局检测、媒体比例回退、安全区回退和旧内核焦点样式。
- 小红书导出界面已切换为容器语义：图片保存到系统相册；动态视频通过 postNote 带入视频笔记发布页；文案改为可长按选择复制。
- 小红书隐私说明不显示 Web Umami 统计内容；首次使用引导状态写入容器 Storage。
- 容器能力缺失、版本未知、权限失败或写入失败时明确报错；不回退到 IndexedDB / localStorage。
- 照片与背景图片使用文件系统；草稿索引使用容器 Storage；文件先写入新路径，索引确认写入后再清理旧文件，避免保存失败覆盖旧作品。

## 当前阻塞 / 待验证

1. **本地完整构建**：当前执行环境无法解析 GitHub 域名，不能克隆仓库和安装 npm 依赖；已把 Web + XHS 两套构建、静态审计与 ZIP 产物上传加入 GitHub Actions，等待 PR CI 结果。
2. **动态 MP4 编码**：官方公开文档未明确承诺 `canvas.captureStream()` / `MediaRecorder`。代码保留现有 MP4 实现，需在创服模拟器、Android、iOS 验证，不以 `writeTempFile` 支持 MP4 推断编码能力。
3. **真机持久化**：Storage / 文件系统 API 需在容器验证真实返回结构、分片边界、读写性能、可用空间及大照片内存峰值；代码已按官方返回值校验 writtenBytes / bytesRead，并在写入前检查文件系统容量。
4. **旧版兼容**：当前不启用浏览器存储回退。客户端版本未知或低于 Storage 9.46 / 文件系统 9.49 时明确提示升级；是否需要额外支持旧版本，待实际用户设备覆盖率评估。
5. **导出交互**：图片保存、视频发布页和文案选择 UI 已接入容器动作；仍需在真实容器验证 API 调用、权限弹窗、文件体积与用户取消路径。

## 最近一次构建产物

- GitHub Actions：run #85，全部步骤成功。
- PR head：`a5809e9a385c8251f1176e97cccd9693c95d21c9`。
- ZIP：`photo-calendar-xhs.zip`，100,001 bytes。
- SHA-256：`89ab3ca39b1edf7378338c401bd0916851c764f6e874443b801c56d76d98d039`。
- 本地对下载产物执行了 ZIP 目录检查、`node --check` 和禁止 API 字符串扫描；未发现 IndexedDB、localStorage、clipboard、fetch、XHR、eval、new Function 等代码。
- Chrome 61 样式回退已加入包内，但仍未在 Chrome 61 / Android 8.1 实机或模拟器验证。

## 绝不误报

- GitHub 分支提交或 Actions 构建通过不代表平台模拟器、Android、iOS 已通过。
- `postNote` 成功只代表唤起笔记发布页，不代表笔记发布成功。
- 小红书容器不沿用 Web Umami 外网统计请求。

## 2026-12-04 真机反馈修正

- 页面顶部间距改为读取小红书容器 `miniTool.getWindowInfo()`：按安全区顶部与胶囊 / 原生按钮矩形计算内容起点，读取失败时保留 30px 兜底；不再依赖固定 30px 作为唯一适配。
- 动态视频发布改为通过 `postNote({ title, content, pageType, mediaInfo })` 同时带入标题、默认正文与 MP4；默认正文沿用产品已有月历文案风格。
- 按 2026-12-02 官方小工具能力清单，`miniTool` 公开相册保存接口只有 `saveImageToPhotosAlbum`，没有视频保存接口；已移除未公开的 `saveVideoToPhotosAlbum` 探测与对应按钮，不再向用户展示不可用操作。
- 以上修改已提交至适配分支；顶部避让、发布页正文预填仍需用户在 iPad 小红书客户端实测，不能以 CI 构建成功代替真机验证。


## 2026-12-04 当前状态补记（以本节为准）

### 当前分支与审核状态

- 开发分支：`feat/xhs-minitool-adaptation`。
- 对应 PR：[#13 — feat: adapt Photo Calendar for Xiaohongshu mini-tool](https://github.com/lyler77/photo-calendar/pull/13)。
- PR 状态：Open / Draft，目标分支为 `main`，尚未合并。
- 当前代码提交：`d88d760a4a797ef6fa8b91cac3a327910a57c157`。
- 用户已将小工具提交至小红书平台，当前状态为等待审核。审核结果尚未产生，不能记录为审核通过或正式上线。

### 最近构建产物

- GitHub Actions Run：[#101](https://github.com/lyler77/photo-calendar/actions/runs/47286022067)。
- 构建结论：success。
- Artifact：`photo-calendar-xhs`，Artifact ID `15816588711`。
- Artifact 大小：约 89,451 bytes。
- SHA-256：`79ddcaf20a3985324261dedb03363d95def48000b2d0499dedc7bad4c9c2e108`。
- 对应提交：`d88d760a4a797ef6fa8b91cac3a327910a57c157`。
- 本次构建已包含动态顶部安全区适配、视频笔记正文预填、移除未公开的视频保存相册入口等改动。

> Run #101 已取代前文 Run #85 作为当前最近一次构建记录；Run #85 保留为历史记录。

### 最近真机反馈与处理

- 页面顶部内容位置改为读取容器窗口安全区及原生胶囊 / 按钮矩形计算；用户在 iPad 小红书客户端体验后反馈目前问题不大。
- 动态 MP4 在笔记发布流程中的使用已由用户实际验证：进入笔记发布页后，视频能够正常播放。
- 小工具内的动态预览使用 Canvas 动画，不依赖在 WebView 中直接播放 MP4。
- 根据当时查阅的官方小工具能力清单，公开相册保存能力包含图片保存接口，未发现视频保存相册接口；因此已移除未公开的视频保存按钮。视频仍可通过笔记发布流程使用。
- 视频笔记发布正文已通过 `postNote` 的 `content` 参数预填默认文案，用户可在发布页编辑。

### 当前待办

1. 等待小红书平台审核结果。
2. 若审核驳回，按具体审核意见修复并重新提交。
3. 若审核通过，进行正式上线后的真实账号验证，覆盖首次打开、选图、编辑、静态导出、动态导出及取消 / 失败路径。
4. 检查小红书后台是否提供访问来源、访问量及使用数据；不要假设网页 Umami 自定义事件可直接用于小工具。
5. 在平台能力和隐私规则允许的范围内，再决定是否需要小工具端自定义事件统计。
6. 真实用户使用一段时间后，基于数据和反馈决定是否调整首页、引导或制作流程。

### 发布边界

- 当前状态是“已提交审核，等待审核”，不是“已审核通过”或“已正式上线”。
- GitHub Actions 构建成功不代表小红书审核通过。
- 小红书审核通过也不代表所有机型和所有边界场景均已验证。
- PR #13 继续保持 Draft，未经用户明确要求不合并到 `main`。
