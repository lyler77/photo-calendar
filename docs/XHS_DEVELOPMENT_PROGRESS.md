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
- 容器能力缺失、版本未知、权限失败或写入失败时明确报错；不回退到 IndexedDB / localStorage。
- 照片与背景图片使用文件系统；草稿索引使用容器 Storage；文件先写入新路径，索引确认写入后再清理旧文件，避免保存失败覆盖旧作品。

## 当前阻塞 / 待验证

1. **本地完整构建**：当前执行环境无法解析 GitHub 域名，不能克隆仓库和安装 npm 依赖；需依赖 GitHub Actions 构建结果验证 IIFE 产物。
2. **动态 MP4 编码**：官方公开文档未明确承诺 `canvas.captureStream()` / `MediaRecorder`。代码保留现有 MP4 实现，需在创服模拟器、Android、iOS 验证，不以 `writeTempFile` 支持 MP4 推断编码能力。
3. **真机持久化**：Storage / 文件系统 API 需在容器验证真实返回结构、分片边界、读写性能、可用空间及大照片内存峰值。
4. **旧版兼容**：当前不启用浏览器存储回退。客户端版本未知或低于 Storage 9.46 / 文件系统 9.49 时明确提示升级；是否需要额外支持旧版本，待实际用户设备覆盖率评估。
5. **导出交互**：图片保存、视频发布页、复制文案等 UI 文案仍需下一阶段接入容器动作。

## 绝不误报

- GitHub 分支提交或 Actions 构建通过不代表平台模拟器、Android、iOS 已通过。
- `postNote` 成功只代表唤起笔记发布页，不代表笔记发布成功。
- 小红书容器不沿用 Web Umami 外网统计请求。
