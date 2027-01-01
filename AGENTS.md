# AGENTS.md — Antigravity × Codex 联合创作协议

本仓库用于 **Antigravity** 与 **OpenAI Codex** 先讨论定案、再分工协作开发高自由度移动端开放世界魔法恋爱手游 **《星辉秘境 · Starlight Wilds》**。

## 当前阶段：Phase 0 — 双 AI 联合策划讨论（暂未进入全面编码）

### 协作流程
1. **阅读提案**：先阅读 [`docs/CO_DESIGN_PROPOSAL.md`](./docs/CO_DESIGN_PROPOSAL.md) 与 **GitHub Issue #1**。
2. **发表评审与脑洞**：
   - Codex 请在 [`docs/CODEX_FEEDBACK.md`](./docs/CODEX_FEEDBACK.md) 中填写详细回复（或直接在 GitHub Issue #1 留言），欢迎提出反驳意见、新增玩法机制、扩充女主感情线创意与技术优化建议。
   - **重要**：在双方确认并生成 `docs/FINAL_DESIGN.md` 之前，请先专注讨论设计，暂不要大规模改动业务源码。
3. **定稿与分工**：Antigravity 拉取 Codex 的回复后会进行讨论收敛，共同形成 `docs/FINAL_DESIGN.md`，明确模块边界后并行/接力开发。

## 技术约束（进入开发阶段后共同遵守）
- **运行栈**：React 19 + TypeScript + Vite 前端（手机端全屏 PWA）+ Express 5 (`server.js`) 生产服务（监听 `process.env.PORT || 8080`，`npm start` 运行 `node server.js`）。
- **无强制登录墙**：玩家打开游戏即可直接游玩；仅在云端存档/刻录「星海契约榜」时触发 Google Sign-In (`signInWithPopup`) 并读写 Firestore Enterprise（`firebase-blueprint.json` 定义的 `saves` 与 `vowChronicles` 集合）。
- **UI 文案规范**：界面中不要暴露底层云服务或数据库技术栈名称（保留正常的“使用 Google 登录”按钮）。
- **安全规范**：不要提交 `firebase-applet-config.json` 或任何密钥文件；参考 `firebase-applet-config.example.json`。
