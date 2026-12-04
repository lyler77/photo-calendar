# 小红书 Skills 原始资料索引

两份原始文件由项目用户于 2026-12-04 上传并完成 ZIP 安全检查。完整原始二进制文件已存入用户 ChatGPT Library：/Photo Calendar/XHS Skills/。

| 原始文件 | 用途 | 版本 | SHA-256 | 原始来源 |
|---|---|---|---|---|
| redapp-cli-agent-skill-original.zip | 小红书小工具平台 CLI Agent 操作规范 | 文件未标注语义版本；目录内 Skill 名为 redapp-cli | ebc76d1a94258903a4b35726b7e25e94b452b824cd6d9cde0f2434e22900a4b3 | https://fe-video-qc.xhscdn.com/fe-platform-file/104101b8326rqruuj5006b6titltg00000000038l066g4 |
| minitool-zip-builder-1.11.1.skill | 小红书小工具离线 H5 / ZIP 构建开发规范 | 1.11.1 | b9e7ba8265963ed19301084e3f73d3a26ba21dcec0cea9e4dc127abc2b928ed7 | https://fe-static.xhscdn.com/minitool/20261117152455/minitool-zip-builder-1.11.1.skill |

## 读取说明

- .skill 文件本身是 ZIP 格式，可以用 ZIP 工具安全检查和解压。
- redapp-cli ZIP 中包含 __MACOSX 元数据；审阅时忽略隐藏文件和元数据，保留 redapp-cli/ 下的真实文件。
- 完整保留 SKILL.md、references/、scripts/ 和 agents/，不能只复制 SKILL.md。
- 重新解压时防止 Zip Slip：拒绝绝对路径、.. 路径、路径越界、符号链接和特殊文件。
- 原始 ZIP 不应放进最终小红书工具包；它们是开发参考资料，不是运行资源。
- 如需将 Skill 安装到 Codex / Claude Code 等本地 Agent，应在目标 Agent 技能目录中按该 Agent 的安装规范部署完整 Skill 目录。项目文档只记录来源和约束，不代表已经安装到任何本地 Agent。

项目级整理文档：../../XHS_MINITOOL_DEVELOPMENT_RULES.md
