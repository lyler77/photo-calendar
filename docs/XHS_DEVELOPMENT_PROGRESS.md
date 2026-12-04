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
