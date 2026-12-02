# 照片月历

**把照片放回日历，让日子重新有迹可循。**

照片月历是一款轻量的在线照片整理与月历制作工具。选择照片、安排日期、调整样式，就能把日常片段整理成一张月历，也可以导出单月或全年作品。

<p align="center">
  <a href="https://calendar.islandzero.cn"><strong>打开照片月历 →</strong></a>
</p>

## 产品介绍

手机里存着很多照片，却常常没有时间整理。照片月历希望提供一种简单、轻松的方式：不必写日记，也不用逐张整理相册，只要把照片放进日期格子里，就能重新看见那些平凡日子。

- **在线体验：** https://calendar.islandzero.cn
- **产品形态：** 移动端优先的 Web 应用
- **当前版本：** V1.2

## 功能

- **月历编辑：** 按日期添加、查看、更换和删除照片，每天保留一张代表照片。
- **批量导入：** 一次选择多张照片，按起始日期和选择顺序安排；可预览结果、修改日期，也可选择替换已有照片或只填入空日期。
- **多种主题：** 提供白色、紫色、蓝色和粉色配色。
- **个性化背景：** 支持上传自定义背景图。
- **作品导出：** 支持单月、全年横版和全年竖版月历导出。
- **本地保存：** 照片与月历草稿保存在当前设备的浏览器中，无需注册账号。

## 隐私与数据

照片内容和月历草稿保存在当前设备的浏览器中，不会上传到产品服务器。产品会统计页面访问量及部分操作情况，用于了解使用情况、改进体验；统计信息不包含照片内容、文件名或拍摄日期。

由于作品保存在本地浏览器，清理浏览器数据或更换设备可能导致作品丢失。建议及时导出并妥善保存。

## 技术栈

- [Vue 3](https://vuejs.org/)
- [Vite](https://vite.dev/)
- [exifr](https://github.com/MikeKovarik/exifr) — 读取照片拍摄日期
- IndexedDB — 在浏览器本地保存月历草稿
- Canvas — 生成月历图片

## 本地运行

需要安装 Node.js（建议使用 LTS 版本）。

```bash
git clone https://github.com/lyler77/photo-calendar.git
cd photo-calendar
npm install
npm run dev
```

启动后，按终端提示打开本地开发地址。

构建生产版本：

```bash
npm run build
```

本地预览构建结果：

```bash
npm run preview
```

## 项目文档

项目的产品需求、设计决策、版本记录和开发进度统一维护在 `docs/` 目录：

- [更新日志](docs/CHANGELOG.md)
- [产品决策记录](docs/DECISION_LOG.md)
- [项目进展与交接说明](docs/PROGRESS.md)
- [开发任务清单](docs/TASKS.md)

---

由 [Island Zero](https://islandzero.cn) 制作。
