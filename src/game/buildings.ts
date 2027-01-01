import { BuildingId, HeroineId, ResourceId } from './types';

export interface BuildingDefinition {
  id: BuildingId;
  name: string;
  icon: string;
  desc: string;
  cost: Partial<Record<ResourceId, number>>;
  lightRadius: number;
  lightColor: string;
  lightIntensity: number;
  bondBonus: number;
  lovedBy?: HeroineId;
  heroinePreviewQuote: Record<HeroineId, string>;
  blocksMovement?: boolean;
}

export const BUILDINGS: Record<BuildingId, BuildingDefinition> = {
  campfire: {
    id: 'campfire',
    name: '暖光营火',
    icon: '🔥',
    desc: '驱散夜色并回血；作为每日结算点，可开启「营火夜谈」解锁次日祝福',
    cost: { starwood: 3 },
    lightRadius: 260,
    lightColor: '#ff9652',
    lightIntensity: 1.0,
    bondBonus: 8,
    lovedBy: 'feiyan',
    heroinePreviewQuote: {
      liyue: '「在这里生一堆火吧，晚上我就能借着火光看清你的脸了。」',
      feiyan: '「哼，这位置挡风又开阔，晚上正好烤果子、顺便复盘今天的剑招！」',
      xiyin: '「热辐射半径约 4.2 米……勉强够我们俩靠在一起取暖啦。」',
    },
  },
  gazebo: {
    id: 'gazebo',
    name: '观星花亭',
    icon: '⛩️',
    desc: '璃月最爱的朝星露台，点亮金色穹顶灯带，夜晚她会来这里数星星',
    cost: { starwood: 4, crystal: 3, sakura_petal: 2 },
    lightRadius: 290,
    lightColor: '#fde68a',
    lightIntensity: 0.95,
    bondBonus: 18,
    lovedBy: 'liyue',
    heroinePreviewQuote: {
      liyue: '「这里放观星花亭的话，晚上抬头刚好能看见一整条星河呢……谢谢你留给我的位置。」',
      feiyan: '「挺精致的嘛！不过别只顾着看星星，也要留空地陪我练剑哦。」',
      xiyin: '「浪漫指数爆表……你是不是专门为了某个银发圣女挑的视角呀？」',
    },
  },
  sakura_tree: {
    id: 'sakura_tree',
    name: '绯樱许愿树',
    icon: '🌸',
    desc: '持续飘洒发光樱瓣，并在星海誓约仪式中全图呼应点亮',
    cost: { starwood: 2, sakura_petal: 3 },
    lightRadius: 220,
    lightColor: '#ff96ce',
    lightIntensity: 0.88,
    bondBonus: 14,
    heroinePreviewQuote: {
      liyue: '「每片飘落的樱花，都像写给明天的温柔祈愿。」',
      feiyan: '「樱花落在我剑穗上的感觉……咳，不讨厌就是了！」',
      xiyin: '「把许愿树种在家里，以后就不用专门跑去峡谷约会啦，真狡猾~」',
    },
  },
  hot_spring: {
    id: 'hot_spring',
    name: '绯樱温泉池',
    icon: '♨️',
    desc: '发光雾气秘池，回复体法并可自由调配水温/花瓣/香薰开启「温泉密语」',
    cost: { crystal: 3, sakura_petal: 3 },
    lightRadius: 250,
    lightColor: '#f9a8d4',
    lightIntensity: 0.92,
    bondBonus: 16,
    heroinePreviewQuote: {
      liyue: '「雾气升起来的时候，感觉连心事也会变得轻盈。」',
      feiyan: '「练完剑泡一下温泉确实解乏……喂！你可不许乱看！」',
      xiyin: '「只要控制好 40.5°C 水温和樱瓣萃取液，就能测出最让人放松的心率曲线哦~」',
    },
  },
  beacon: {
    id: 'beacon',
    name: '星辉灯塔',
    icon: '🏮',
    desc: '超大范围星光照明，并在誓约仪式中化作漫天灯海的呼应光源',
    cost: { starwood: 3, crystal: 2 },
    lightRadius: 365,
    lightColor: '#67e8f9',
    lightIntensity: 1.0,
    bondBonus: 9,
    heroinePreviewQuote: {
      liyue: '「灯塔亮起来的时候，像把一颗星星轻轻留在了地上。」',
      feiyan: '「亮得真痛快！夜里练剑再也不怕看不清落点啦。」',
      xiyin: '「恒定冷白光带微量折射——很适合放进我的夜间观测站！」',
    },
  },
  turret: {
    id: 'turret',
    name: '棱镜实验塔',
    icon: '🔮',
    desc: '汐音最爱的恒温晶塔，自动锁定魔物释放彩虹折射星雷光束',
    cost: { crystal: 4, ember_core: 2 },
    lightRadius: 210,
    lightColor: '#a78bfa',
    lightIntensity: 0.92,
    bondBonus: 14,
    lovedBy: 'xiyin',
    heroinePreviewQuote: {
      liyue: '「晶体的光晕很安静，守护着大家呢。」',
      feiyan: '「自动放炮的家伙？别抢走我的猎物啊！」',
      xiyin: '「哇！这就是你替我留的恒温实验塔吗？今晚我可以熬夜调配方了——记得陪我哦。」',
    },
  },
  warp_obelisk: {
    id: 'warp_obelisk',
    name: '星门传送阵',
    icon: '🌀',
    desc: '在任意地点设立星门，一键瞬移穿梭四大秘境与爱巢',
    cost: { crystal: 4, starlight_shard: 2 },
    lightRadius: 270,
    lightColor: '#38bdf8',
    lightIntensity: 0.95,
    bondBonus: 8,
    heroinePreviewQuote: {
      liyue: '「有了星门，不管走多远，一眨眼就能回到我们一起点亮的灯火旁。」',
      feiyan: '「不错！想去废墟找那尊大块头算账方便多了！」',
      xiyin: '「空间折叠锚点建立成功，牵着手跃迁的话不会晕哦~」',
    },
  },
  crystal_wall: {
    id: 'crystal_wall',
    name: '流光水晶墙',
    icon: '🧊',
    desc: '自由围合专属花园、观星露台与练剑坪的发光晶墙',
    cost: { crystal: 2 },
    lightRadius: 115,
    lightColor: '#7dd3fc',
    lightIntensity: 0.58,
    bondBonus: 4,
    heroinePreviewQuote: {
      liyue: '「围起来之后，真的有点像只属于我们的秘密花园了。」',
      feiyan: '「结实！正好圈出一块专属练剑坪！」',
      xiyin: '「折射率极佳，夜晚打上灯会特别梦幻。」',
    },
    blocksMovement: true,
  },
  vow_altar: {
    id: 'vow_altar',
    name: '星海誓约坛',
    icon: '💍',
    desc: '家园核心圣坛！与确认心意的女主开启起承转合四幕「星海誓约仪式」',
    cost: { crystal: 5, sakura_petal: 4, starlight_shard: 3 },
    lightRadius: 390,
    lightColor: '#ffd6e7',
    lightIntensity: 1.0,
    bondBonus: 25,
    heroinePreviewQuote: {
      liyue: '「……你把誓约坛建在这里，是已经决定好要和谁许下明年的星愿了吗？」',
      feiyan: '「喂、喂！突然建这么正式的圣坛干嘛啦……我、我手心都在冒汗了！」',
      xiyin: '「心率 118……警告，观测对象疑似准备发起无期限绑定协议。」',
    },
  },
};

export const BUILDING_LIST: BuildingDefinition[] = Object.values(BUILDINGS);
