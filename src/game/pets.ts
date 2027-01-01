import { HeroineId, SpiritPetId } from './types';

export interface SpiritPetDefinition {
  id: SpiritPetId;
  name: string;
  icon: string;
  color: string;
  glowColor: string;
  perk: string;
  mimicActions: Record<HeroineId, string>;
}

export const SPIRIT_PETS: Record<SpiritPetId, SpiritPetDefinition> = {
  firefly_fox: {
    id: 'firefly_fox',
    name: '萤火狐',
    icon: '🦊',
    color: '#9bf6e1',
    glowColor: '#4ef2c9',
    perk: '自动采集附近星屑并照亮林间迷雾',
    mimicActions: {
      liyue: '萤火狐学着璃月仰头数星星，尾巴一甩一甩哼跑调了♪',
      feiyan: '萤火狐突然站直叉起小前爪，学绯炎摆出剑姬起手式！',
      xiyin: '萤火狐抱着一颗小水晶，像汐音一样煞有介事地记录数据~',
    },
  },
  sakura_finch: {
    id: 'sakura_finch',
    name: '樱团雀',
    icon: '🐦',
    color: '#ffb7de',
    glowColor: '#f472b6',
    perk: '洒下微光樱瓣，轻微提升牵手共鸣能量',
    mimicActions: {
      liyue: '樱团雀落在璃月发梢，轻轻和着她的月光祈祷词啾啾叫~',
      feiyan: '樱团雀叼着绯炎飘动的剑穗荡秋千，把她逗得嘴角上扬！',
      xiyin: '樱团雀扑棱着停在汐音的魔导书上，替她翻了一页笔记。',
    },
  },
  crystal_turtle: {
    id: 'crystal_turtle',
    name: '晶簇龟',
    icon: '🐢',
    color: '#7cd4ff',
    glowColor: '#38bdf8',
    perk: '感应附近星穹碎片与夜琉璃黑羽残响',
    mimicActions: {
      liyue: '晶簇龟背壳泛起月白呼吸光，安安静静守在璃月脚边。',
      feiyan: '晶簇龟慢吞吞顶了一下绯炎靴尖，像在催她别光顾着害羞。',
      xiyin: '晶簇龟折射出七彩光谱，汐音忍不住蹲下来拿它当实验棱镜！',
    },
  },
  ember_cat: {
    id: 'ember_cat',
    name: '烬尾猫',
    icon: '🐱',
    color: '#ffb074',
    glowColor: '#fb923c',
    perk: '散发暖炉火光，夜晚减缓寒意并加速回蓝',
    mimicActions: {
      liyue: '烬尾猫把暖乎乎的尾巴贴到璃月手背上，她瞬间露出温柔微笑。',
      feiyan: '烬尾猫甩着火星尾巴挑衅空气，简直和绯炎一模一样！',
      xiyin: '烬尾猫眯眼盯着汐音的试管，随时准备把药剂烤沸。',
    },
  },
};

export const SPIRIT_PET_LIST: SpiritPetDefinition[] = Object.values(SPIRIT_PETS);
