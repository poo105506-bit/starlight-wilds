import { CustomSpell, SpellElement, SpellForm, SpellModifier } from './types';

export const ELEMENT_META: Record<
  SpellElement,
  {
    name: string;
    icon: string;
    color: string;
    glow: string;
    core: string;
    damageMult: number;
    worldChemDesc: string;
  }
> = {
  fire: {
    name: '炽焰',
    icon: '🔥',
    color: '#ff6b3d',
    glow: '#ff922b',
    core: '#fff3bf',
    damageMult: 1.25,
    worldChemDesc: '点亮古代星灯柱 / 引燃草地，与霜晶触发融光爆发',
  },
  ice: {
    name: '霜晶',
    icon: '❄️',
    color: '#5ce1ff',
    glow: '#38bdf8',
    core: '#e0faff',
    damageMult: 1.0,
    worldChemDesc: '冻结水面形成滑行加速冰桥，与星雷触发超导雷暴',
  },
  lightning: {
    name: '星雷',
    icon: '⚡',
    color: '#fde047',
    glow: '#c084fc',
    core: '#ffffff',
    damageMult: 1.15,
    worldChemDesc: '击中水面触发大范围感电连锁，与炽焰触发星爆过载',
  },
  arcane: {
    name: '星月',
    icon: '🌙',
    color: '#f472b6',
    glow: '#e879f9',
    core: '#fff0f7',
    damageMult: 1.1,
    worldChemDesc: '催开地面夜光花径，与任意元素触发星辉共鸣',
  },
  gravity: {
    name: '星穹',
    icon: '🌌',
    color: '#a78bfa',
    glow: '#6366f1',
    core: '#ede9fe',
    damageMult: 1.05,
    worldChemDesc: '牵引浮空星石并聚怪，与任意元素触发奇点坍缩',
  },
};

export const FORM_META: Record<
  SpellForm,
  {
    name: string;
    icon: string;
    manaCost: number;
    cooldown: number;
    baseDamage: number;
    desc: string;
  }
> = {
  bolt: {
    name: '星弹连射',
    icon: '☄️',
    manaCost: 6,
    cooldown: 0.21,
    baseDamage: 24,
    desc: '高速连发光弹，灵活走位与环境互动最顺手',
  },
  homing: {
    name: '灵羽追踪',
    icon: '🪶',
    manaCost: 11,
    cooldown: 0.34,
    baseDamage: 21,
    desc: '弯道自动锁敌的华丽发光羽箭',
  },
  nova: {
    name: '炽环爆发',
    icon: '💥',
    manaCost: 18,
    cooldown: 0.62,
    baseDamage: 38,
    desc: '以自身为中心绽放 360° 辉光震爆环',
  },
  beam: {
    name: '棱镜光束',
    icon: '🔦',
    manaCost: 15,
    cooldown: 0.48,
    baseDamage: 46,
    desc: '高能贯穿光束，附带耀眼射线残影',
  },
  vortex: {
    name: '星漩引力',
    icon: '🌀',
    manaCost: 22,
    cooldown: 0.82,
    baseDamage: 32,
    desc: '召唤持续吸附魔物与星尘的引力漩涡',
  },
};

export const MODIFIER_META: Record<
  SpellModifier,
  { name: string; icon: string; desc: string }
> = {
  split: {
    name: '多重分裂',
    icon: '✨',
    desc: '扇形多重发射或命中后四散分裂',
  },
  chain: {
    name: '元素连锁',
    icon: '🔗',
    desc: '命中后向周围敌人弹射分支电弧光链',
  },
  echo: {
    name: '极光回响',
    icon: '🌟',
    desc: '延迟绽放二次大范围辉光冲击',
  },
  siphon: {
    name: '星灵汲取',
    icon: '💖',
    desc: '命中回复生命并额外积攒双人共鸣值',
  },
};

export const DEFAULT_SPELLS: CustomSpell[] = [
  {
    id: 'slot-1',
    name: '霜晶星弹·分裂',
    element: 'ice',
    form: 'bolt',
    modifier: 'split',
  },
  {
    id: 'slot-2',
    name: '炽焰灵羽·连锁',
    element: 'fire',
    form: 'homing',
    modifier: 'chain',
  },
  {
    id: 'slot-3',
    name: '星雷激光·回响',
    element: 'lightning',
    form: 'beam',
    modifier: 'echo',
  },
];

export function buildSpellName(
  element: SpellElement,
  form: SpellForm,
  modifier: SpellModifier
): string {
  const e = ELEMENT_META[element].name;
  const f = FORM_META[form].name.slice(0, 2);
  const m = MODIFIER_META[modifier].name.slice(0, 2);
  return `${e}${f}·${m}`;
}

export interface ElementalReactionResult {
  key: 'melt' | 'superconduct' | 'overload' | 'singularity';
  title: string;
  bonusDamage: number;
  color: string;
  radius: number;
  pullStrength?: number;
}

export function resolveElementalReaction(
  existing: SpellElement | null,
  incoming: SpellElement
): ElementalReactionResult | null {
  if (!existing || existing === incoming) return null;
  const pair = new Set([existing, incoming]);

  if (pair.has('gravity')) {
    return {
      key: 'singularity',
      title: '🌌 奇点坍缩!',
      bonusDamage: 66,
      color: '#c084fc',
      radius: 175,
      pullStrength: 420,
    };
  }
  if (pair.has('fire') && pair.has('ice')) {
    return {
      key: 'melt',
      title: '💖 融光爆发!',
      bonusDamage: 78,
      color: '#ff9ad5',
      radius: 155,
    };
  }
  if (pair.has('lightning') && pair.has('ice')) {
    return {
      key: 'superconduct',
      title: '⚡ 超导雷暴!',
      bonusDamage: 62,
      color: '#67e8f9',
      radius: 195,
    };
  }
  if (pair.has('fire') && pair.has('lightning')) {
    return {
      key: 'overload',
      title: '💥 星爆过载!',
      bonusDamage: 85,
      color: '#fde047',
      radius: 170,
    };
  }
  if (pair.has('arcane')) {
    return {
      key: 'melt',
      title: '✨ 星辉共鸣!',
      bonusDamage: 56,
      color: '#f9a8d4',
      radius: 140,
    };
  }
  return null;
}
