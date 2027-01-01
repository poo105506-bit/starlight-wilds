import { selectRomanceScript } from './extensions/romanceScripts';
import { toCodexStage } from './extensions/registry';
import {
  DailyExperienceLog,
  HeroineDefinition,
  HeroineId,
  HeroineState,
  RelationshipStage,
  RomanceChapter,
} from './types';

export const STAGE_META: Record<
  RelationshipStage,
  { label: string; color: string; minPoints: number; behaviorDesc: string }
> = {
  stranger: {
    label: '初遇·陌生',
    color: '#94a3b8',
    minPoints: 0,
    behaviorDesc: '保持礼貌距离，观察你如何对待这片秘境',
  },
  curious: {
    label: '在意',
    color: '#7dd3fc',
    minPoints: 25,
    behaviorDesc: '开始主动点评你的法术与环境反应，会偷偷为你留小东西',
  },
  favor: {
    label: '偏心',
    color: '#c084fc',
    minPoints: 60,
    behaviorDesc: '牵手时出现专属星露，建造她的专属空间会展露罕见依赖',
  },
  jealous: {
    label: '吃醋波澜',
    color: '#fb7185',
    minPoints: 95,
    behaviorDesc: '会在意你陪别人或摸星灵太久，触发专属哄人互动与修罗场',
  },
  confessed: {
    label: '心意确认',
    color: '#f472b6',
    minPoints: 135,
    behaviorDesc: '夜空极光染上绯粉，吐露最深处不敢言说的秘密与愿望',
  },
  daily: {
    label: '亲密日常',
    color: '#f9a8d4',
    minPoints: 185,
    behaviorDesc: '把你的家园当成归处，松手太久会自然牵回你的手',
  },
  vowed: {
    label: '星海誓约',
    color: '#fde68a',
    minPoints: 230,
    behaviorDesc: '夜空极光镶上金边，完成四幕誓约仪式，解锁双人永恒日常',
  },
};

export function computeRelationshipStage(
  bondPoints: number,
  jealousy: number,
  vowed: boolean
): RelationshipStage {
  if (vowed) return 'vowed';
  if (bondPoints >= 185) return 'daily';
  if (bondPoints >= 135) return 'confessed';
  if (jealousy >= 35 && bondPoints >= 75) return 'jealous';
  if (bondPoints >= 95 && jealousy >= 20) return 'jealous';
  if (bondPoints >= 60) return 'favor';
  if (bondPoints >= 25) return 'curious';
  return 'stranger';
}

export const HEROINES: HeroineDefinition[] = [
  {
    id: 'liyue',
    name: '璃月',
    title: '星咏圣女',
    archetype: '温柔隐忍 · 不会为自己许愿',
    coreContrast: '神殿教她永远无私，直到你第一次问「你想要什么」，她的空白愿望栏才开始跳动。',
    tagline: '「神殿教会我替所有人祈祷……却没教过我，想把一个人留在身边该怎么许愿。」',
    accentColor: '#d8b4fe',
    glowColor: '#e9d5ff',
    secondaryColor: '#4c1d95',
    lightSignature: 'lunar_breath',
    element: 'arcane',
    favoriteResource: 'starlight_shard',
    secondFavoriteResource: 'star_dew',
    favoriteBuilding: 'gazebo',
    favoriteSpotName: '朝星观星花亭',
    bondUltimateName: '星月同辉 · Astral Embrace',
    bondUltimateDesc: '展开双星月轮涤荡全屏魔物，并以金色星雨治愈全体生命。',
    vowWishLine: '「我不需要拯救世界那样宏大的誓言……我只想要一个小小的私心：明年、后年、以后的每一年，都想和你一起数星星。」',
    stageNicknames: {
      stranger: '旅人先生',
      curious: '远方的星旅者',
      favor: '我的灯火',
      jealous: '总让人担心的你',
      confessed: '我第一个私心',
      daily: '亲爱的星旅者',
      vowed: '星海誓约伴侣',
    },
    ambientLines: {
      night: [
        '「一颗、两颗、三颗……啊，被你发现我在紧张地数星星了吗？」',
        '「夜色变深蓝紫了呢，把我的月光分你一半吧。」',
      ],
      aurora: [
        '「抬头看！星潮极光好像映出了我们此刻的心意……」',
        '「极光流淌下来的声音，像一首只唱给我们听的圣歌。」',
      ],
      sakura: [
        '「樱花落在肩上时，心跳好像漏了一拍。」',
        '「这里的雾气暖暖的，连平时说不出口的话都想讲给你听。」',
      ],
      campfire: [
        '「火光映在你的侧脸上，比神殿里所有的圣灯都更让我安心。」',
        '「今晚的营火夜谈，我可以多听听你的事吗？」',
      ],
      buildGood: [
        '「你真的为我留了一座朝向星空的观星花亭……这是我第一次拥有属于自己的角落。」',
      ],
      buildGeneric: [
        '「灯火一点点亮起来了，这里越来越像“我们的家”了呢。」',
      ],
      iceBridge: [
        '「冰面映出了天上的星河……慢一点，抓紧我的手再走过去。」',
      ],
      pillarsLit: [
        '「整排古灯柱同时亮起来的瞬间……真的像星星落到人间了。」',
      ],
      battle: [
        '「别怕，我的月光护盾一直都在你身后。」',
        '「请把后背交给我吧，我会替你挡住寒夜。」',
      ],
      handHold: [
        '「你的掌心好暖……明明平时都是我给别人赐福，现在却被你治愈了。」',
        '「牵着手的时候，脚下的夜光花都跟着绽放了呢。」',
      ],
      handHoldFast: [
        '「呀、走太快啦……裙摆要跟不上你的脚步了啦！」',
      ],
      handHoldRegrab: [
        '「……只是怕夜里起雾会走散，所以才自己牵回来的哦。」',
      ],
      petJealous: [
        '「哼……你今天摸小星灵的次数，比牵我的手还要多呢。祈祷词里我要悄悄念叨你三遍。」',
      ],
      jealous: [
        '「愿星辉庇佑大家……尤其是某位总让别人靠得太近的【你的名字】。」',
        '「刚才念祈祷词时，我把你的名字念得比星辰还重……你有听见吗？」',
      ],
      idle: [
        '「♪~ 啊，糟糕，圣歌又哼走调了，你刚刚没听见对吧？」',
        '「只要你在视野里，心里就不会空落落的。」',
      ],
    },
    chapters: [
      {
        id: 'liyue-ch1',
        chapterNumber: 1,
        title: '空白的愿望栏',
        subtitle: '微光萤火林 · 星夜初逢',
        requiredBond: 0,
        sceneBackdrop: 'glade_night',
        rewardText: '解锁璃月「在意」线索 · 关系进展 +28',
        lines: [
          {
            speaker: 'narrator',
            text: '翡翠苔藓在夜风中明暗呼吸，几簇萤火盘旋在银发少女身侧。她正轻声哼着一段微微走调的圣歌，指尖点着夜空一颗颗数星星。',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            text: '「呀——！你、你什么时候站在那里的？刚才圣歌最后一个音绝对没有跑调，一定是风把音吹歪了。」',
          },
          {
            speaker: 'heroine',
            mood: 'normal',
            text: '「神殿让我记录每位旅人的愿望。你的愿望是探索这片自由的秘境吗？那我替你记在星卷第一页。」',
          },
          {
            speaker: 'player',
            text: '「那璃月你自己的愿望呢？翻遍整本星卷，怎么唯独你那一页是空白的？」',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            heartbeat: true,
            text: '「……欸？我、我自己的愿望？圣女必须无私，从来没有人问过我想要什么……奇怪，为什么心跳突然这么乱……」',
            choices: [
              {
                label: '「从今天起，你不用只当无私的圣女，可以对我任性一点。」',
                bondDelta: 30,
                replySpeaker: 'heroine',
                replyMood: 'blush',
                replyText: '「任性……吗？那如果我说，今晚想让你陪我多看一会儿星星，算不算太贪心？」',
                bonusHeartBurst: true,
              },
              {
                label: '「那第一条愿望由我来填：我陪你把整片秘境的灯都点亮。」',
                bondDelta: 26,
                replySpeaker: 'heroine',
                replyMood: 'happy',
                replyText: '「你连许愿都这么温柔……好，那这一页我只为你留着。」',
                bonusHeartBurst: true,
              },
            ],
          },
        ],
      },
      {
        id: 'liyue-ch2',
        chapterNumber: 2,
        title: '火光里的偏心',
        subtitle: '暖光营火 · 深夜低语',
        requiredBond: 40,
        sceneBackdrop: 'campfire',
        rewardText: '解锁「月光祝福」每日增益 · 关系进展 +32',
        lines: [
          {
            speaker: 'narrator',
            text: '营火噼啪作响，远处夜虫轻鸣。璃月抱着双膝坐在你身旁，月白色的微光随着她的呼吸轻轻起伏。',
          },
          {
            speaker: 'heroine',
            mood: 'normal',
            text: '「今天看你点亮星火、搭起营地的时候，我忽然发现自己走神了三次。神殿如果知道圣女祈祷时满脑子都是一个人，一定会罚我抄星典吧。」',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            text: '「而且……刚才念祝福词时，我把你的名字念得比所有人都重。这算不算，我已经开始偏心了？」',
            choices: [
              {
                label: '轻轻把外衣披在她肩上：「那我也只偏心你一个。」',
                bondDelta: 34,
                replySpeaker: 'heroine',
                replyMood: 'blush',
                replyText: '「……笨蛋。你靠这么近，我的耳尖都被火光——不，是被你烤烫了。别松手，再靠一会儿好不好？」',
                unlockBuff: '月光护佑（最大生命 +25）',
                bonusHeartBurst: true,
              },
              {
                label: '「以后每天晚上，我都给你生最暖的营火。」',
                bondDelta: 28,
                replySpeaker: 'heroine',
                replyMood: 'happy',
                replyText: '「一言为定。不管白天走多远，夜里我都会回到你的火光旁。」',
                unlockBuff: '月光护佑（最大生命 +25）',
              },
            ],
          },
        ],
      },
      {
        id: 'liyue-ch3',
        chapterNumber: 3,
        title: '雾气与失控的心跳',
        subtitle: '绯樱温泉峡 · 樱瓣水波',
        requiredBond: 85,
        sceneBackdrop: 'sakura_spring',
        rewardText: '解锁璃月深层回忆 · 关系进展 +36',
        lines: [
          {
            speaker: 'narrator',
            text: '温润的雾气漫过绯樱水面，竹筒鹿威“咚”地轻敲一声，风铃在晚风中摇碎星影。她指尖拂过飘落的发光樱瓣，声音比平时更轻更近。',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            heartbeat: true,
            text: '「其实我一直很害怕……如果有一天秘境恢复平静，你完成了冒险，是不是就会转身离开，只留我一个人守着空荡荡的星卷？」',
          },
          {
            speaker: 'heroine',
            mood: 'jealous',
            text: '「看到你和绯炎并肩冲锋、和汐音一起大笑的时候，我明明该替你高兴，可胸口却闷闷的……原来这就是书里写的“吃醋”啊。」',
            choices: [
              {
                label: '握住她湿润微凉的手：「我建家园、点亮灯塔，从来都是为了留下来陪你。」',
                bondDelta: 38,
                jealousyDelta: -25,
                replySpeaker: 'heroine',
                replyMood: 'vow',
                replyText: '「……你听到我的心跳了吗？以前总觉得安静才是圣女的修行，现在却觉得，为你失控的心跳声最好听。」',
                bonusHeartBurst: true,
              },
              {
                label: '「你的愿望栏，现在可以写下第一个自私的愿望了。」',
                bondDelta: 34,
                jealousyDelta: -20,
                replySpeaker: 'heroine',
                replyMood: 'blush',
                replyText: '「那我写下了……不许偷看，等极光变成粉色那天再念给你听。」',
                bonusHeartBurst: true,
              },
            ],
          },
        ],
      },
      {
        id: 'liyue-ch4',
        chapterNumber: 4,
        title: '粉色极光下的告白',
        subtitle: '星潮极光夜 · 观星露台',
        requiredBond: 135,
        sceneBackdrop: 'aurora_ridge',
        rewardText: '解锁「心意确认」与誓约资格 · 关系进展 +42',
        lines: [
          {
            speaker: 'narrator',
            text: '夜空中的星潮极光缓缓褪去冷蓝，晕染出温柔炽烈的绯粉色。璃月站在星光花亭边，银发在微风里泛着细碎月辉。',
          },
          {
            speaker: 'heroine',
            mood: 'vow',
            heartbeat: true,
            text: '「你看天上的极光，它变成我们心意的颜色了。我终于想明白那页空白的愿望栏该填什么了。」',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            heartbeat: true,
            text: '「我不想再做高高在上的星咏圣女了。我想做能牵着你的手、在营火旁靠着你睡着、每天早上第一个看见你的……只属于你的璃月。」',
            choices: [
              {
                label: '拥她入怀：「我也喜欢你，璃月。我们去誓约坛吧。」',
                bondDelta: 45,
                replySpeaker: 'heroine',
                replyMood: 'vow',
                replyText: '「嗯……手背发烫了呢。只要你站在誓约坛前，我就把余生所有的星光都交给你。」',
                bonusHeartBurst: true,
              },
            ],
          },
        ],
      },
      {
        id: 'liyue-ch5',
        chapterNumber: 5,
        title: '星海誓约 · 明年也看星星',
        subtitle: '自建星海誓约坛 · 终章仪式',
        requiredBond: 185,
        sceneBackdrop: 'vow_altar',
        rewardText: '触发全图灯海「星海誓约仪式」· 极光镶金边',
        lines: [
          {
            speaker: 'narrator',
            text: '钢琴单音在星夜中轻轻敲响。你亲手建造的每一盏灯塔、每一棵绯樱树与发光苔藓仿佛听见召唤，在远方次第苏醒。',
          },
          {
            speaker: 'heroine',
            mood: 'vow',
            heartbeat: true,
            text: '「我不需要拯救世界那样宏大的誓言……我只想要一个小小的私心：明年、后年、以后的每一年，都想和你一起看星星。」',
            choices: [
              {
                label: '执起她的手，在星海誓约坛烙下星纹！',
                bondDelta: 55,
                replySpeaker: 'heroine',
                replyMood: 'vow',
                replyText: '「星星落下来了……这一次，它们全部都在为我们亮着。我爱你，我的星旅者。」',
                bonusHeartBurst: true,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'feiyan',
    name: '绯炎',
    title: '炽翎剑姬',
    archetype: '傲娇直球 · 怕被落下的强者',
    coreContrast: '拼命变强是怕不够强就不配被留下；你说「不用赢也很好」的那一刻，她当场收剑破防。',
    tagline: '「才不是担心你！本剑姬只是绝不允许我的搭档输给区区魔物！」',
    accentColor: '#fb7185',
    glowColor: '#ff9248',
    secondaryColor: '#881337',
    lightSignature: 'ember_sparks',
    element: 'fire',
    favoriteResource: 'ember_core',
    secondFavoriteResource: 'sakura_petal',
    favoriteBuilding: 'campfire',
    favoriteSpotName: '炽暖营火练剑坪',
    bondUltimateName: '炽心共舞 · Crimson Waltz',
    bondUltimateDesc: '与你背靠背旋舞绽放炽金凤凰双翼，横扫巨额火焰冲击波并点燃四周。',
    vowWishLine: '「我这一辈子都在拼命追赶，怕一松懈就会被丢下……但今天我想把剑插在地上。不打了，以后每一次日落，你都坐下来陪我好不好？」',
    stageNicknames: {
      stranger: '喂，新来的',
      curious: '搭档',
      favor: '笨蛋搭档',
      jealous: '不准乱跑的家伙',
      confessed: '我最重要的人',
      daily: '我的专属后背',
      vowed: '凰翼永誓之人',
    },
    ambientLines: {
      night: [
        '「夜里风凉，走我火光这边！……剑穗晃得欢？那、那是风吹的！」',
        '「只要你在我视线里，黑夜就一点也不可怕。」',
      ],
      aurora: [
        '「哇——这极光帅呆了！快看，它好像在跟着我们的剑意发光！」',
      ],
      sakura: [
        '「绯樱温泉峡的风吹得人骨头都酥了……今天特许你陪我多待十分钟！」',
      ],
      campfire: [
        '「来来来，烤星果我留了最甜的一半给你，不许嫌烫！」',
        '「白天打累了吧？坐过来点，靠我肩上歇五分钟不丢人。」',
      ],
      buildGood: [
        '「这营火位置绝了！白天练剑、晚上烤果子，你还真记得留给我一块地盘啊！」',
      ],
      buildGeneric: [
        '「越盖越气派了嘛！谁敢来拆我们的家，先问过我的凤凰刃！」',
      ],
      iceBridge: [
        '「哇哦，水面冻成冰桥了！看我滑过去——喂，快拉住我别摔了！」',
      ],
      pillarsLit: [
        '「轰——全亮了！火焰就该这么痛快地烧起来才对嘛！」',
      ],
      battle: [
        '「看好了！我的烈焰帮你挂火，快接一发霜晶或者星雷炸穿它们！」',
        '「受伤了就躲我身后！我才不会让你在我面前倒下！」',
      ],
      handHold: [
        '「手、手心好烫……笨蛋，别握得那么紧啦，我剑都快拿不稳了！」',
        '「哼，既然你非要牵着，那我勉强放慢脚步陪你逛逛好了。」',
      ],
      handHoldFast: [
        '「喂喂走这么快干嘛！差点把我都拽飞了，慢一点啦！」',
      ],
      handHoldRegrab: [
        '「……松手这么久干嘛？只是怕你一个人乱跑撞到怪，手给我！」',
      ],
      petJealous: [
        '「喂！你今天摸那只小星灵比摸我头还多！我可比它厉害一百倍好吗！」',
      ],
      jealous: [
        '「站住！我站你们中间——他今天早就约好先陪我练剑了！」',
        '「喂！你们俩靠那么近干嘛？说好了今天先陪我练剑的！」',
      ],
      idle: [
        '「剑穗又晃起来了？才不是因为见到你开心呢！」',
        '「今天要不要再去废墟踢馆？有你在我完全不虚！」',
      ],
    },
    chapters: [
      {
        id: 'feiyan-ch1',
        chapterNumber: 1,
        title: '炽焰试剑与藏起的伤',
        subtitle: '微光萤火林 · 火星四溅',
        requiredBond: 0,
        sceneBackdrop: 'glade_night',
        rewardText: '解锁绯炎「在意」线索 · 关系进展 +28',
        lines: [
          {
            speaker: 'narrator',
            text: '一道炽红弧光掠过林间，火星顺着夜风上飘。绯炎收剑转身，红艳的剑穗正晃得格外欢快，可她左手袖口却悄悄藏着一道擦伤。',
          },
          {
            speaker: 'heroine',
            mood: 'battle',
            text: '「不错嘛！刚才那记法术的时机卡得刚好。怎么样，本剑姬的火焰斩击够不够帅？只要我够强，就绝对不会拖你后腿！」',
          },
          {
            speaker: 'player',
            text: '「别藏了，你手腕擦伤了。绯炎，你不用每次都拼命赢给我看。」',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            heartbeat: true,
            text: '「什、什么？！这点小伤根本不算——等等，你刚才说……不用赢也很好？小时候师门都说我天赋不够，不拼命就会被丢下……」',
            choices: [
              {
                label: '替她缠上星光绷带：「不管赢不赢，我都不会把你落下。」',
                bondDelta: 32,
                replySpeaker: 'heroine',
                replyMood: 'blush',
                replyText: '「……讨厌，眼睛进火星子了啦！别盯着我看！记住你今天说的话，敢反悔我就拿剑追你到天涯海角！」',
                bonusHeartBurst: true,
              },
              {
                label: '「以后我们背靠背打，危险我分你一半。」',
                bondDelta: 26,
                replySpeaker: 'heroine',
                replyMood: 'happy',
                replyText: '「哼，这还差不多！既然你都这么说了，那以后我就把后背交给你咯！」',
              },
            ],
          },
        ],
      },
      {
        id: 'feiyan-ch2',
        chapterNumber: 2,
        title: '篝火偷心与红丝带',
        subtitle: '暖光营火 · 烤星果之夜',
        requiredBond: 40,
        sceneBackdrop: 'campfire',
        rewardText: '解锁「炽翎剑意」每日增益 · 关系进展 +32',
        lines: [
          {
            speaker: 'narrator',
            text: '火苗在夜色中跳动，绯炎把一根红金相间的剑穗丝带塞进你掌心，耳根红得几乎要和火星融为一体。',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            text: '「喂，这个你拿着！才不是什么定情信物，只是我多编了一条没地方放！带着它打架暴击率会变高——大概吧！」',
            choices: [
              {
                label: '当场系在法杖上：「真好看，就像你一直陪在我手边。」',
                bondDelta: 34,
                replySpeaker: 'heroine',
                replyMood: 'blush',
                replyText: '「笨、笨蛋！哪有人那么直白说出来的啊！！……不过，系在法杖上确实挺配的。」',
                unlockBuff: '炽翎剑意（法术伤害 +15%）',
                bonusHeartBurst: true,
              },
              {
                label: '「那我也要回送你一个只属于你的练剑坪。」',
                bondDelta: 28,
                replySpeaker: 'heroine',
                replyMood: 'happy',
                replyText: '「说话算话！要是敢敷衍我，我就把你的营火全烤成爆米花！」',
                unlockBuff: '炽翎剑意（法术伤害 +15%）',
              },
            ],
          },
        ],
      },
      {
        id: 'feiyan-ch3',
        chapterNumber: 3,
        title: '他先陪我练剑！',
        subtitle: '绯樱温泉峡 · 物理吃醋名场面',
        requiredBond: 85,
        sceneBackdrop: 'sakura_spring',
        rewardText: '解锁绯炎深层羁绊 · 关系进展 +36',
        lines: [
          {
            speaker: 'narrator',
            text: '温泉雾气漫过绯樱枝头，绯炎抱着双臂鼓起脸颊，脚步啪嗒啪嗒踩过来，直接站到了你正前方半步的距离。',
          },
          {
            speaker: 'heroine',
            mood: 'jealous',
            text: '「喂！我忍了一整个下午了！你今天夸璃月温柔、陪汐音测数据、还一直摸那只发光小家伙……到底什么时候才轮到我啊？！」',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            text: '「我不会像她们那样拐弯抹角……我就是想让你多看看我！不行吗？！」',
            choices: [
              {
                label: '直球回应：「行！今晚哪儿也不去，我眼里只有你一个。」',
                bondDelta: 40,
                jealousyDelta: -30,
                replySpeaker: 'heroine',
                replyMood: 'blush',
                replyText: '「呜……！犯规！直球打得比我的烈焰斩还狠！……哼，这回就原谅你了，快过来坐我旁边。」',
                bonusHeartBurst: true,
              },
              {
                label: '笑着摸摸她的头：「吃醋的剑姬也太可爱了。」',
                bondDelta: 32,
                jealousyDelta: -20,
                replySpeaker: 'heroine',
                replyMood: 'jealous',
                replyText: '「不许摸头！发型要乱了——好吧，只准摸三秒，不许停太快！」',
              },
            ],
          },
        ],
      },
      {
        id: 'feiyan-ch4',
        chapterNumber: 4,
        title: '第一次主动收剑',
        subtitle: '极光绯樱夜 · 强者的示弱',
        requiredBond: 135,
        sceneBackdrop: 'aurora_ridge',
        rewardText: '解锁「心意确认」与誓约资格 · 关系进展 +42',
        lines: [
          {
            speaker: 'narrator',
            text: '极光倾泻而下，绯炎破天荒地将炽翎长剑归入剑鞘，轻轻靠在你身侧坐了下来，手指悄悄勾住你的小指。',
          },
          {
            speaker: 'heroine',
            mood: 'vow',
            heartbeat: true,
            text: '「今天不想打了……陪我坐一会儿吧。以前我总觉得，只有握紧剑才不会被丢下。可现在握着你的手，比握着剑还要踏实。」',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            heartbeat: true,
            text: '「我喜欢你，超级超级喜欢你！说出来了就绝不收回——你敢不敢一辈子都站在我身边？」',
            choices: [
              {
                label: '十指相扣：「不止敢，我还要在誓约坛向整片秘境宣告。」',
                bondDelta: 45,
                replySpeaker: 'heroine',
                replyMood: 'vow',
                replyText: '「哈哈哈，那我就穿着最耀眼的红莲礼装等你！不许迟到啊，我的搭档！」',
                bonusHeartBurst: true,
              },
            ],
          },
        ],
      },
      {
        id: 'feiyan-ch5',
        chapterNumber: 5,
        title: '凰翼永誓 · 日落之约',
        subtitle: '自建星海誓约坛 · 终章仪式',
        requiredBond: 185,
        sceneBackdrop: 'vow_altar',
        rewardText: '触发全图灯海「星海誓约仪式」· 极光镶金边',
        lines: [
          {
            speaker: 'narrator',
            text: '夜幕降临，金色与绯红烟火冲天而起。曾经寸步不离剑柄的炽翎剑姬，此刻含泪笑着朝你伸出双手。',
          },
          {
            speaker: 'heroine',
            mood: 'vow',
            heartbeat: true,
            text: '「我这一辈子都在拼命追赶，怕一松懈就会被丢下……但今天我想把剑插在地上。不打了，以后每一次日落，你都坐下来陪我好不好？」',
            choices: [
              {
                label: '为她戴上星海誓约之纹，共舞漫天烟火！',
                bondDelta: 55,
                replySpeaker: 'heroine',
                replyMood: 'vow',
                replyText: '「太好了……这一次，换我永远守着你的心跳。我爱你！」',
                bonusHeartBurst: true,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'xiyin',
    name: '汐音',
    title: '晶澜炼金师',
    archetype: '聪明撩人 · 用实验掩饰心动自卑',
    coreContrast: '算得出所有最优配方，却算不出为何你随手给的糖就让她心跳失控；告白像一份无期限观测报告。',
    tagline: '「实验样本？才不是呢——你是我唯一算不出公式、却最想私藏的异常变量~」',
    accentColor: '#67e8f9',
    glowColor: '#38bdf8',
    secondaryColor: '#164e63',
    lightSignature: 'prism_rainbow',
    element: 'lightning',
    favoriteResource: 'crystal',
    secondFavoriteResource: 'star_dew',
    favoriteBuilding: 'turret',
    favoriteSpotName: '恒温棱镜实验塔',
    bondUltimateName: '晶海绮梦 · Prismatic Symphony',
    bondUltimateDesc: '在空中架起多重折射晶镜，交错轰出彩虹激光与超导雷暴，并回满法力。',
    vowWishLine: '「秘密笔记最后一页终于可以填上结论了：变量无法控制。建议：长期观测。观测对象：你。观测期限——无期限。」',
    stageNicknames: {
      stranger: '新样本号',
      curious: '有趣观测对象',
      favor: '特级变量先生',
      jealous: '数据异常的某人',
      confessed: '我的唯一偏爱',
      daily: '首席合租实验员',
      vowed: '无期限绑定对象',
    },
    ambientLines: {
      night: [
        '「大气折射率 1.0003，星光亮度达标……顺便一提，你现在的侧脸很好看。」',
      ],
      aurora: [
        '「光谱分析显示极光里多了心动的波段——别笑，这是严谨的炼金学！」',
      ],
      sakura: [
        '「温泉雾气让我的魔导书封面都起雾了呢。要不……帮我擦擦？」',
      ],
      campfire: [
        '「火温稳定，适合边喝热茶边复盘今天的“异常心跳数据”哦~」',
      ],
      buildGood: [
        '「哇！这座恒温棱镜实验塔完美卡在灵脉节点上！今晚我熬夜做实验，你要陪我哦。」',
      ],
      buildGeneric: [
        '「家园的光谱越来越丰富了呢，每一处都记在我的秘密素描本里啦。」',
      ],
      iceBridge: [
        '「哇，冰桥厚度 14.2 厘米、承重系数 3.8！不过保险起见，牵着我滑过去更安全~」',
      ],
      pillarsLit: [
        '「能量回路全线贯通！你的法术控制力简直像开挂一样迷人。」',
      ],
      battle: [
        '「我来铺霜电棱镜，你负责用大魔法收尾，这组反应数据绝对漂亮！」',
        '「别受伤呀，我的特级样本要是破了皮，我会很心疼的。」',
      ],
      handHold: [
        '「脉搏 86……89……哎呀，为什么一牵手，失控的总是我这边的传感器呀？」',
        '「牵手时环境星露析出率提升了 400%——这就是恋爱的化学反应吗~」',
      ],
      handHoldFast: [
        '「等等等！加速度超过舒适阈值啦！再跑快我要拿冰晶冻住你鞋底咯！」',
      ],
      handHoldRegrab: [
        '「咳，样本距离超出 2.5 米会影响共鸣采样，所以我主动把手牵回来了。」',
      ],
      petJealous: [
        '「统计显示你今天抚摸星灵 7 次、夸我聪明 0 次……样本先生，这数据严重失衡哦。」',
      ],
      jealous: [
        '「哎呀，刚才给某人配的药剂怎么不小心变成苦瓜味了？嗯，这是最新防花心配方~」',
        '「唔，刚配好的回蓝药剂怎么变成苦瓜味了？一定是某人分心导致的实验误差~」',
      ],
      idle: [
        '「唔，刚翻到笔记本第 42 页……不、不许偷看！上面全是正经的公式！」',
        '「要不要来法术工坊调配一发从未存在过的奇迹元素反应？」',
      ],
    },
    chapters: [
      {
        id: 'xiyin-ch1',
        chapterNumber: 1,
        title: '失控的异常数据',
        subtitle: '晶穹光影 · 秘密笔记',
        requiredBond: 0,
        sceneBackdrop: 'glade_night',
        rewardText: '解锁汐音「在意」线索 · 关系进展 +28',
        lines: [
          {
            speaker: 'narrator',
            text: '彩虹色光晕在少女身侧轻轻折射，浮空的魔导书啪地合上，却漏出一张画着你背影的速写便签。',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            text: '「哇啊不许看！那只是……嗯，空间坐标草图！顺便记录了一下你的施法手势、步幅频率、还有递给我星果时笑起来的弧度……」',
          },
          {
            speaker: 'heroine',
            mood: 'normal',
            heartbeat: true,
            text: '「奇怪呢，我明明能把每种药剂精确到毫克，却怎么都算不出——为什么你随手递来的一颗糖，就能让我的心率飙成这样？」',
            choices: [
              {
                label: '「别算公式了，因为我也对你的实验很心动。」',
                bondDelta: 32,
                replySpeaker: 'heroine',
                replyMood: 'blush',
                replyText: '「警告警告！样本反客为主！温度 37.8°C、气压 101kPa、圆周率 3.14159……呜，报数据也压不住脸红啦！」',
                bonusHeartBurst: true,
              },
              {
                label: '「需要我配合你做长期共鸣采样吗？」',
                bondDelta: 26,
                replySpeaker: 'heroine',
                replyMood: 'happy',
                replyText: '「哼哼，这可是你主动签字的哦，以后不许嫌我黏人！」',
              },
            ],
          },
        ],
      },
      {
        id: 'xiyin-ch2',
        chapterNumber: 2,
        title: '心跳共振实验',
        subtitle: '暖光营火 · 棱镜测心',
        requiredBond: 40,
        sceneBackdrop: 'campfire',
        rewardText: '解锁「晶澜灵泉」每日增益 · 关系进展 +32',
        lines: [
          {
            speaker: 'narrator',
            text: '汐音把一枚透明棱镜贴在你胸口，又贴在自己胸口。两道湖蓝色光波在营火旁交织，可她手中的棱镜却亮得刺眼。',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            heartbeat: true,
            text: '「糟糕……本想捉弄你测出你对我心跳加速的证据，结果我这边的晶体亮得像灯塔一样！一定是仪器受热漂移了！」',
            choices: [
              {
                label: '轻轻按住她举着棱镜的手：「不是漂移，我也一样跳得很快。」',
                bondDelta: 34,
                replySpeaker: 'heroine',
                replyMood: 'blush',
                replyText: '「……笨蛋，你这样一本正经地配合，我平时那些撩人的台词全都派不上用场了啦。」',
                unlockBuff: '晶澜灵泉（法力回复 +40%）',
                bonusHeartBurst: true,
              },
              {
                label: '「那今晚我们只做一项实验：一起看星。」',
                bondDelta: 28,
                replySpeaker: 'heroine',
                replyMood: 'happy',
                replyText: '「好呀，观测报告里我就写：实验大成功。」',
                unlockBuff: '晶澜灵泉（法力回复 +40%）',
              },
            ],
          },
        ],
      },
      {
        id: 'xiyin-ch3',
        chapterNumber: 3,
        title: '苦瓜味的新配方',
        subtitle: '绯樱温泉峡 · 精明吃醋',
        requiredBond: 85,
        sceneBackdrop: 'sakura_spring',
        rewardText: '解锁汐音深层羁绊 · 关系进展 +36',
        lines: [
          {
            speaker: 'narrator',
            text: '汐音微笑着递来一杯冒着诡异碧绿微光的茶饮，眼底却闪着狡黠又委屈的光。',
          },
          {
            speaker: 'heroine',
            mood: 'jealous',
            text: '「来，尝尝最新研制的“防分心萃取液”——纯天然苦瓜精华。谁让你今天陪我待在矿谷的时间，比陪别人少了整整 42 分钟呢？」',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            text: '「……其实我一点都不擅长谈恋爱。总怕自己哪天算错了，你就不觉得我有趣了。」',
            choices: [
              {
                label: '报出精准数据哄她：「从现在起未来 3 小时只陪你，独占率 100%。」',
                bondDelta: 40,
                jealousyDelta: -30,
                replySpeaker: 'heroine',
                replyMood: 'happy',
                replyText: '「噗——你怎么学会用我的方式哄我了！好吧，没收苦瓜茶，换这杯我藏了一整天的蜜桃星露给你喝~」',
                bonusHeartBurst: true,
              },
              {
                label: '「我喜欢的从来不是完美公式，就是偶尔会慌张的你。」',
                bondDelta: 34,
                jealousyDelta: -22,
                replySpeaker: 'heroine',
                replyMood: 'blush',
                replyText: '「……好犯规的话。那这本笔记里，以后都只写我们两个人的事。」',
                bonusHeartBurst: true,
              },
            ],
          },
        ],
      },
      {
        id: 'xiyin-ch4',
        chapterNumber: 4,
        title: '无期限观测结论',
        subtitle: '星潮极光夜 · 棱镜实验室',
        requiredBond: 135,
        sceneBackdrop: 'aurora_ridge',
        rewardText: '解锁「心意确认」与誓约资格 · 关系进展 +42',
        lines: [
          {
            speaker: 'narrator',
            text: '汐音翻开随身携带的秘密笔记最后一页。前几十页密密麻麻全是关于你的素描与日常记录，唯有最底下的结论栏刚刚落下墨迹。',
          },
          {
            speaker: 'heroine',
            mood: 'vow',
            heartbeat: true,
            text: '「你看吧，我终于鼓起勇气把结论写完了——『变量无法控制。建议：长期观测。观测对象：你。期限：无期限。』」',
          },
          {
            speaker: 'heroine',
            mood: 'blush',
            heartbeat: true,
            text: '「不是开玩笑，也不是实验。我喜欢你，想光明正大地偏爱你一辈子。你愿意签下这份无期限契约吗？」',
            choices: [
              {
                label: '在笔记本末尾签下名字：「期限：永远。我们去誓约坛！」',
                bondDelta: 45,
                replySpeaker: 'heroine',
                replyMood: 'vow',
                replyText: '「嘻嘻，落笔无悔哦！今晚的折射星海，全都是只属于我们的奇迹。」',
                bonusHeartBurst: true,
              },
            ],
          },
        ],
      },
      {
        id: 'xiyin-ch5',
        chapterNumber: 5,
        title: '晶心永恒 · 无期限誓约',
        subtitle: '自建星海誓约坛 · 终章仪式',
        requiredBond: 185,
        sceneBackdrop: 'vow_altar',
        rewardText: '触发全图灯海「星海誓约仪式」· 极光镶金边',
        lines: [
          {
            speaker: 'narrator',
            text: '彩虹折射光穿过你亲手竖起的水晶墙与灯塔，在誓约坛上空织出一整片流光穹顶。汐音眼眶亮晶晶的，笑着把双生晶坠挂上你的颈间。',
          },
          {
            speaker: 'heroine',
            mood: 'vow',
            heartbeat: true,
            text: '「秘密笔记最后一页终于填满了。变量无法控制，所以我放弃计算了——因为爱你本身，就是宇宙里最美的定理。」',
            choices: [
              {
                label: '与她交换星纹誓约，点亮漫天灯海！',
                bondDelta: 55,
                replySpeaker: 'heroine',
                replyMood: 'vow',
                replyText: '「观测对象绑定完成，期限：无期限。我爱你，我的奇迹先生~」',
                bonusHeartBurst: true,
              },
            ],
          },
        ],
      },
    ],
  },
];

export const HEROINE_MAP: Record<HeroineId, HeroineDefinition> = {
  liyue: HEROINES[0],
  feiyan: HEROINES[1],
  xiyin: HEROINES[2],
};

/**
 * Dynamic Campfire Night Talk generated from what the player ACTUALLY did today!
 */
export function buildDynamicCampfireChapter(
  heroineId: HeroineId,
  log: DailyExperienceLog,
  state: HeroineState,
  dayCount: number
): RomanceChapter {
  const def = HEROINE_MAP[heroineId];
  let memorySnippet = '今天你在秘境里奔波了这么久，坐到火光边歇一会儿吧。';
  if (log.defeatedBoss) {
    memorySnippet = '今天直面星蚀巨像的时候，你寸步不退的样子……还有暗处闪过的那道黑羽影子，我一直记在心里。';
  } else if (log.shieldedHeroine) {
    memorySnippet = '今天战斗时你挡在我前面那一下……我记住了。下次别只顾着护我，也要护好你自己。';
  } else if (log.frozeIceBridge) {
    memorySnippet =
      heroineId === 'xiyin'
        ? '今天你把溪水冻成发光冰桥那一下，冰层结晶结构漂亮得惊人——我偷偷在笔记里给你打了满分。'
        : '今天你用霜晶冻出冰桥带我滑过去的时候，风吹在脸上好舒服，我差点笑出声。';
  } else if (log.litPillars) {
    memorySnippet = '今天整排古代星灯柱同时亮起来的那一刻，真的像把夜空摘下来铺在我们面前。';
  } else if (log.builtStructures.includes(def.favoriteBuilding)) {
    memorySnippet = `今天你亲手为我建了「${def.favoriteSpotName}」……原来你真的有把我的喜好放在心上。`;
  } else if (log.heldHandsSeconds >= 8) {
    memorySnippet = '今天牵着手走过林间的时候，脚下亮起来的夜光花，比任何宝藏都让我开心。';
  }

  const codexScript = selectRomanceScript('campfire', {
    locationId: 'starlight-glade',
    activeHeroineId: heroineId,
    partyHeroineIds: [heroineId],
    relationship: { [heroineId]: toCodexStage(state.stage) },
    memories: state.memoriesUnlocked,
    flags: { 'pillars.lit': log.litPillars },
  });

  if (codexScript && codexScript.lines.length > 0) {
    memorySnippet = codexScript.lines.join(' ');
  }

  return {
    id: `campfire-day-${dayCount}-${heroineId}`,
    chapterNumber: 0,
    title: `第 ${dayCount} 夜 · 营火夜谈`,
    subtitle: `${def.name}的每日心语结算`,
    requiredBond: 0,
    sceneBackdrop: 'campfire',
    rewardText: '解锁次日专属祝福增益 · 羁绊深化',
    lines: [
      {
        speaker: 'narrator',
        text: '篝火噼啪跳动，远处萤火虫在深蓝紫夜色里缓缓飘浮。你们肩并肩坐下，一天的冒险在火光中安静沉淀。',
      },
      {
        speaker: 'heroine',
        mood: state.jealousy >= 30 ? 'jealous' : 'happy',
        text: memorySnippet.startsWith('“') || memorySnippet.startsWith('「') ? memorySnippet : `「${memorySnippet}」`,
      },
      {
        speaker: 'heroine',
        mood: 'blush',
        heartbeat: true,
        text:
          heroineId === 'liyue'
            ? '「明天也想听听你的计划……不过在此之前，我想问你，今天和我在一起开心吗？」'
            : heroineId === 'feiyan'
              ? '「咳，别误会，我只是例行复盘！……那、那明天你打算先陪谁冒险？」'
              : '「作为每日实验总结，我需要采集一条关键主观反馈——今晚靠这么近，你的心率正常吗？」',
        choices: [
          {
            label:
              heroineId === 'liyue'
                ? '「特别开心。那明天，璃月你想要做什么？」'
                : heroineId === 'feiyan'
                  ? '「当然先陪你！不用赢也很好，我就是喜欢你在身边。」'
                  : '「心率早就超标了，明天继续 100% 专属观测你。」',
            bondDelta: 22,
            jealousyDelta: -18,
            replySpeaker: 'heroine',
            replyMood: 'blush',
            replyText:
              heroineId === 'liyue'
                ? '「你又把选择权交给我了……那明天我想和你去放一盏星灯。晚安，我的灯火。」'
                : heroineId === 'feiyan'
                  ? '「……就知道拿话戳我软肋！好啦，明天的剑意祝福给你叠满，不许输哦！」'
                  : '「嗯哼，完美答卷！奖励你一份次日特调晶澜增幅，晚安啦~」',
            unlockBuff:
              heroineId === 'liyue'
                ? '星月祝福（生命上限 +30）'
                : heroineId === 'feiyan'
                  ? '炽翎剑意（伤害 +18%）'
                  : '晶澜灵泉（回蓝 +45%）',
            bonusHeartBurst: true,
          },
          {
            label: '「今天大家都很努力，明天一起把家园扩建得更亮吧。」',
            bondDelta: 12,
            replySpeaker: 'heroine',
            replyMood: 'normal',
            replyText: '「嗯，能一起把这片秘境点亮，就是最棒的事。早点休息吧。」',
            unlockBuff: '星辉暖意（全属性微幅提升）',
          },
        ],
      },
    ],
  };
}

/**
 * Full 3-Heroine Shuraba Festival Showdown (plus Yeliuli shadow commentary!)
 */
export function buildShurabaShowdownChapter(): RomanceChapter {
  return {
    id: 'shuraba-festival-1',
    chapterNumber: 99,
    title: '星灯修罗场 · 到底先牵谁的手？',
    subtitle: '全员同框名场面 · 哄法因人而异',
    requiredBond: 0,
    sceneBackdrop: 'sakura_spring',
    rewardText: '化解修罗场 · 全员羁绊大涨',
    isJealousyScene: true,
    lines: [
      {
        speaker: 'narrator',
        text: '樱花雾气与星灯光晕交织，三位少女不约而同出现在同一座花亭下——空气里瞬间弥漫起微妙的电流声。',
      },
      {
        speaker: 'liyue',
        speakerName: '璃月',
        mood: 'jealous',
        text: '「星辉保佑各位……尤其是今晚把承诺分给三个人的【某位星旅者】。请问，你现在最想听谁许愿呢？」',
      },
      {
        speaker: 'feiyan',
        speakerName: '绯炎',
        mood: 'jealous',
        text: '「少绕弯子了！我直接站他面前——他昨晚明明答应今天先陪我练剑、再烤星果的！」',
      },
      {
        speaker: 'xiyin',
        speakerName: '汐音',
        mood: 'jealous',
        text: '「呵呵，两位先别急，我刚配好的“真话苦瓜特调”刚好倒了三杯……不，是给某人准备了一整壶哦~」',
      },
      {
        speaker: 'yeliuli',
        speakerName: '夜琉璃（暗处黑羽低语）',
        mood: 'normal',
        text: '「呵……偷来的记忆里可没说过，这笨蛋居然这么招人喜欢。祝你好运咯。」',
        choices: [
          {
            label: '温柔看向璃月：「先问璃月想要什么，再陪绯炎练剑，最后把专属观测数据补给汐音！」',
            bondDelta: 26,
            jealousyDelta: -35,
            replySpeaker: 'heroine',
            replyMood: 'blush',
            replyText: '「……真拿你没办法。既然你把每个人的心事都记得这么清楚，今晚就勉强允许你陪大家一起放星灯吧！」',
            bonusHeartBurst: true,
          },
          {
            label: '直接把三位少女都拉进星光花亭：「今天一个都不落，星灯我们一起放！」',
            bondDelta: 20,
            jealousyDelta: -25,
            replySpeaker: 'heroine',
            replyMood: 'happy',
            replyText: '「真是贪心的星旅者啊……不过，有你在中间笑着圆场，好像也没法真的生你的气呢。」',
            bonusHeartBurst: true,
          },
        ],
      },
    ],
  };
}
