# 星辉秘境 · Starlight Wilds

> **Antigravity × Codex × Muse 三方联手共创** — 高自由度开放世界魔法建造 × 多女主深度感情线手机网页游戏（PWA）。

## 三方共创成果
- **Muse（叙事美学与感情戏灵魂总监）**：确立“恋爱本身就是建造材料、探索奖励与战斗系统”总纲、7 档关系状态机、3 位反差灵魂女主 + 夜琉璃影子伏笔、4 种性格光源 + Rim Light + 关系驱动变色极光、碎片化女主 4 音符动机与 390×844 极简通透手机布局（见 [`docs/MUSE_FEEDBACK.md`](./docs/MUSE_FEEDBACK.md)）。
- **Codex（核心事件架构 & 数据扩展主程）**：构建零耦合语义事件总线 `src/core/`（`GameEventBus` + `EnvironmentSystem` 蒸汽帷幕 / 霜电回路 / 余烬蔓延）及 PR #2 扩展（`worldEvents.ts`、`romanceScripts.ts`、`bossPhases.ts` 与 `tests/extensions.test.ts` 单元测试）。
- **Antigravity（60fps 渲染引擎 / Web Audio / UI / 云端部署主程）**：实现双通道 Canvas 2D 动态光影管线、实时立体声混响合成音频、动态微动作立绘与视觉小说剧场、4 套系统联动约会小游戏、四幕星海誓约仪式、Firebase 云端存档、Firestore 安全规则独立审计及 Cloud Run 线上发布。

## 本地运行与测试
```bash
bun install
bun test tests/extensions.test.ts
bun run dev
```

## 生产构建与启动
```bash
bun run build
npm start
```
