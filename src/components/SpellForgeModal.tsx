import React, { useState } from 'react';
import { HEROINE_MAP } from '../game/heroines';
import { buildSpellName, ELEMENT_META, FORM_META, MODIFIER_META } from '../game/spells';
import { CustomSpell, HeroineId, SpellElement, SpellForm, SpellModifier } from '../game/types';
import { HeroinePortrait } from './HeroinePortrait';

interface SpellForgeModalProps {
  spells: CustomSpell[];
  selectedIndex: number;
  activeHeroineId: HeroineId;
  onUpdateSpell: (index: number, spell: CustomSpell) => void;
  onSelectSlot: (index: number) => void;
  onClose: () => void;
}

const ELEMENTS: SpellElement[] = ['fire', 'ice', 'lightning', 'arcane', 'gravity'];
const FORMS: SpellForm[] = ['bolt', 'homing', 'nova', 'beam', 'vortex'];
const MODIFIERS: SpellModifier[] = ['split', 'chain', 'echo', 'siphon'];

export const SpellForgeModal: React.FC<SpellForgeModalProps> = ({
  spells,
  selectedIndex,
  activeHeroineId,
  onUpdateSpell,
  onSelectSlot,
  onClose,
}) => {
  const [slotIdx, setSlotIdx] = useState(selectedIndex);
  const current = spells[slotIdx];
  const hDef = HEROINE_MAP[activeHeroineId];

  const updatePart = (patch: Partial<CustomSpell>) => {
    const nextEl = patch.element || current.element;
    const nextForm = patch.form || current.form;
    const nextMod = patch.modifier || current.modifier;
    const updated: CustomSpell = {
      ...current,
      element: nextEl,
      form: nextForm,
      modifier: nextMod,
      name: buildSpellName(nextEl, nextForm, nextMod),
    };
    onUpdateSpell(slotIdx, updated);
    onSelectSlot(slotIdx);
  };

  const peekAdvice =
    current.element === 'ice'
      ? '「用霜晶打水面能瞬间结出滑行冰桥，再补一发星雷就能引爆霜电回路哦！」'
      : current.element === 'fire'
        ? '「炽焰能点亮古代星灯柱，打在水面还会升起能躲避魔物视线的蒸汽帷幕！」'
        : current.element === 'lightning'
          ? '「星雷配合霜晶冰面可以传导整片霜电回路，爽感拉满！」'
          : '「把不同元素装进 3 个法术槽轮流释放，就能触发全屏元素连锁反应！」';

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="bottom-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-handle" />
        <div className="drawer-header">
          <div className="drawer-title-row">
            <HeroinePortrait heroineId={activeHeroineId} mood="happy" size={50} />
            <div>
              <h3>✨ 元素法术工坊</h3>
              <p className="muted-xs">
                {hDef.name}探头建议：{peekAdvice}
              </p>
            </div>
          </div>
          <button className="icon-chip" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="slot-tabs">
          {spells.map((sp, i) => (
            <button
              key={sp.id}
              className={`pill-card ${slotIdx === i ? 'active' : ''}`}
              onClick={() => {
                setSlotIdx(i);
                onSelectSlot(i);
              }}
            >
              {ELEMENT_META[sp.element].icon} 槽位{i + 1}: {sp.name}
            </button>
          ))}
        </div>

        <div className="mini-label">1. 选择元素（含世界环境化学反应）</div>
        <div className="option-grid">
          {ELEMENTS.map((el) => (
            <button
              key={el}
              className={`pill-card ${current.element === el ? 'active' : ''}`}
              style={{ borderColor: current.element === el ? ELEMENT_META[el].color : undefined }}
              onClick={() => updatePart({ element: el })}
            >
              {ELEMENT_META[el].icon} {ELEMENT_META[el].name}
            </button>
          ))}
        </div>
        <p className="muted-xs">{ELEMENT_META[current.element].worldChemDesc}</p>

        <div className="mini-label">2. 施法形态</div>
        <div className="option-grid">
          {FORMS.map((fm) => (
            <button
              key={fm}
              className={`pill-card ${current.form === fm ? 'active' : ''}`}
              onClick={() => updatePart({ form: fm })}
            >
              {FORM_META[fm].icon} {FORM_META[fm].name}
            </button>
          ))}
        </div>

        <div className="mini-label">3. 强化词条</div>
        <div className="option-grid">
          {MODIFIERS.map((md) => (
            <button
              key={md}
              className={`pill-card ${current.modifier === md ? 'active' : ''}`}
              onClick={() => updatePart({ modifier: md })}
            >
              {MODIFIER_META[md].icon} {MODIFIER_META[md].name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
