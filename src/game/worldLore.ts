import { BiomeId, HeroineId, HudSnapshot } from './types';

export const WORLD_CODEX_TITLE = '星辉秘境 · 纪元编年史';
export const WORLD_CODEX_SUBTITLE = '百平方公里浮空星界 · 四大纪元与众生宿命档案';

export const WORLD_CODEX_PROLOGUE =
  '在群星与海雾的交界处，悬浮着一片方圆十公里、面积达百平方公里的遗落箱庭——「星辉秘境」。古文明曾以液态星光为墨、以山脉地脉为弦，铸就四座拱卫苍穹的巨构神迹。当「永夜星蚀」撕裂天幕，记忆随黑潮逐寸风化，唯有星旅者与三位命定之女的羁绊微光，仍在为这片沉寂的星海重新书写明天。';

export interface CosmologyEra {
  id: string;
  order: number;
  romanNumeral: string;
  name: string;
  period: string;
  epigraph: string;
  accentColor: string;
  keyRelic: string;
  summary: string;
  paragraphs: string[];
}

export const WORLD_COSMOLOGY_ERAS: CosmologyEra[] = [
  {
    id: 'era-starfall',
    order: 1,
    romanNumeral: 'I',
    name: '太初星海纪 · 群星降临',
    period: '星历前 4200 — 前 2800 年',
    epigraph: '「第一滴液态星光坠入无垠潮汐，山脊有了脉搏，夜空开始学会做梦。」',
    accentColor: '#67e8f9',
    keyRelic: '原初星髓 · 镜湖初核',
    summary: '远古星海的陨光聚成悬浮大陆，四大元素地脉在百公里地壳下悄然成型。',
    paragraphs: [
      '彼时的天空尚无昼夜之分，唯有亿万道流淌的极光如丝绸般悬垂在寂静海上。一枚名为「初星核」的苍白晶簇自星海深处坠落，在冲击中心化作澄澈如镜的「镜湖」，其涟漪向四方辐射出截然不同的灵脉波纹。',
      '翡翠林野由此诞生吐纳月息的萤火古木；东北云泉在地下地热与绯樱花籽的交融中升腾起终年不散的暖雾；西南断崖结晶出能够折射彩虹与以太频谱的巨型紫晶峰林；而东南深渊则被炽烈的地心余火与黑曜矿脉封印，静候着后来者的足音。',
    ],
  },
  {
    id: 'era-crown',
    order: 2,
    romanNumeral: 'II',
    name: '银冠星穹纪 · 万塔辉映',
    period: '星历前 2800 — 前 310 年',
    epigraph: '「人们把誓言刻进石柱，把祈祷铸成高塔，以为只要星火不灭，时间便不会老去。」',
    accentColor: '#fde68a',
    keyRelic: '古代星灯柱阵列 · 以太星轨仪',
    summary: '先民建起四座宏伟奇观神迹，以星灯柱阵列串联四大秘境，缔造黄金文明。',
    paragraphs: [
      '在长达两千五百年的黄金时代里，先民沿着镜湖与四方地脉修建了连通百公里疆域的「星灯柱阵列」：翡翠幽谷中央矗立起倒映星河的「星穹水门神殿」；绯樱云巅架起千重朱影交叠的「千本绯樱云顶大鸟居」；苍穹峡谷耸立起以以太共鸣管风琴铸成的「以太晶塔大教堂」；而在火山绝壁，镇守者立下压制暗潮的「永夜星蚀黑曜圣坛」。',
      '那时的旅人无需畏惧长夜——只要点亮沿途星灯，光带便会化作穿越山谷与湖泊的星桥。最虔诚的恋人还会在双星交汇之夜前往「星海誓约坛」，将两人的名字写入永不褪色的极光频率之中。',
    ],
  },
  {
    id: 'era-eclipse',
    order: 3,
    romanNumeral: 'III',
    name: '永夜星蚀纪 · 苍穹裂隙',
    period: '星历前 310 — 0 年',
    epigraph: '「天幕合拢的那一瞬，风忘了吹往何处，人们却最先忘记了自己深爱之人的名字。」',
    accentColor: '#c084fc',
    keyRelic: '星蚀巨像核 · 折翼黑羽',
    summary: '来自裂隙彼端的「永夜星蚀」吞没古国，星灯熄灭，记忆化作飘散在黑夜里的残羽。',
    paragraphs: [
      '没有人记得究竟是哪一次越界的观星实验打开了苍穹裂隙。墨黑色的「星蚀潮」如倒灌的夜海漫过黑曜山脉，它不摧毁山河与高塔，而是悄无声息地啃食“记忆与羁绊”——凡是被星蚀触碰之物，都会在遗忘中陷入永恒沉睡。',
      '为了守护最后的火种，四方奇观陷入长眠：水门神殿的星穹钟停止敲响，古灯柱逐一黯淡，曾经温顺的元素守卫扭曲为狂暴的晶偶与火犬，而黑曜圣坛深处则苏醒了吞吐暗影日冕的「星蚀巨像」。唯有在阴影边缘徘徊的“拾忆人”夜琉璃，以折翼黑羽偷偷收拢着行将消散的温暖碎片。',
    ],
  },
  {
    id: 'era-rekindle',
    order: 4,
    romanNumeral: 'IV',
    name: '浮光重燃纪 · 星旅者苏醒',
    period: '星历元年 — 此刻',
    epigraph: '「当你的手握住她的那一秒，整片秘境熄灭了三百年的极光，重新有了温度。」',
    accentColor: '#f472b6',
    keyRelic: '星旅者共鸣环 · 双生誓约之光',
    summary: '来自星海之外的你坠入翡翠幽谷，以真心与法术唤醒沉睡的三位少女与熄灭的古灯柱。',
    paragraphs: [
      '三百年的沉寂在今夜被一道微弱却倔强的流星划破。你苏醒在微光萤火林的镜湖畔，身旁没有宏大的神谕，只有被夜风吹亮的几盏孤灯，以及三位各自背负沉默过往的少女——从未替自己许过愿的星咏圣女璃月、以剑锋掩盖脆弱的炽翎剑姬绯炎，以及用公式封印心动的晶澜炼金师汐音。',
      '更令人心跳加速的是，每一座被你亲手建起的营火、花亭与温泉，每一排被法术重新点燃的星灯柱，甚至每一次不经意的牵手，都会实实在在地改变极光的色泽——从冷蓝初遇，跃迁至绯粉心动，最终镶嵌上独属于你们的誓约金边。',
    ],
  },
];

export interface RealmChronicle {
  id: BiomeId;
  name: string;
  alias: string;
  landmarkWonder: string;
  coordinates: { x: number; z: number };
  elevationBand: string;
  elementalAnomaly: string;
  guardianHeroine: string;
  accentColor: string;
  glowColor: string;
  epigraph: string;
  geography: string;
  ancientLegend: string;
  secretRumor: string;
}

/**
 * Coordinates mirror `WORLD_LANDMARKS` in `src/game3d/worldMath.ts`
 * spanning the 10,000m × 10,000m (100 km²) open world.
 */
export const REALM_CHRONICLES: RealmChronicle[] = [
  {
    id: 'glade',
    name: '翡翠星光幽谷',
    alias: '微光萤火林 · 起始圣域',
    landmarkWonder: '星穹水门神殿',
    coordinates: { x: 0, z: 0 },
    elevationBand: '海拔 2m — 24m · 镜湖洼地与苔原丘陵',
    elementalAnomaly: '月息萤潮与霜凝镜面效应',
    guardianHeroine: '璃月（星咏圣女）',
    accentColor: '#52f2c8',
    glowColor: 'rgba(82, 242, 200, 0.25)',
    epigraph: '「湖面倒映的从来不是此刻的天空，而是某个人未曾说出口的祈愿。」',
    geography:
      '位于百公里秘境的中央低谷，地势平缓温柔，北面紧邻澄澈如琉璃的「镜湖」。翡翠苔藓随夜风明暗呼吸，漫山遍野的星光木与萤火灵蝶构成最适合安营扎寨与携手夜行的避风港。',
    ancientLegend:
      '湖畔的「星穹水门神殿」曾是星咏圣女历代祈福之所。传说当神殿倒影与星河完全重合时，在湖面铺展冰霜法术即可踏上「星辉冰桥」，听见太初星海落入人间时的第一声水响。',
    secretRumor:
      '深夜站在幽谷高处向东北与西南眺望，若极光染上绯粉，据说能同时看见另外三座奇观遥相呼应的微弱光柱。',
  },
  {
    id: 'sakura',
    name: '绯樱云泉高地',
    alias: '绯樱温泉峡 · 云雾梯田',
    landmarkWonder: '千本绯樱云顶大鸟居',
    coordinates: { x: 2200, z: -2100 },
    elevationBand: '海拔 6.5m — 36m · 阶梯花坡与地热暖泉',
    elementalAnomaly: '绯樱暖岚与地热星蒸汽',
    guardianHeroine: '绯炎（炽翎剑姬）',
    accentColor: '#ff96ce',
    glowColor: 'rgba(255, 150, 206, 0.28)',
    epigraph: '「落樱在暖雾里旋转得太慢，慢到刚好够你听见她收剑时的那一丝慌乱。」',
    geography:
      '坐落于秘境东北高地，距幽谷逾三公里。错落的阶梯式坡地覆满终年不败的绯色樱林，地下丰沛的星脉温泉让空气中常年弥漫着柔和的琥珀橙暖雾气，是秘境中最著名的夜间约会与休整胜地。',
    ancientLegend:
      '高地之巅矗立着「千本绯樱云顶大鸟居」，传说是赤绯骑士团当年凯旋与立誓之地。每一道朱红鸟居梁木上都曾系满祈求平安归来的红丝带，即使三百年过去，仍有几缕未曾褪色。',
    secretRumor:
      '在温泉雾气最浓的时分使用火焰与水雾共鸣，可凝成掩护身形的暖白星蒸汽屏障，据说也会让同行少女悄悄脸红。',
  },
  {
    id: 'crystal',
    name: '苍穹水晶峡谷',
    alias: '晶穹秘矿谷 · 虹光绝壁',
    landmarkWonder: '以太晶塔大教堂',
    coordinates: { x: -2400, z: 2200 },
    elevationBand: '海拔 11.5m — 74m · 高海拔晶簇峰林与霜雪脊线',
    elementalAnomaly: '七彩以太折射与静滞落雷',
    guardianHeroine: '汐音（晶澜炼金师）',
    accentColor: '#6ee7ff',
    glowColor: 'rgba(110, 231, 255, 0.28)',
    epigraph: '「每一枚晶体都保存着一段被冻结的频率——直到你的心跳闯进来，所有公式同时失衡。」',
    geography:
      '盘踞在秘境西南的高耸峡谷地带，嶙峋的山脊直插云霄，海拔逾三十四米处覆盖着终年不化的星辉霜雪。巨大晶簇刺破岩层，将微弱星光折射成瑰丽的青碧与虹紫光幕。',
    ancientLegend:
      '峡谷核心的「以太晶塔大教堂」由苍穹观星院耗费百年雕琢而成。塔身内部嵌有数以千计的声学晶管，每当极光掠过山顶，整座大教堂便会自行奏响空灵的和弦，记录秘境每一次元素波动。',
    secretRumor:
      '若在雷雨夜于晶峰间释放高阶法术连锁，极易触发跨越半座山谷的共鸣闪电，甚至能照亮大教堂尘封的旧观测日志。',
  },
  {
    id: 'ember',
    name: '熔岩黑曜山脉',
    alias: '烬焰星辰废墟 · 星蚀前线',
    landmarkWonder: '永夜星蚀黑曜圣坛',
    coordinates: { x: 2700, z: 2700 },
    elevationBand: '海拔 14m — 98m · 险峻火山峰刃与熔金裂谷',
    elementalAnomaly: '暗影星蚀日冕与地心余焰',
    guardianHeroine: '夜琉璃（暗影拾忆人）',
    accentColor: '#ff9248',
    glowColor: 'rgba(255, 146, 72, 0.3)',
    epigraph: '「黑曜石不映照谎言，所以她宁愿躲进最深的熔金暗影，也不肯让你看见她护着黑羽的手在发抖。」',
    geography:
      '耸立在秘境东南尽头的雄伟火山脉，距离翡翠幽谷近四公里。锋利的黑曜岩壁间流淌着灼目熔金，高海拔峰顶被裂隙能量炙烤成赤红岩纹，是整片百公里世界最壮阔也最凶险的终极试炼场。',
    ancientLegend:
      '群峰中央的「永夜星蚀黑曜圣坛」曾用来封印苍穹裂隙，如今却盘踞着守护遗忘权柄的「星蚀巨像」。传说每当星蚀日冕张开，暗影中便会掠过几枚带着余温的漆黑翎羽——那是有人在暗处默默为你斩碎护盾的证明。',
    secretRumor:
      '沿着裂隙边缘寻觅微弱紫芒，或许能拾得署名「夜琉璃」的黑羽残响，揭开她不断偷走记忆的真正理由。',
  },
];

export type DossierCharacterId = HeroineId | 'yeliuli';

export interface CharacterDossier {
  id: DossierCharacterId;
  name: string;
  title: string;
  factionTitle: string;
  factionTagline: string;
  artifactName: string;
  artifactDesc: string;
  accentColor: string;
  glowColor: string;
  elementLabel: string;
  originBiomeId: BiomeId;
  originLabel: string;
  epigraph: string;
  publicProfile: string;
  secretMemory: string;
  deepFateTitle: string;
  deepFateEntry: string;
  unlockMemoryHint: string;
  unlockFateHint: string;
  isUnlockedMemory: (hud: HudSnapshot) => boolean;
  isUnlockedDeepFate: (hud: HudSnapshot) => boolean;
  getProgressText: (hud: HudSnapshot) => string;
}

export const CHARACTER_DOSSIERS: CharacterDossier[] = [
  {
    id: 'liyue',
    name: '璃月',
    title: '星咏圣女',
    factionTitle: '星穹神殿末代星咏圣女',
    factionTagline: '以月光与祈祷缝补破碎天幕的静默守灯人',
    artifactName: '「无字星咏典 · 月弧圣冠」',
    artifactDesc: '传承自星穹水门神殿的银白圣典，书页本应只铭刻救世祷文，唯独最后一页留着空白的愿望栏。',
    accentColor: '#d8b4fe',
    glowColor: 'rgba(216, 180, 254, 0.34)',
    elementLabel: '星辉奥术 · 月轮护佑',
    originBiomeId: 'glade',
    originLabel: '翡翠星光幽谷 · 星穹水门神殿',
    epigraph: '「神殿教会我替所有人祈祷……却没教过我，想把一个人留在身边该怎么许愿。」',
    publicProfile:
      '作为星穹神殿在永夜星蚀后幸存的最后一位星咏圣女，璃月习惯把一切温柔留给世界，把沉默留给自己。她总会在起雾的湖畔数着星星哼唱微微走调的古圣歌，却从不认为自己有资格拥有“私心”。',
    secretMemory:
      '在星蚀降临前的最后一夜，年幼的她曾将一盏没有写上名字的小灯放入镜湖。她其实一直记得水门神殿倒塌前的钟声，也一直害怕下一次黎明来临后，身边只剩下冰冷的石柱与自己的影子。',
    deepFateTitle: '宿命秘档 · 第一百零一个愿望',
    deepFateEntry:
      '星穹典籍最后的禁忌预言写道：「无私的圣女若生出偏爱，双星月轮便将超越神殿的律法，化作永恒相伴的光冕。」当你在花亭与誓约坛间向她伸出手，那栏空白了一辈子的愿望，终于悄然写上了你的名字。',
    unlockMemoryHint: '与璃月羁绊达到 25（在意）即可解封',
    unlockFateHint: '与璃月羁绊达到 135 或缔结星海誓约即可解封',
    isUnlockedMemory: (hud) => hud.heroines.liyue.bondPoints >= 25 || hud.heroines.liyue.completedChapters.length >= 1,
    isUnlockedDeepFate: (hud) => hud.heroines.liyue.bondPoints >= 135 || hud.heroines.liyue.vowed,
    getProgressText: (hud) => `羁绊 ${hud.heroines.liyue.bondPoints}${hud.heroines.liyue.vowed ? ' · 已誓约' : ' / 135'}`,
  },
  {
    id: 'feiyan',
    name: '绯炎',
    title: '炽翎剑姬',
    factionTitle: '赤绯骑士团残焰继承者',
    factionTagline: '以孤勇烈焰守护云泉与红丝带的傲娇剑客',
    artifactName: '「炽翎断刃 · 红莲系带」',
    artifactDesc: '以火山余烬锻造的轻灵长剑，剑柄缠绕着赤绯骑士团旧日凯旋时留下的最后一条褪色红丝带。',
    accentColor: '#fb923c',
    glowColor: 'rgba(251, 146, 60, 0.34)',
    elementLabel: '炽焰战技 · 凰翼斩芒',
    originBiomeId: 'sakura',
    originLabel: '绯樱云泉高地 · 千本绯樱云顶大鸟居',
    epigraph: '「才不是担心你！本剑姬只是绝不允许我的搭档输给区区魔物！」',
    publicProfile:
      '身负赤绯骑士团最后的荣誉，绯炎总是抢在所有人前面挥出第一剑。她相信唯有变得足够强大、绝不示弱，才不会被世界再次抛下——哪怕嘴上从不肯服软，却总会悄悄把烤得最暖的星果推到你手边。',
    secretMemory:
      '千本大鸟居下的第十二棵古樱树，其实刻着她第一次输给星蚀魔物时留下的剑痕。她害怕的从来不是失败或伤痛，而是「如果我不够强，你就不会再回头看我了吧」。',
    deepFateTitle: '宿命秘档 · 第一次愿意收剑的人',
    deepFateEntry:
      '骑士团祖训教导她「剑在人在」，唯有你轻声告诉她「不用赢也很好」。炽翎剑锋在那一夜第一次化作温柔的篝火——传说赤绯最后的继承者只有在真正信任的伴侣面前，才会卸下盔甲，把红丝带系上两人的手腕。',
    unlockMemoryHint: '与绯炎羁绊达到 25（在意）即可解封',
    unlockFateHint: '与绯炎羁绊达到 135 或缔结星海誓约即可解封',
    isUnlockedMemory: (hud) => hud.heroines.feiyan.bondPoints >= 25 || hud.heroines.feiyan.completedChapters.length >= 1,
    isUnlockedDeepFate: (hud) => hud.heroines.feiyan.bondPoints >= 135 || hud.heroines.feiyan.vowed,
    getProgressText: (hud) => `羁绊 ${hud.heroines.feiyan.bondPoints}${hud.heroines.feiyan.vowed ? ' · 已誓约' : ' / 135'}`,
  },
  {
    id: 'xiyin',
    name: '汐音',
    title: '晶澜炼金师',
    factionTitle: '苍穹观星院首席炼金观测者',
    factionTagline: '以理性公式测量宇宙心跳的天才观测少女',
    artifactName: '「零误差以太棱镜仪 · 观星怀表」',
    artifactDesc: '由以太晶塔核心切片打磨而成的随身棱镜，能捕获极光频率、魔法化学反应，甚至细微的心率波动。',
    accentColor: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.34)',
    elementLabel: '冰晶雷棱 · 以太折射',
    originBiomeId: 'crystal',
    originLabel: '苍穹水晶峡谷 · 以太晶塔大教堂',
    epigraph: '「实验样本？才不是呢——你是我唯一算不出公式、却最想私藏的异常变量~」',
    publicProfile:
      '昔日苍穹观星院最年轻的首席炼金师，汐音习惯把情感拆解成可预测的变量与概率。她总能以俏皮从容的语调调配出最优魔药和极光折射阵列，似乎世间万物都在她的演算掌心之中。',
    secretMemory:
      '在她随身携带的加密棱镜档案里，藏着一份名为《编号 000：无法收敛的心跳误差》的实验记录——从你第一次笑着递给她一颗星糖开始，她精密运转了十年的怀表便慢了半拍。',
    deepFateTitle: '宿命秘档 · 无期限观测报告',
    deepFateEntry:
      '观星院曾以为只要破解星蚀方程便能拯救世界，唯有汐音在晶塔顶层得出了截然不同的结论：让秘境重新发光的不是完美的演算，而是“甘愿为你偏离最优解”的勇气。她的终极报告上只有一行结论——观测期限：永恒。',
    unlockMemoryHint: '与汐音羁绊达到 25（在意）即可解封',
    unlockFateHint: '与汐音羁绊达到 135 或缔结星海誓约即可解封',
    isUnlockedMemory: (hud) => hud.heroines.xiyin.bondPoints >= 25 || hud.heroines.xiyin.completedChapters.length >= 1,
    isUnlockedDeepFate: (hud) => hud.heroines.xiyin.bondPoints >= 135 || hud.heroines.xiyin.vowed,
    getProgressText: (hud) => `羁绊 ${hud.heroines.xiyin.bondPoints}${hud.heroines.xiyin.vowed ? ' · 已誓约' : ' / 135'}`,
  },
  {
    id: 'yeliuli',
    name: '夜琉璃',
    title: '暗影拾忆人',
    factionTitle: '星蚀影界“拾忆人”',
    factionTagline: '披着漆黑羽衣穿梭于裂隙暗影中的神秘宿敌与暗中守护者',
    artifactName: '「折翼黑羽 · 逆时影琉」',
    artifactDesc: '边缘泛着微紫流光的黑羽契物，每当星蚀吞没记忆，它便会悄然藏匿一缕行将熄灭的人间余温。',
    accentColor: '#e879f9',
    glowColor: 'rgba(232, 121, 249, 0.34)',
    elementLabel: '影界裂隙 · 暗羽斩盾',
    originBiomeId: 'ember',
    originLabel: '熔岩黑曜山脉 · 永夜星蚀黑曜圣坛',
    epigraph: '「别误会，我只是不想让它毁掉你们的记忆……等我，笨蛋。」',
    publicProfile:
      '传闻中游走于黑曜山脉与星蚀裂隙之间的神秘少女。世人畏惧她“窃取记忆”的恶名，称她为影界的叛徒与宿敌；然而每当你孤身面对巨像绝境，暗处却总会掠过一道替你斩碎星蚀护盾的紫黑羽芒。',
    secretMemory:
      '你在秘境深处拾到的黑羽便签上，字迹清冷中带着不易察觉的克制——她之所以“偷走”某些片段，是为了抢在星蚀潮彻底抹去它们之前，用自己的影琉璃躯壳替大家把“活着的感觉”封存下来。',
    deepFateTitle: '宿命秘档 · 阴影之外的约定',
    deepFateEntry:
      '古纪元最后被遗忘的星辰守护者，便是夜琉璃的真身。她独自行走了三百个没有温度的寒夜，直至你的星火照亮黑曜圣坛的裂缝。她留下的最后一句残响写着：「下一次见面，我不会再躲在巨像的阴影后面了。」',
    unlockMemoryHint: '搜集至少 1 处黑羽夜迹即可解封',
    unlockFateHint: '搜集 3 处黑羽夜迹或击破星蚀巨像即可解封',
    isUnlockedMemory: (hud) => hud.nightTracesFound >= 1,
    isUnlockedDeepFate: (hud) => hud.nightTracesFound >= 3 || hud.defeatedBosses >= 1,
    getProgressText: (hud) => `夜迹 ${hud.nightTracesFound}/${hud.nightTracesTotal}${hud.defeatedBosses > 0 ? ' · 已破巨像' : ''}`,
  },
];

export interface WorldWonderEntry {
  id: string;
  title: string;
  category: string;
  locationLabel: string;
  biomeId?: BiomeId;
  accentColor: string;
  icon: string;
  summary: string;
  chronicle: string;
  unlockHint: string;
  checkUnlocked: (hud: HudSnapshot) => boolean;
  getProgress: (hud: HudSnapshot) => { current: number; target: number; label: string };
}

export const WORLD_WONDERS_ARCHIVE: WorldWonderEntry[] = [
  {
    id: 'wonder-ice-bridge',
    title: '镜湖星辉冰桥现象',
    category: '自然奇观',
    locationLabel: '翡翠星光幽谷 · 镜湖',
    biomeId: 'glade',
    accentColor: '#67e8f9',
    icon: '❄️',
    summary: '冰霜魔力轻触镜湖水面时，星髓结晶会瞬间凝成可踏行其上的发光浮冰廊桥。',
    chronicle:
      '由于镜湖正下方沉睡着太初「初星核」的冷光脉络，普通湖水在这里拥有惊人的魔力记忆性。每当星旅者对水面挥出冰霜法术，结晶便会依照先民星轨阵列排列成晶莹浮板——璃月说，那就像是有人把银河折下来铺成了路。',
    unlockHint: '初始秘境档案 · 已可直接阅览',
    checkUnlocked: () => true,
    getProgress: () => ({ current: 1, target: 1, label: '已记录' }),
  },
  {
    id: 'wonder-pillars',
    title: '古代星灯柱阵列',
    category: '文明遗迹',
    locationLabel: '横跨百公里四大秘境',
    accentColor: '#fde68a',
    icon: '🏮',
    summary: '银冠星穹纪先民修建的共振路标网络，以串联灵脉抵御永夜星蚀。',
    chronicle:
      '散落在幽谷、云泉、峡谷与火山边缘的古老石柱并非寻常路灯。它们彼此由地下以太光缆相连，只要连续点燃，便能将沉寂的星潮重新牵引回夜空，让远在数公里外的奇观再次彼此呼应。',
    unlockHint: '点亮任意 1 座古代星灯柱即可解封',
    checkUnlocked: (hud) => hud.pillarsLitCount >= 1,
    getProgress: (hud) => ({
      current: hud.pillarsLitCount,
      target: Math.max(1, hud.pillarsTotalCount),
      label: `${hud.pillarsLitCount} / ${hud.pillarsTotalCount} 座`,
    }),
  },
  {
    id: 'wonder-vow-altar',
    title: '星海誓约坛起源',
    category: '羁绊圣物',
    locationLabel: '自建家园 · 极光交汇点',
    accentColor: '#f472b6',
    icon: '💍',
    summary: '能够把两人的心跳频率刻录进极光天幕、令苍穹镶上誓约金边的远古仪轨。',
    chronicle:
      '银冠纪的恋人们深信，世间没有任何石碑能抵挡星蚀的遗忘，唯有「共同度过的日常」与「双人共鸣的极光」永不风化。当你在这片秘境亲手筑起栖身之地、并将羁绊推进至心意相通，星海誓约坛便会回应你的呼唤。',
    unlockHint: '建造任意 1 座秘境建筑，或与任意女主羁绊 ≥ 60 解封',
    checkUnlocked: (hud) =>
      hud.buildingCount >= 1 ||
      hud.heroines.liyue.bondPoints >= 60 ||
      hud.heroines.feiyan.bondPoints >= 60 ||
      hud.heroines.xiyin.bondPoints >= 60 ||
      hud.heroines.liyue.vowed ||
      hud.heroines.feiyan.vowed ||
      hud.heroines.xiyin.vowed,
    getProgress: (hud) => {
      const maxBond = Math.max(
        hud.heroines.liyue.bondPoints,
        hud.heroines.feiyan.bondPoints,
        hud.heroines.xiyin.bondPoints
      );
      if (hud.buildingCount >= 1) {
        return { current: hud.buildingCount, target: 1, label: `已筑 ${hud.buildingCount} 座建筑` };
      }
      return { current: Math.min(60, maxBond), target: 60, label: `最高羁绊 ${maxBond} / 60` };
    },
  },
  {
    id: 'wonder-black-feather',
    title: '夜琉璃的黑羽契约',
    category: '隐秘档案',
    locationLabel: '暗影裂隙 · 秘境夜迹',
    biomeId: 'ember',
    accentColor: '#e879f9',
    icon: '🪶',
    summary: '每一根落在风里的紫黑翎羽，都是一段被强行抢救下来的温柔记忆。',
    chronicle:
      '契约的代价远比外人想象得残酷：每当夜琉璃将他人的珍贵记忆封入黑羽，自己就会承受双倍的孤寂与遗忘反噬。然而她仍在黑夜里反复折返，只为等某一位不会忘记她的星旅者，亲手把散落的碎片拼接完整。',
    unlockHint: '寻获至少 1 处黑羽夜迹即可解封',
    checkUnlocked: (hud) => hud.nightTracesFound >= 1,
    getProgress: (hud) => ({
      current: hud.nightTracesFound,
      target: Math.max(1, hud.nightTracesTotal),
      label: `${hud.nightTracesFound} / ${hud.nightTracesTotal} 处`,
    }),
  },
  {
    id: 'wonder-eclipse-colossus',
    title: '星蚀巨像之谜',
    category: '禁忌造物',
    locationLabel: '熔岩黑曜山脉 · 黑曜圣坛',
    biomeId: 'ember',
    accentColor: '#fb7185',
    icon: '⚔️',
    summary: '盘踞于火山圣坛的巨型暗影造物，体内核心竟封存着古文明最后一道警钟频率。',
    chronicle:
      '汐音破译的残片显示，「星蚀巨像」起初并非毁灭兵器，而是银冠纪先民为封堵苍穹裂隙而铸造的守门巨像。永夜降临后，它吞噬了过量星蚀黑潮而陷入狂暴，唯有以羁绊合击与暗羽破盾将其击败，圣坛的熔金才能重归宁静。',
    unlockHint: '击破星蚀巨像，或搜集至少 2 处黑羽夜迹解封',
    checkUnlocked: (hud) => hud.defeatedBosses >= 1 || hud.nightTracesFound >= 2,
    getProgress: (hud) =>
      hud.defeatedBosses >= 1
        ? { current: hud.defeatedBosses, target: 1, label: `已击破 ${hud.defeatedBosses} 次` }
        : { current: hud.nightTracesFound, target: 2, label: `夜迹 ${hud.nightTracesFound} / 2` },
  },
  {
    id: 'wonder-floating-islands',
    title: '浮空星岛遗迹',
    category: '失落神迹',
    locationLabel: '苍穹云层之上 · 远景星海',
    biomeId: 'crystal',
    accentColor: '#a78bfa',
    icon: '🏝️',
    summary: '悬停在高空极光之下的破碎浮岛，传闻藏着通往第二纪元星海的阶梯。',
    chronicle:
      '每逢极光最澄澈的深夜，抬头便可望见数座绕着云海缓慢浮动的苍白孤岛。它们曾是银冠星穹纪用于观测星轨的「天顶观星台」——在星蚀撕裂大陆时挣脱引力升上云端，静静等待着百公里地上星灯尽数重燃的那一天。',
    unlockHint: '等级达到 Lv.2、建造 ≥ 3 座建筑或点亮 ≥ 3 座古灯柱解封',
    checkUnlocked: (hud) => hud.player.level >= 2 || hud.buildingCount >= 3 || hud.pillarsLitCount >= 3,
    getProgress: (hud) => {
      if (hud.player.level >= 2) return { current: hud.player.level, target: 2, label: `星旅者 Lv.${hud.player.level}` };
      if (hud.buildingCount >= 3) return { current: hud.buildingCount, target: 3, label: `建筑 ${hud.buildingCount} / 3` };
      return { current: hud.pillarsLitCount, target: 3, label: `古灯柱 ${hud.pillarsLitCount} / 3` };
    },
  },
];
