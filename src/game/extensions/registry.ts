import { RelationshipStage as GameStage } from '../types';
import {
  CODEX_WORLD_EVENTS,
  ECLIPSE_COLOSSUS_PHASES,
  HOT_SPRING_RECIPES,
  RelationshipStage as CodexStage,
  ROMANCE_SCRIPTS,
} from './index';

export function toCodexStage(stage: GameStage): CodexStage {
  switch (stage) {
    case 'curious':
      return 'interested';
    case 'favor':
      return 'favoring';
    case 'confessed':
      return 'confirmed';
    case 'vowed':
      return 'vow';
    default:
      return stage;
  }
}

/** Maps Codex dialogueKey identifiers to localized Chinese story whispers */
export const CODEX_DIALOGUE_TEXT: Record<string, string> = {
  'liyue.lanterns.stars-falling': '「整排古灯亮起来的瞬间……真的像把天上的星星轻轻摘下来了。」',
  'xiyin.firefly.path-analysis': '「萤火虫群的轨迹正在汇聚！沿着光路走，前方一定藏着星穹残响。」',
  'nightliuli.black-feather.whisper': '「……别把我的黑羽弄脏了。下一次，我不会只留在影子里。」——夜琉璃',
  'nightliuli.eclipse.memory-fragment': '「原来她偷走记忆，只是为了在星蚀吞没之前留住一点温暖的痕迹……」',
  'liyue.hot-spring.moonlit-tea': '「温水、月光花与星尘香刚刚好……其实我把你的名字写在了星卷最隐秘的扉页里。」',
  'feiyan.hot-spring.sunset-spice': '「炽热泉水配绯樱柑橘香太爽了！……喂，只有在这里我才承认，没有你我其实超寂寞。」',
  'xiyin.hot-spring.crystal-coolant': '「清凉泉感配晶百合薄荷！你怎么猜中我的独家配方的……今晚破例让你靠着我发呆吧。」',
};

export const CODEX_EXTENSION_REGISTRY = {
  worldEvents: CODEX_WORLD_EVENTS,
  romanceScripts: ROMANCE_SCRIPTS,
  hotSpringRecipes: HOT_SPRING_RECIPES,
  bossPhases: ECLIPSE_COLOSSUS_PHASES,
};
