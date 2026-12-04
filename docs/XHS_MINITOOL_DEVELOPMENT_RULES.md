# 小红书小工具迁移开发规范

> 项目：Photo Calendar / 照片月历  
> 整理日期：2026-12-04  
> 适用范围：小红书小工具适配、构建、验证和发布  
> 核心原则：完整保留现有 Web 产品功能目标；平台限制必须通过验证和适配处理，不得擅自删减功能。

## 1. 规范来源与优先级

本项目采用两份用户提供的 Skill：

1. **redapp-cli Agent Skill**：负责小红书 CLI 的安装版本门禁、环境与来源选择、查询、上传、预览、送审、编辑、登录和操作恢复。
2. **minitool-zip-builder 1.11.1 Skill**：负责把 H5 项目适配为小红书离线 H5 ZIP，包括容器 API、CSP、JS/CSS 兼容、资源、性能、打包与验收。

每次真正开始平台适配任务时，必须重新读取相关 Skill 原文，并获取小红书最新在线开发文档，与随包基线比较。**最新在线文档中明确面向开发者开放的契约优先于旧版 Skill 快照；Skill 中仍然有效的构建、性能、打包和工作流要求继续执行。** 若在线文档无法获取，必须说明未完成在线核验，才可按本地基线保守实现，不得声称使用了最新契约。

### 原始文件

原始上传文件的 SHA-256：

| 文件 | 版本 / 类型 | SHA-256 |
|---|---|---|
| 104101b8326rqruuj5006b6titltg00000000038l066g4.zip | redapp-cli Agent Skill ZIP | ebc76d1a94258903a4b35726b7e25e94b452b824cd6d9cde0f2434e22900a4b3 |
| minitool-zip-builder-1.11.1.skill | minitool-zip-builder Skill 1.11.1 | b9e7ba8265963ed19301084e3f73d3a26ba21dcec0cea9e4dc127abc2b928ed7 |

原始二进制文件已另存于用户 ChatGPT Library：/Photo Calendar/XHS Skills/。文件来源、目录检查和安全解压说明见 docs/references/xhs-skills/README.md。原始 ZIP 不属于小工具运行资源，不得放入最终上传 ZIP。

### 官方在线文档

- 小红书小工具容器能力清单：https://miniapp-sandbox.xiaohongshu.com/minitool/doc
- 本次检索到页面标注最近更新：2026-12-02；核对日期：2026-12-04。

在线文档可能继续更新。这里记录的是本次差异快照，不是永久能力承诺。

## 2. 两份 Skill 的职责

### minitool-zip-builder：开发和构建

负责离线 H5 产物与 ZIP 结构、HTML/CSS/JavaScript 与 CSP、平台 JS API 和设备能力、Android Chrome/WebView 兼容、媒体与静态资源、性能预算、自动审计和平台验收提醒。

主要参考：SKILL.md、references/js-api.md、zip-artifact-spec.md、device-capabilities.md、js-compatibility.md、css-compatibility.md、cross-platform-h5.md、performance-budget.md、offline-h5-performance/*。

### redapp-cli：平台操作

负责 CLI 动态版本门禁、Node/npm 与命令协议验证、环境和 source 选择、本地模拟器、上传 ZIP/图标/封面、手机预览二维码、查询审核状态、送审、修改基础信息和操作记录恢复。

不得把 ZIP 构建成功、上传成功或二维码生成成功混同为真机验证通过、审核通过或已发布。

## 3. Photo Calendar 项目级约束

1. **功能目标完整对齐现有 Web Photo Calendar。** 迁移是平台适配，不是重新做删减版产品。
2. 未经用户明确产品决策，不得删除、隐藏或弱化现有核心功能。若平台能力确实阻塞，先记录证据、提出替代实现和影响，再与用户讨论。
3. Web 正式产品和 main 保持稳定。小红书适配使用独立分支 / worktree 和独立构建入口；不得把小红书特有代码直接混入 Web 运行路径。
4. 日期、照片编排、月历绘制等纯业务逻辑可评估复用；平台存储、文件、导出和分享能力隔离在平台适配层。
5. 替换平台不支持的底层能力时只改必要部分，保持原业务规则和视觉，不顺手重做 UI。
6. 不新增账号体系、云端照片存储、跨设备同步、用户照片上传或其他未经产品决策批准的功能。小红书云存储当前为内测能力，不作为核心数据唯一依赖。
7. 统计不得采集照片内容、文件名或拍摄日期。现有 Umami 依赖外网；小红书容器禁止页面主动联网，不能原样保留客户端 Umami 请求。统计替代方案需单独评估，不得私自外传用户数据。
8. 不能验证的平台能力必须标记为未验证 / 待模拟器 / 待 Android / 待 iOS 验证，不得写成已支持。

## 4. Skill 1.11.1 与最新官方文档差异

本次检索到的官方在线文档标注 2026-12-02 更新，重要差异如下：

| 主题 | Skill 1.11.1 随包基线 | 最新在线文档 | 项目处理 |
|---|---|---|---|
| Dedicated Worker | device-capabilities.md 旧清单将 Worker 列为不可用；其他章节提示需核对 | 客户端 9.53+ 支持单个 classic Dedicated Worker；每页最多一个，页面隐藏 30 秒可能被回收；不支持 module / SharedWorker / Service Worker | 在线契约优先；只有确有收益时使用，并实现重建、取消和主线程降级 |
| 容器存储 | 本地快照已列 Storage 与文件系统 | 明确要求正常业务统一使用容器 Storage / 文件系统；浏览器存储只允许在明确低于 Storage 最低版本且确需兼容时走必要兼容；未知版本、缺 SDK / 方法、失败、拒绝或超额均不得回退 | 新实现优先容器 Storage / 文件系统；失败必须如实处理，不能悄悄切换 IndexedDB / localStorage |
| 平台 API | 本地 js-api.md 快照未完整覆盖最新 API 集合 | 还列出 getWindowInfo、getLocation、振动、陀螺仪、share、setKeepScreenOn 等，并分别设置版本门槛 | 每项功能实现前查在线 API 的完整参数、版本、权限、容器条件与错误码 |
| 静态资源优化 | 本地性能资料已提及平台托管资源 | 在线文档列出 9.53.3+ 静态资源优化；资源仍须在 ZIP 内并使用同源路径，不能直接访问 CDN | 仅作为平台分发优化，不是外网访问许可 |
| 系统 / 内核 | Skill 强调 Android Chrome / WebView 61 | 在线文档同时列出 Android 10+ / iOS 18.4+；Android 产物仍需兼容 Chrome / WebView 61 | 系统门槛、内核门槛和 JS API 客户端版本分别判断 |
| AI API | 本地基线不完整覆盖最新 AI 文本能力 | 在线文档列出 window.xhs.AI 文本生成，但属于内测加白；依赖内测 AI API 的工具尚不能通过第三方 Agent 上传 | Photo Calendar 当前不需要 AI，不接入该能力 |

在线文档还提示 deepseek-v4-flash 模型计划于 2026-12-07 00:00（北京时间）下线。当前 Photo Calendar 不依赖该模型；未来若引入平台 AI，必须重新核对模型契约和通知。

## 5. 小红书容器开发硬性要求

### 5.1 离线资源与 ZIP

- 页面、脚本、样式、图片、字体、音视频和静态数据必须随 ZIP 提供；页面不能直接请求外部服务。
- ZIP 根目录必须直接包含唯一入口 index.html，不能多套一层 dist 或项目目录。
- 只打包最终静态产物；排除 node_modules、.git、.DS_Store、source map、构建配置和无关文件。
- ZIP 不超过 10 MiB；建议不超过 2 MiB。解压后总量、文本文件、Base64 还要按 Skill 性能预算检查。
- 使用包内相对路径；禁止依赖外部 CDN、外部字体、在线图片或运行时远程脚本。
- 只允许 Skill / 在线文档列出的文件类型。

### 5.2 CSP 与脚本

- JS 必须放在包内 .js 文件，以经典外置脚本加载。
- 禁止内联 script、HTML 行内事件处理器（如 onclick=）、javascript: URI、eval()、new Function()、WebAssembly。
- 最终 ZIP 中不得保留 type=module、原生 import / export 或 top-level await；依赖顺序通过经典脚本入口组织。
- 内联 style 可用；CSS 文件必须为包内资源。
- 图片预览可使用 data: / blob:；音视频不能使用 data: / blob: 作为媒体源，必须使用容器允许的包内或本地文件路径。
- 不得使用 fetch / XMLHttpRequest、WebSocket、SSE、WebRTC 等绕过容器网络边界。

### 5.3 JS / CSS 兼容

- 最终 JavaScript 目标 ES2017 / Chrome 61；项目已有构建链时检查最终产物，不以源码语法或 build 成功代替兼容检查。
- Vite 构建目标按 Skill 要求至少覆盖 es2017 / chrome61；需要经典脚本输出，不能默认沿用 Web 版模块产物。
- CSS 使用 Chrome 61 基线 + 能力检测增强；对 aspect-ratio、clamp()、:has()、逻辑属性、Container Queries、动态视口单位等现代能力提供局部回退。
- Flex gap 必须做实际布局行为检测，不能仅靠 CSS.supports()。
- 触摸端关键操作不能依赖 hover；处理软键盘、安全区、窗口尺寸变化和滚动。

### 5.4 设备与平台能力

- 只通过官方公开的 window.xhs API 使用平台能力；不调用私有 bridge，不猜测未公开 API。
- 调用前检查容器命名空间、具体方法、最低客户端版本、授权和容器条件；每次调用仍需处理失败。
- 图片选择通过 input type=file；系统选择器只支持图片和视频，不能依赖它选择任意文件。
- 浏览器定位、剪贴板、蓝牙 / USB / HID / Serial、Web 传感器、WebSocket / SSE / WebRTC、Service Worker、SharedWorker、requestFullscreen、window.open、下载链接等按最新能力清单处理；禁用能力不得用 polyfill、私有接口或外网请求绕过。
- 在线文档对 Worker 的新规则见第 4 节；不能机械套用旧 Skill 中过时的“所有 Worker 禁用”表述。
- 容器版本未知、window.xhs 缺失、方法缺失、权限拒绝、超额或 API 调用失败，都不能伪装成成功，也不能因此自动回退到浏览器存储。

## 6. Photo Calendar 功能迁移对照

以下功能目标必须保留。“待验证”表示要在真实容器确认，不代表可以删掉。

| Web 现有功能 | 小红书适配方向 | 必须验证 / 风险 |
|---|---|---|
| 单日添加、替换、删除照片 | 保留原有日期与照片关系；通过平台选图入口读取文件 | 选图回调、文件读取、HEIC 处理、照片大文件内存 |
| 批量导入、连续日期填充、拖动调整、冲突处理 | 保留现有批量规则和冲突决策，不简化交互 | 多图导入限制、选择器返回顺序、拖动手势、长任务和内存 |
| EXIF 拍摄日期读取 | 在本地处理用户选中的图片文件 | 不依赖网络；核对 exifr 等依赖的体积、ES2017 兼容和读取准确性；读不到仍可手动安排日期 |
| 月历主题、背景、颜色和字体 | 保留现有主题系统，资源全部本地化 | 字体与图片白名单、资源体积、旧内核 CSS 回退 |
| 单月 JPG 导出 | 保留 Canvas 绘制和导出 | canvas.toDataURL / writeTempFile / saveImageToPhotosAlbum 链路、权限和大图限制 |
| 全年横版 / 竖版导出 | 保留两种版式与完整导出 | Canvas 尺寸、内存峰值、生成时间、保存流程和分批策略 |
| 本地草稿、照片与样式持久化 | 小型 JSON 元数据用 Storage；照片和二进制文件用文件系统 | Storage 单 key 1 MiB、总量 10 MiB；文件系统从 miniToolEnv.userDataPath 获取路径；卸载 / 清数据后不保证保留 |
| 动态月历 MP4 | **必须保留 MP4 功能目标并专项验证**，不可因未知直接删除 | 当前官方文档明确 MP4 临时文件写入和视频笔记媒体字段，但本次检索未找到对 canvas.captureStream() / MediaRecorder 的明确承诺。必须在平台模拟器、Android、iOS 做最小录制验证，并研究合规替代编码方案、耗时、包体和内存。writeTempFile 能写 MP4 不等于它能编码 MP4；postNote 唤起视频发布页不等于保存到系统相册 |
| 分享 / 保存 | 图片评估 saveImageToPhotosAlbum、share；视频发布评估 postNote | share 当前限定卡片或图片且仅全屏容器；postNote 成功只代表唤起发布页，不代表发布成功。不能将图片分享能力误认为 MP4 相册保存能力 |
| 匿名使用统计 | 不直接沿用 Web Umami 网络请求 | 页面不能主动联网；不采集照片内容、文件名、拍摄日期。先确认平台是否提供合规的创作者侧数据；没有可靠替代时明确标记不支持，不自行外传 |

### 容器存储迁移原则

- Storage JS API：客户端 9.46+；data 使用 JSON 字符串；单 key 最大 1 MiB、单工具总量最大 10 MiB。
- 文件系统 JS API：客户端 9.49+；持久目录根路径来自 miniToolEnv.userDataPath，不得硬编码、解析或改写端上文件句柄。
- 大文件 / 二进制照片优先文件系统，不把图片 Base64 塞入 Storage 或代码包。
- writeTempFile 用于将 Base64 写入临时文件，临时文件不能作为长期持久化路径；需要持久化时按官方文件系统 API 保存。
- 更新已有工具时先调查是否需要迁移旧浏览器存储数据；迁移只做一次性读取并写入容器存储，成功后不再继续读写旧浏览器存储。
- API 失败不能自动以空草稿覆盖旧数据；读取失败与确实无数据必须区分。

## 7. 开发工作流

1. 确认在小红书适配分支 / worktree 中工作，不修改 Web 主线。
2. 先读本文件、docs/AGENTS.md、当前 PRD、决策日志、进展和任务文档。
3. 从原始 ZIP 重新读取完整 SKILL.md 和当前任务相关 references；不得只看本文件摘要。
4. 获取最新官方能力清单，记录更新时间；与随包 js-api.md / device-capabilities.md 做语义差异比较。若不能访问，标注在线核验未完成。
5. 仅在存在与当前任务相关的公开新增能力或限制变化时，简洁告知用户；不把内部、预留或未公开能力当作可用能力。
6. 为每项 Web 功能记录目标平台 API、替代方案、版本门槛、失败路径和验证状态。不能确定的先做最小验证，不删除功能。
7. 出码前先设计首屏、关键资源和核心就绪条件；再分离共享 core、Web adapter 和 Xiaohongshu adapter。
8. 逐项适配，只替换平台不支持的底层能力，保持原业务规则和视觉。
9. 构建 Chrome 61 / ES2017 经典脚本产物，检查 CSP、禁用 API、资源引用、入口路径和包体。
10. 生成候选 ZIP，根目录直接包含 index.html；用 Skill 的 Node / Python 审计脚本，修复全部错误。
11. 同一 ZIP 在创服平台模拟器、Android 真机、iOS 真机验证。普通浏览器直运行不能作为平台验收依据。
12. 记录构建命令、ZIP SHA-256、大小、审计结果、设备 / 系统 / 客户端版本、测试步骤、已知问题和未测项。

## 8. redapp-cli 操作安全门禁

- 使用 redapp 前，先从 Skill 目录运行 scripts/ensure-cli.mjs 动态版本门禁；只接受 CLI_VERSION_JSON.status 为 current、installed 或 updated。error、字段缺失或输出无法解析时停止。
- 门禁执行时使用当前进程专用、用户可写的 npm prefix/cache；不永久修改用户 npm 配置。
- 所有 Agent 发起的 CLI 调用均显式加 --agent；按实际触发口令一致使用 prod / beta 环境。--env beta 与 npm beta tag 是两回事。
- 当前联调来源 thirdAgent 只用于适用的查询 / 预览 / 送审 / 编辑命令；不得误用 web 或把示例值当通用来源。
- 业务写入先 --dry-run，核对真实 RESULT_JSON.plan 的账号、环境、网关、来源、目标、payload 和 planHash，再按用户授权确认。
- 送审必须先为本次内容生成二维码并交付用户扫码；只有用户明确回复本次预览通过后才能 submit --confirm。已授权送审不替代预览通过。
- submitted 只表示送审被接收，不代表审核通过或已发布。
- 不擅自登录、上传、预览、送审、编辑或修改用户已有作品；不执行 Skill 未提供的删除 / 下架 / 源码下载等操作。
- 多步骤任务按 references/session.md 维护脱敏操作记录；token、Cookie、授权密钥、完整登录链接不得落盘。

## 9. 验收清单

### 静态检查

- [ ] 所有现有 Web 功能都有实现或明确的待验证状态，没有无声删减
- [ ] 唯一 index.html 位于 ZIP 根目录
- [ ] 无外网请求、外部资源、禁用 API、动态执行、WASM 或未授权能力
- [ ] JS 为经典脚本且最终产物符合 ES2017 / Chrome 61
- [ ] CSS 有 Chrome 61 基线和必要的局部增强回退
- [ ] 所有资源均存在于 ZIP，路径正确，文件类型合规
- [ ] ZIP ≤10 MiB；建议 ≤2 MiB；文本 / Base64 风险阈值符合 Skill
- [ ] Storage / 文件系统有容量、错误、低版本和数据恢复策略
- [ ] 图片导出、全年导出、动态 MP4 各自有独立检查记录
- [ ] 未把源码构建成功当作模拟器 / 真机兼容证明

### 运行验证

- [ ] 平台模拟器完成核心功能操作
- [ ] Android 真机扫码验证相同 ZIP
- [ ] iOS 真机扫码验证相同 ZIP
- [ ] 图片选择、EXIF、批量冲突、草稿恢复、月历 JPG、全年横竖版导出均实测
- [ ] 动态月历 MP4 单独记录编码、预览、保存 / 发布链路及失败回退
- [ ] 长时间运行、后台切回、大图、软键盘、安全区和横竖屏已检查
- [ ] 所有未测项明确列出，没有虚报通过

## 10. Agent / 新对话接续

开始任何小红书相关工作前，先读取本文件和 docs/AGENTS.md。涉及具体容器 API 时重新读取 Skill 原文和最新官方文档。若原始文件无法访问，主动告诉用户并请求重新提供；不得声称仍记得完整 Skill 内容。

本文件是项目级索引与约束，不替代 Skill 原文，也不等于已把 Skill 安装进 ChatGPT、Codex、Claude Code 或其他 Agent 的原生技能目录。
