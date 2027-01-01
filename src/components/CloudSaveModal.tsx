import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { getStandaloneBrowserUrl, isEmbeddedFrame } from '../firebase';
import { HEROINE_MAP, STAGE_META } from '../game/heroines';
import { HudSnapshot, VowChronicleRecord } from '../game/types';

interface CloudSaveModalProps {
  hud: HudSnapshot;
  user: User | null;
  chronicles: VowChronicleRecord[];
  busy: boolean;
  statusMsg: string | null;
  authFallbackNeeded: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveCloud: () => void;
  onLoadCloud: () => void;
  onPublishVow: (vowMessage: string) => void;
  onUpdatePlayerName: (name: string) => void;
  onClose: () => void;
}

export const CloudSaveModal: React.FC<CloudSaveModalProps> = ({
  hud,
  user,
  chronicles,
  busy,
  statusMsg,
  authFallbackNeeded,
  onSignIn,
  onSignOut,
  onSaveCloud,
  onLoadCloud,
  onPublishVow,
  onUpdatePlayerName,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState(hud.player.name);
  const [vowNote, setVowNote] = useState('在星辉秘境点亮了满城灯火，明年也要一起看星星。');
  const activeDef = HEROINE_MAP[hud.activeHeroineId];
  const activeSt = hud.heroines[hud.activeHeroineId];
  const embedded = isEmbeddedFrame();

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="bottom-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-handle" />
        <div className="drawer-header">
          <div>
            <h3>☁️ 星辉云端存档 & 星海契约榜</h3>
            <p className="muted-xs">同步你的开放世界家园、法术配置与所有女主羁绊进度</p>
          </div>
          <button className="icon-chip" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="cloud-account-row">
          <input
            className="text-input"
            value={nameInput}
            maxLength={32}
            placeholder="你的星旅者昵称"
            onChange={(e) => {
              setNameInput(e.target.value);
              onUpdatePlayerName(e.target.value);
            }}
          />
          {user ? (
            <button className="chip-btn" onClick={onSignOut} disabled={busy}>
              退出 ({user.displayName || '已登录'})
            </button>
          ) : (
            <button className="chip-btn accent" onClick={onSignIn} disabled={busy}>
              Sign in with Google
            </button>
          )}
        </div>

        {(embedded || authFallbackNeeded) && (
          <div className="notice-banner">
            <span>若当前内嵌窗口拦截了登录弹窗，请在新标签打开：</span>
            <a
              href={getStandaloneBrowserUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-link"
            >
              Open in Browser to Sign In
            </a>
          </div>
        )}

        <div className="romance-action-grid">
          <button className="primary-glow-btn" onClick={onSaveCloud} disabled={busy}>
            {busy ? '同步中...' : '☁️ 保存当前进度到云端'}
          </button>
          <button className="secondary-btn" onClick={onLoadCloud} disabled={busy}>
            📥 读取云端存档
          </button>
        </div>

        {statusMsg && <div className="status-banner">{statusMsg}</div>}

        <div className="mini-label">💍 铭刻你们的星海誓约（展示在公开契约榜）</div>
        <div className="vow-publish-row">
          <input
            className="text-input"
            value={vowNote}
            maxLength={140}
            placeholder={`写下对${activeDef.name}的一句誓约或家园感言...`}
            onChange={(e) => setVowNote(e.target.value)}
          />
          <button
            className="chip-btn accent"
            disabled={busy || !vowNote.trim()}
            onClick={() => onPublishVow(vowNote)}
          >
            刻录誓约
          </button>
        </div>

        <div className="mini-label">
          ✨ 星海契约榜（{user ? `已同步 ${chronicles.length} 条誓约` : '登录后可浏览并铭刻'}）
        </div>
        <div className="chronicle-list">
          {!user ? (
            <div className="muted-xs">点击上方“保存进度”或“Sign in with Google”即可同步云端存档与公开契约榜。</div>
          ) : chronicles.length === 0 ? (
            <div className="muted-xs">星海契约榜虚位以待，快来写下第一份与{activeDef.name}的誓约吧！</div>
          ) : (
            chronicles.map((c) => (
              <div key={c.id} className="chronicle-item">
                <div className="chronicle-top">
                  <strong>{c.playerName}</strong>
                  <span style={{ color: HEROINE_MAP[c.heroineId]?.accentColor || '#f9a8d4' }}>
                    ♥ {c.heroineName} · {c.bondTitle}
                  </span>
                  <span className="muted-xs">🏗️ {c.buildingCount}</span>
                </div>
                <p className="chronicle-msg">「{c.vowMessage}」</p>
              </div>
            ))
          )}
        </div>
        <div className="muted-xs" style={{ marginTop: 8 }}>
          当前伴侣：{activeDef.name}（{STAGE_META[activeSt.stage].label}）· 已建 {hud.buildingCount} 座建筑 · 古灯 {hud.pillarsLitCount}/{hud.pillarsTotalCount}
        </div>
      </div>
    </div>
  );
};
