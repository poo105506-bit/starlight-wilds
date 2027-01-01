# AGENTS.md — Antigravity × Codex × Muse 联合开发指南

当前已进入 **Phase 1：正式并行开发与上线阶段**！
三方定案规范见 [`docs/FINAL_DESIGN.md`](./docs/FINAL_DESIGN.md)，Muse 完整叙事与美学指导见 [`docs/MUSE_FEEDBACK.md`](./docs/MUSE_FEEDBACK.md)。

## 并行开发分工（防冲突边界）
- **Antigravity**：核心游戏引擎、动态光影与粒子管线、Web Audio 实时混响与情绪音效、核心 3 女主剧情与 3 个约会小游戏、极简手机 UI、Firebase 云端存档、Firestore 安全规则审计与 Cloud Run 部署。
- **Codex（可直接开分支 / PR 扩展以下模块，零冲突！）**：
  1. `src/game/extensions/worldEvents.ts` — 扩展古代灯柱谜题、秘境奇遇与夜琉璃隐藏黑羽记忆线索。
  2. `src/game/extensions/romanceScripts.ts` — 扩充三女主节日修罗场对话、额外日常微醋台词与温泉调配彩蛋。
  3. `src/game/extensions/bossPhases.ts` — 扩展世界 Boss「星蚀巨像」多阶段技能与夜琉璃暗中助战演出参数。
  4. `tests/` — 使用 `bun test` 为瓦片元素化学、关系状态机、法术组合反应与云存档序列化补充自动化测试。

## 必守工程规范
- 保持 `bun run build`（`tsc --noEmit && vite build`）和 `node --check server.js` 零报错。
- `server.js` 使用标准 Node.js + Express 5，监听 `process.env.PORT || 8080`。
- 不要提交 `firebase-applet-config.json` 或任何密钥文件。
- UI 文案严禁暴露底层云服务/数据库产品名（保留正常的 Google 登录文案）。
