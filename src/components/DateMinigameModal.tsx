import React, { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../game/audioEngine';
import { CODEX_DIALOGUE_TEXT } from '../game/extensions/registry';
import { HotSpringRecipe, resolveHotSpringRecipe } from '../game/extensions/romanceScripts';
import { HEROINE_MAP } from '../game/heroines';
import { DateMinigameType, HeroineId } from '../game/types';
import { HeroinePortrait } from './HeroinePortrait';

interface DateMinigameModalProps {
  heroineId: HeroineId;
  mode: DateMinigameType;
  onFinish: (
    heroineId: HeroineId,
    kind: DateMinigameType,
    resultLabel: string,
    bondGain: number
  ) => void;
  onClose: () => void;
}

export const DateMinigameModal: React.FC<DateMinigameModalProps> = ({
  heroineId,
  mode,
  onFinish,
  onClose,
}) => {
  const def = HEROINE_MAP[heroineId];

  // 1. Lantern Wish state
  const [lanternWish, setLanternWish] = useState<'aurora' | 'treasure' | 'sakura'>('aurora');

  // 2. Co-op Tea Brewing state
  const [teaLeaf, setTeaLeaf] = useState<'moon' | 'ember' | 'crystal'>('moon');
  const [teaSpice, setTeaSpice] = useState<'sakura' | 'honey' | 'mint'>('sakura');

  // 3. Hot Spring Alchemy state (powered directly by Codex PR #2 resolveHotSpringRecipe!)
  const [springTemp, setSpringTemp] = useState<HotSpringRecipe['temperature']>('warm');
  const [springPetals, setSpringPetals] = useState<HotSpringRecipe['petals']>('moonflower');
  const [springAroma, setSpringAroma] = useState<HotSpringRecipe['aroma']>('stardust');
  const [springReveal, setSpringReveal] = useState<{ text: string; memoryId: string } | null>(null);

  // 4. Heartbeat Rhythm state
  const [beatPhase, setBeatPhase] = useState(0);
  const [hits, setHits] = useState(0);
  const [beatFeedback, setBeatFeedback] = useState('在光圈缩至心形核心时点击！');
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    audioEngine.setRomanceDucking(true);
    if (mode === 'heartbeat') {
      audioEngine.startHeartbeat(74);
      let last = performance.now();
      const tick = (now: number) => {
        const dt = (now - last) / 1000;
        last = now;
        setBeatPhase((p) => (p + dt * 1.24) % 1);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    }
    return () => {
      audioEngine.setRomanceDucking(false);
      audioEngine.stopHeartbeat();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [mode]);

  const handleHeartbeatTap = () => {
    const dist = Math.min(Math.abs(beatPhase - 0.15), Math.abs(beatPhase - 1.15));
    if (dist < 0.19) {
      const nextHits = hits + 1;
      setHits(nextHits);
      audioEngine.playHeroineMotif(heroineId, 'fragment', 0);
      setBeatFeedback(`💓 完美共振 (${nextHits}/4)！她的耳尖泛红了……`);
      if (nextHits >= 4) {
        onFinish(heroineId, 'heartbeat', `${def.name}的星空心跳回忆碎片`, 28);
        onClose();
      }
    } else {
      setBeatFeedback('差了一点点，再感受一下她的心跳节拍~');
    }
  };

  const handleHotSpringBlend = () => {
    const matched = resolveHotSpringRecipe(springTemp, springPetals, springAroma, heroineId);
    const text = matched
      ? CODEX_DIALOGUE_TEXT[matched.dialogueKey] || '「这正是我最喜欢的味道……谢谢你一直记着我。」'
      : '「温温热热的泉水让人卸下防备了呢……谢谢你陪我在这里安静待一会儿。」';
    setSpringReveal({
      text,
      memoryId: matched ? matched.memoryId : `${def.name}的绯樱温泉秘语`,
    });
    audioEngine.playHeroineMotif(heroineId, 'full', 0);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="drawer-card centered-card" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div className="drawer-title-row">
            <HeroinePortrait heroineId={heroineId} mood="blush" size={56} />
            <div>
              <h3>
                {mode === 'lantern'
                  ? '🏮 共放许愿星灯'
                  : mode === 'tea'
                    ? '🍵 合力烹制星露茶'
                    : mode === 'heartbeat'
                      ? '💓 星空心跳节拍'
                      : '♨️ 绯樱温泉密语调配'}
              </h3>
              <p className="muted-sm">与 {def.name} 的系统联动约会</p>
            </div>
          </div>
          <button className="icon-chip" onClick={onClose}>
            ✕
          </button>
        </div>

        {mode === 'lantern' && (
          <div className="minigame-body">
            <p className="quote-box">
              「在星灯上写下我们共同的心愿吧——今晚放飞之后，明天的秘境天象都会回应我们哦。」
            </p>
            <div className="option-grid">
              <button
                className={`pill-card ${lanternWish === 'aurora' ? 'active' : ''}`}
                onClick={() => setLanternWish('aurora')}
              >
                🌌 极光星潮（明日必现极光）
              </button>
              <button
                className={`pill-card ${lanternWish === 'treasure' ? 'active' : ''}`}
                onClick={() => setLanternWish('treasure')}
              >
                ✨ 星屑丰收（采集双倍光辉）
              </button>
              <button
                className={`pill-card ${lanternWish === 'sakura' ? 'active' : ''}`}
                onClick={() => setLanternWish('sakura')}
              >
                🌸 落樱满夜（浪漫樱风加倍）
              </button>
            </div>
            <button
              className="primary-glow-btn"
              onClick={() => {
                const label =
                  lanternWish === 'aurora'
                    ? '极光星潮夜（双倍浪漫光晕）'
                    : lanternWish === 'treasure'
                      ? '星屑丰收夜（采集兴盛）'
                      : '漫天落樱夜（绯樱飘雪）';
                onFinish(heroineId, 'lantern', label, 22);
                onClose();
              }}
            >
              🏮 一起放飞许愿星灯
            </button>
          </div>
        )}

        {mode === 'tea' && (
          <div className="minigame-body">
            <p className="quote-box">「调配出的星露茶会直接成为战斗与探索增益道具哦！」</p>
            <div className="mini-label">基底茶叶</div>
            <div className="option-grid">
              <button className={`pill-card ${teaLeaf === 'moon' ? 'active' : ''}`} onClick={() => setTeaLeaf('moon')}>
                🌙 月光白茶
              </button>
              <button className={`pill-card ${teaLeaf === 'ember' ? 'active' : ''}`} onClick={() => setTeaLeaf('ember')}>
                🔥 炽焰红茶
              </button>
              <button className={`pill-card ${teaLeaf === 'crystal' ? 'active' : ''}`} onClick={() => setTeaLeaf('crystal')}>
                💎 晶露绿茶
              </button>
            </div>
            <div className="mini-label">秘境调味</div>
            <div className="option-grid">
              <button className={`pill-card ${teaSpice === 'sakura' ? 'active' : ''}`} onClick={() => setTeaSpice('sakura')}>
                🌸 绯樱蜜瓣
              </button>
              <button className={`pill-card ${teaSpice === 'honey' ? 'active' : ''}`} onClick={() => setTeaSpice('honey')}>
                🍯 萤火蜜露
              </button>
              <button className={`pill-card ${teaSpice === 'mint' ? 'active' : ''}`} onClick={() => setTeaSpice('mint')}>
                ❄️ 霜星薄荷
              </button>
            </div>
            <button
              className="primary-glow-btn"
              onClick={() => {
                onFinish(heroineId, 'tea', `${def.name}特调星露茶（伤害+25% 回蓝+50%）`, 20);
                onClose();
              }}
            >
              🍵 与她共饮这杯热茶
            </button>
          </div>
        )}

        {mode === 'heartbeat' && (
          <div className="minigame-body center-col">
            <p className="quote-box">{beatFeedback}</p>
            <div className="rhythm-arena" onClick={handleHeartbeatTap}>
              <div
                className="rhythm-ring"
                style={{
                  transform: `scale(${1.9 - beatPhase * 1.4})`,
                  opacity: Math.max(0.15, 1 - beatPhase),
                  borderColor: def.accentColor,
                }}
              />
              <div className="rhythm-core" style={{ boxShadow: `0 0 28px ${def.accentColor}` }}>
                💓
              </div>
            </div>
            <div className="muted-sm">同步次数：{hits} / 4</div>
          </div>
        )}

        {mode === 'hotspring' && (
          <div className="minigame-body">
            {!springReveal ? (
              <>
                <p className="quote-box">
                  「雾气升起，竹筒鹿威轻响。调配出最合她心意的汤泉配方，她会向你吐露藏在心底的话。」
                </p>
                <div className="mini-label">1. 泉水温感（璃月爱温润、绯炎爱炽热、汐音爱清凉）</div>
                <div className="option-grid">
                  <button className={`pill-card ${springTemp === 'cool' ? 'active' : ''}`} onClick={() => setSpringTemp('cool')}>
                    ❄️ 清凉星泉
                  </button>
                  <button className={`pill-card ${springTemp === 'warm' ? 'active' : ''}`} onClick={() => setSpringTemp('warm')}>
                    💧 温润雾泉
                  </button>
                  <button className={`pill-card ${springTemp === 'hot' ? 'active' : ''}`} onClick={() => setSpringTemp('hot')}>
                    🔥 炽热解乏
                  </button>
                </div>
                <div className="mini-label">2. 漂浮花瓣</div>
                <div className="option-grid">
                  <button className={`pill-card ${springPetals === 'moonflower' ? 'active' : ''}`} onClick={() => setSpringPetals('moonflower')}>
                    🌙 月光花瓣
                  </button>
                  <button className={`pill-card ${springPetals === 'sakura' ? 'active' : ''}`} onClick={() => setSpringPetals('sakura')}>
                    🌸 绯樱花瓣
                  </button>
                  <button className={`pill-card ${springPetals === 'crystal-lily' ? 'active' : ''}`} onClick={() => setSpringPetals('crystal-lily')}>
                    💎 晶百合瓣
                  </button>
                </div>
                <div className="mini-label">3. 秘境香薰</div>
                <div className="option-grid">
                  <button className={`pill-card ${springAroma === 'stardust' ? 'active' : ''}`} onClick={() => setSpringAroma('stardust')}>
                    ✨ 星尘宁神
                  </button>
                  <button className={`pill-card ${springAroma === 'citrus' ? 'active' : ''}`} onClick={() => setSpringAroma('citrus')}>
                    🍊 落日柑橘
                  </button>
                  <button className={`pill-card ${springAroma === 'mint' ? 'active' : ''}`} onClick={() => setSpringAroma('mint')}>
                    🌿 晶霜薄荷
                  </button>
                </div>
                <button className="primary-glow-btn" onClick={handleHotSpringBlend}>
                  ♨️ 调入汤泉，聆听她的密语
                </button>
              </>
            ) : (
              <>
                <p className="quote-box secret-quote">{springReveal.text}</p>
                <button
                  className="primary-glow-btn"
                  onClick={() => {
                    onFinish(heroineId, 'hotspring', springReveal.memoryId, 26);
                    onClose();
                  }}
                >
                  💖 珍藏这段回忆 (+26 羁绊)
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
