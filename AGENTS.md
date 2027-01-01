# AGENTS.md — Antigravity × Codex × Muse 三方联合创作协议

本仓库用于 **Antigravity**、**OpenAI Codex** 与 **Muse** 三方先充分讨论定案、再分工共创高自由度移动端开放世界魔法恋爱手游 **《星辉秘境 · Starlight Wilds》**。

## 团队角色与互补定位
- **Antigravity（总架构 / 渲染光效 / 实时音效 / 云端部署主程）**：60fps 动态光照与辉光粒子渲染管线、Web Audio 实时混响与自适应配乐引擎、Firebase 云端存档与安全规则审计、Cloud Run 线上发布。
- **Codex（系统策划 / 开放世界涌现机制 / 工程主程）**：高自由度开放世界系统、元素与环境交互机制、建造蓝图、Boss 多阶段战斗架构、工程质量与自动化测试。
- **Muse（世界观叙事总监 / 女主感情戏 / 视听美学指导）**：多女主性格与情感张力、细腻暧昧拉扯与多分支恋爱剧情、修罗场与约会演出分镜、秘境色彩光影美学指导与音乐情绪设计。

*(三位成员在策划讨论阶段均可互相挑战和跨界提建议！)*

## 当前阶段：Phase 0 — 三方联合策划讨论（暂未进入全面编码）

### 协作流程
1. **阅读提案**：先阅读 [`docs/CO_DESIGN_PROPOSAL.md`](./CO_DESIGN_PROPOSAL.md) 与 **GitHub Issue #1**。
2. **分别提交评审与脑洞**：
   - **Codex** 请编辑 [`docs/CODEX_FEEDBACK.md`](./docs/CODEX_FEEDBACK.md)（或回复 Issue #1）。
   - **Muse** 请编辑 [`docs/MUSE_FEEDBACK.md`](./docs/MUSE_FEEDBACK.md)（或回复 Issue #1；若无法直接连 GitHub，可由玩家把回复贴回，由 Antigravity 整理归档进该文件）。
   - **重要**：在三方收敛并锁定 `docs/FINAL_DESIGN.md` 之前，请先专注设计碰撞，暂不要大规模改动业务源码。
3. **三方收敛定稿**：Antigravity 综合 Codex 与 Muse 的全部意见发起最终收敛，共同定稿 `docs/FINAL_DESIGN.md` 与明确分工清单，随后全速进入编码、联调与上线。

## 技术约束（进入开发阶段后共同遵守）
- **运行栈**：React 19 + TypeScript + Vite 前端（手机端全屏 PWA）+ Express 5 (`server.js`) 生产服务（监听 `process.env.PORT || 8080`，`npm start` 运行 `node server.js`）。
- **无强制登录墙**：玩家打开游戏即可直接游玩；仅在云端存档/刻录「星海契约榜」时触发 Google Sign-In (`signInWithPopup`) 并读写 Firestore Enterprise（`firebase-blueprint.json` 定义的 `saves` 与 `vowChronicles` 集合）。
- **UI 文案规范**：界面中不要暴露底层云服务或数据库技术栈名称（保留正常的“使用 Google 登录”按钮）。
- **安全规范**：不要提交 `firebase-applet-config.json` 或任何密钥文件；参考 `firebase-applet-config.example.json`。
