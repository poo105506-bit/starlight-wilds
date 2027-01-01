import React, { useEffect, useState } from 'react';
import { audioEngine } from '../game/audioEngine';
import { HEROINE_MAP } from '../game/heroines';
import { HeroineId, PortraitMood, RomanceChapter, RomanceChoice } from '../game/types';
import { HeroinePortrait } from './HeroinePortrait';

interface RomanceModalProps {
  heroineId: HeroineId;
  chapter: RomanceChapter;
  playerName: string;
  onComplete: (
    heroineId: HeroineId,
    chapterId: string,
    bondDelta: number,
    jealousyDelta: number,
    unlockBuff?: string
  ) => void;
  onClose: () => void;
}

const BACKDROP_STYLES: Record<RomanceChapter['sceneBackdrop'], string> = {
  glade_night: 'linear-gradient(160deg, rgba(13,40,56,0.94), rgba(16,18,52,0.96))',
  campfire: 'linear-gradient(160deg, rgba(72,28,24,0.94), rgba(20,14,42,0.96))',
  sakura_spring: 'linear-gradient(160deg, rgba(76,24,66,0.94), rgba(24,18,56,0.96))',
  aurora_ridge: 'linear-gradient(160deg, rgba(22,42,84,0.94), rgba(66,22,74,0.95))',
  vow_altar: 'linear-gradient(160deg, rgba(84,26,74,0.95), rgba(34,24,78,0.96))',
};

export const RomanceModal: React.FC<RomanceModalProps> = ({
  heroineId,
  chapter,
  playerName,
  onComplete,
  onClose,
}) => {
  const [lineIndex, setLineIndex] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const [pendingReply, setPendingReply] = useState<{
    speaker: 'heroine' | 'narrator';
    mood: PortraitMood;
    text: string;
    bondDelta: number;
    jealousyDelta: number;
    unlockBuff?: string;
    heartBurst?: boolean;
  } | null>(null);

  const def = HEROINE_MAP[heroineId];
  const currentLine = chapter.lines[lineIndex];
  const activeText = pendingReply ? pendingReply.text : currentLine?.text || '';
  const activeMood: PortraitMood = pendingReply
    ? pendingReply.mood
    : currentLine?.mood || 'normal';

  const speakerHeroine: HeroineId | 'yeliuli' =
    !pendingReply &&
    currentLine &&
    (currentLine.speaker === 'liyue' ||
      currentLine.speaker === 'feiyan' ||
      currentLine.speaker === 'xiyin' ||
      currentLine.speaker === 'yeliuli')
      ? currentLine.speaker
      : heroineId;

  useEffect(() => {
    audioEngine.setRomanceDucking(true);
    audioEngine.setMood('romance');
    audioEngine.playHeroineMotif(heroineId, 'full', 0);
    return () => {
      audioEngine.setRomanceDucking(false);
      audioEngine.stopHeartbeat();
    };
  }, [heroineId]);

  // Scarce heartbeat ONLY on emotional zoom-in lines!
  useEffect(() => {
    if (!pendingReply && currentLine?.heartbeat) {
      audioEngine.startHeartbeat(chapter.chapterNumber >= 4 ? 84 : 68);
    } else {
      audioEngine.stopHeartbeat();
    }
  }, [lineIndex, pendingReply, currentLine, chapter.chapterNumber]);

  // Per-heroine typewriter speed & distinct voice tone (faster & sharper when jealous!)
  useEffect(() => {
    setTypedLen(0);
    const jealous = activeMood === 'jealous';
    const intervalMs = jealous ? 20 : 30;
    const timer = window.setInterval(() => {
      setTypedLen((prev) => {
        if (prev >= activeText.length) {
          window.clearInterval(timer);
          return prev;
        }
        if (prev % 3 === 0) {
          audioEngine.playTypewriterTick(speakerHeroine, jealous);
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [activeText, activeMood, speakerHeroine]);

  const speakerLabel = (() => {
    if (pendingReply) return pendingReply.speaker === 'narrator' ? '旁白' : def.name;
    if (!currentLine) return def.name;
    if (currentLine.speakerName) return currentLine.speakerName;
    if (currentLine.speaker === 'player') return playerName || '星旅者';
    if (currentLine.speaker === 'narrator') return '秘境星语';
    if (currentLine.speaker === 'yeliuli') return '夜琉璃';
    if (currentLine.speaker === 'heroine') return def.name;
    return HEROINE_MAP[currentLine.speaker].name;
  })();

  const handleAdvance = () => {
    if (typedLen < activeText.length) {
      setTypedLen(activeText.length);
      return;
    }
    if (pendingReply) {
      onComplete(
        heroineId,
        chapter.id,
        pendingReply.bondDelta,
        pendingReply.jealousyDelta,
        pendingReply.unlockBuff
      );
      onClose();
      return;
    }
    if (currentLine?.choices && currentLine.choices.length > 0) return;

    if (lineIndex + 1 < chapter.lines.length) {
      setLineIndex((n) => n + 1);
    } else {
      onComplete(heroineId, chapter.id, 18, 0);
      onClose();
    }
  };

  const handleChoice = (choice: RomanceChoice) => {
    audioEngine.playAffectionUp(heroineId);
    setPendingReply({
      speaker: choice.replySpeaker,
      mood: choice.replyMood,
      text: choice.replyText,
      bondDelta: choice.bondDelta,
      jealousyDelta: choice.jealousyDelta || 0,
      unlockBuff: choice.unlockBuff,
      heartBurst: choice.bonusHeartBurst,
    });
  };

  return (
    <div className="modal-backdrop" onClick={handleAdvance}>
      <div
        className="romance-theater"
        style={{ background: BACKDROP_STYLES[chapter.sceneBackdrop] }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="romance-header">
          <div>
            <div className="romance-sub">{chapter.subtitle}</div>
            <h3 className="romance-title">{chapter.title}</h3>
          </div>
          <button className="icon-chip" onClick={onClose} aria-label="关闭剧情">
            ✕
          </button>
        </div>

        <div className="romance-stage">
          <HeroinePortrait
            heroineId={speakerHeroine}
            mood={activeMood}
            size={156}
            className={pendingReply?.heartBurst ? 'portrait-heartbeat' : ''}
          />
          {!pendingReply && currentLine?.heartbeat && (
            <div className="heartbeat-badge">💓 心跳加速</div>
          )}
        </div>

        <div className="romance-dialogue-box" onClick={handleAdvance}>
          <div className="speaker-pill" style={{ borderColor: def.accentColor, color: def.accentColor }}>
            {speakerLabel}
          </div>
          <p className="dialogue-text">{activeText.slice(0, typedLen)}</p>

          {typedLen >= activeText.length && !pendingReply && currentLine?.choices ? (
            <div className="choice-list">
              {currentLine.choices.map((ch, idx) => (
                <button
                  key={idx}
                  className="choice-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleChoice(ch);
                  }}
                >
                  <span>♥ {ch.label}</span>
                  <span className="choice-delta">+{ch.bondDelta}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="dialogue-footer">
              <span className="reward-hint">{chapter.rewardText}</span>
              <span className="tap-next">
                {typedLen < activeText.length ? '点击展开全句' : pendingReply ? '完成本幕 ✨' : '点击继续 ▸'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
