// 《万境纪元》的全部原创内容数据。这里不包含任何《文明 VI》的名称、文本、美术或音频。
// 风格约定：所有中文名称、风味引文、数值与界面文案均为本项目原创。

export const GAME_TITLE = '万境纪元';
export const GAME_SUBTITLE = 'MYRIAD EPOCH';
export const GAME_VERSION = '1.3.0';
export const MAX_TURNS = 140;
export const MAP_COLS = 40;
export const MAP_ROWS = 26;
export const TILE_SIZE = 46;
export const SAVE_KEY = 'wanjing_epoch_save_v1';
export const SETTINGS_KEY = 'wanjing_epoch_settings_v1';
export const BOOST_RATIO = 0.4;

export const YIELD_KEYS = ['food', 'production', 'gold', 'science', 'culture', 'faith'];
export const YIELD_META = {
  food: { name: '食物', glyph: '食', color: '#93d38a', soft: '#244b37' },
  production: { name: '生产力', glyph: '锤', color: '#e6aa71', soft: '#523723' },
  gold: { name: '金币', glyph: '金', color: '#f2ce6f', soft: '#4e3d1b' },
  science: { name: '科技', glyph: '研', color: '#7fc7ee', soft: '#203f55' },
  culture: { name: '文化', glyph: '文', color: '#c9a3ee', soft: '#3e2e56' },
  faith: { name: '信仰', glyph: '信', color: '#e4d3b6', soft: '#433729' },
};

export const zeroYields = () => ({ food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 });
export const addYields = (a, b, mult = 1) => {
  for (const k of YIELD_KEYS) if (b[k]) a[k] += b[k] * mult;
  return a;
};

export const TERRAIN = {
  grass: {
    name: '草原', glyph: '草', yields: { food: 2 }, colors: ['#90ad75', '#6e9160'], line: '#45654b',
    brush: '#d7e6a7', land: true, moveCost: 1, desc: '湿润而丰饶的草地，城市的粮仓。',
  },
  plains: {
    name: '平原', glyph: '原', yields: { food: 1, production: 1 }, colors: ['#c3aa73', '#a2895c'], line: '#776443',
    brush: '#ead5a3', land: true, moveCost: 1, desc: '开阔的干草地，食物与手工并重。',
  },
  desert: {
    name: '沙原', glyph: '沙', yields: {}, colors: ['#dcbc86', '#c39c6a'], line: '#917452',
    brush: '#f1d9ae', land: true, moveCost: 1, desc: '干旱少雨，但可能埋藏金矿与晶簇。',
  },
  tundra: {
    name: '苔原', glyph: '苔', yields: { food: 1 }, colors: ['#a0aa95', '#858f7f'], line: '#657166',
    brush: '#c7d1be', land: true, moveCost: 1, desc: '寒冷而坚忍的北境土地。',
  },
  snow: {
    name: '冰原', glyph: '冰', yields: {}, colors: ['#d3dcd8', '#b9c8c4'], line: '#889c9b',
    brush: '#f4f8f2', land: true, moveCost: 1, desc: '被积雪覆盖的荒原。',
  },
  coast: {
    name: '浅海', glyph: '浅', yields: { food: 1, gold: 1 }, colors: ['#428b93', '#2a6775'], line: '#25505e',
    brush: '#9ed2d1', water: true, moveCost: Infinity, desc: '近岸水域，市集区喜爱它的潮声。',
  },
  ocean: {
    name: '远海', glyph: '海', yields: { food: 1 }, colors: ['#1d4a5f', '#12364a'], line: '#0d2b3b',
    brush: '#4c8c9f', water: true, moveCost: Infinity, desc: '辽阔的深海，陆地单位无法通行。',
  },
  mountain: {
    name: '山脉', glyph: '山', yields: {}, colors: ['#82908e', '#5c6a6d'], line: '#3e4b50',
    brush: '#dbe5df', land: false, mountain: true, impassable: true, moveCost: Infinity,
    desc: '不可通行。学院区邻近山脉时会获得科技加成。',
  },
};

export const FEATURES = {
  forest: {
    name: '森林', glyph: '林', yields: { production: 1 }, moveCost: 2, colors: ['#2e5a45', '#4c7a58'],
    desc: '林木提供生产力；可建林场，亦可开垦为农田。',
  },
  rainforest: {
    name: '雨林', glyph: '雨', yields: { food: 1 }, moveCost: 2, colors: ['#287255', '#5b9a65'],
    desc: '丰沛的雨林提供食物，也是学院区喜爱的邻地。',
  },
  marsh: {
    name: '湿地', glyph: '泽', yields: { food: 1 }, moveCost: 2, colors: ['#4f8070', '#6d9a7e'],
    desc: '低洼的湿地，适合围垦成农田。',
  },
};

export const RESOURCES = {
  wheat: {
    name: '麦穗', glyph: '麦', color: '#dcb247', category: 'bonus', categoryName: '粮食加成', yields: { food: 1 }, improvement: 'farm', improvedBonus: { food: 1 },
    desc: '金黄的谷穗。修建农田后额外 +1 食物。',
  },
  stone: {
    name: '石料', glyph: '石', color: '#aeb6b2', category: 'mineral', categoryName: '矿产', yields: { production: 1 }, improvement: 'mine', improvedBonus: { production: 1 },
    desc: '坚硬的石料。修建矿场后额外 +1 生产力。',
  },
  gold_ore: {
    name: '金矿', glyph: '金', color: '#f0c145', category: 'mineral', categoryName: '矿产', yields: { gold: 2 }, improvement: 'mine', improvedBonus: { gold: 1 },
    desc: '闪着光的矿脉。修建矿场后额外 +1 金币。',
  },
  crystal: {
    name: '晶簇', glyph: '晶', color: '#7bd9dd', category: 'mineral', categoryName: '矿产', yields: { science: 1 }, improvement: 'mine', improvedBonus: { science: 1 },
    desc: '罕见的蓝色晶体。修建矿场后额外 +1 科技。',
  },
  spice: {
    name: '香料', glyph: '香', color: '#d9899e', category: 'luxury', categoryName: '奢侈品', yields: { gold: 1 }, improvement: 'grove', improvedBonus: { culture: 1 },
    desc: '芬芳的红色果穗。修建林场后额外 +1 文化。',
  },
  silk: {
    name: '丝绸', glyph: '丝', color: '#e6a7d0', category: 'luxury', categoryName: '奢侈品', yields: { gold: 2 }, improvement: 'grove', improvedBonus: { culture: 1 },
    desc: '轻软的丝线，是林间最远也最细的一条商路。修建林场后额外 +1 文化。',
  },
  jade: {
    name: '瑶玉', glyph: '玉', color: '#8edccf', category: 'luxury', categoryName: '奢侈品', yields: { culture: 1, gold: 1 }, improvement: 'mine', improvedBonus: { culture: 1 },
    desc: '温润的玉色，刻着山与水的旧约。修建矿场后额外 +1 文化。',
  },
};

export const IMPROVEMENTS = {
  farm: {
    name: '农田', glyph: '田', cost: 1, yields: { food: 1 }, techBonus: { farming: { food: 1 } },
    desc: '+1 食物。研究「农桑」后额外 +1 食物。会清除原有的森林或湿地。',
    valid: '平坦的陆地（无丘陵、无改良、无区域；对麦穗或空地）',
  },
  mine: {
    name: '矿场', glyph: '矿', cost: 1, yields: { production: 1 }, techBonus: { mining: { production: 1 } },
    desc: '+1 生产力。研究「采矿」后额外 +1 生产力。会清除原有森林。',
    valid: '丘陵，或石料、金矿、晶簇地块（无区域）',
  },
  grove: {
    name: '林场', glyph: '林', cost: 1, yields: { food: 1, production: 1 },
    desc: '+1 食物、+1 生产力。仅可建于森林或雨林，保留地貌。',
    valid: '森林或雨林地块（无区域）',
  },
};

export const DISTRICTS = {
  campus: {
    name: '学院区', glyph: '学', cost: 65, reqTech: 'writing', color: '#6ab9e4',
    baseYields: { science: 2 }, order: 2,
    desc: '基础 +2 科技。每相邻一座山脉或一片雨林，额外 +1 科技。',
    adjacency: '山脉 / 雨林 +1 科技',
  },
  market: {
    name: '市集区', glyph: '市', cost: 60, reqTech: 'currency', color: '#edc161',
    baseYields: { gold: 1 }, order: 3,
    desc: '基础 +1 金币。临河或靠海 +1 金币；沧澜岛盟的市集区靠海再 +1。',
    adjacency: '临河 +1 金币 / 靠海 +1 金币',
  },
  theater: {
    name: '艺文广场', glyph: '艺', cost: 70, reqCivic: 'songs', color: '#c59be8',
    baseYields: { culture: 1 }, order: 4,
    desc: '基础 +1 文化。每相邻一个区域，额外 +1 文化。',
    adjacency: '相邻区域 +1 文化',
  },
  industry: {
    name: '匠作区', glyph: '工', cost: 75, reqTech: 'engineering', color: '#e79b67',
    baseYields: { production: 1 }, order: 5,
    desc: '基础 +1 生产力。每相邻一处丘陵或矿场（每格只计一次），额外 +1 生产力。',
    adjacency: '丘陵 / 矿场 +1 生产力',
  },
  sanctum: {
    name: '圣所区', glyph: '圣', cost: 70, reqCivic: 'ritual', color: '#b7a0e9',
    baseYields: { faith: 2 }, order: 6,
    desc: '基础 +2 信仰。每相邻一座山脉或一片森林（含雨林），额外 +1 信仰。',
    adjacency: '山脉 / 森林 +1 信仰',
  },
};

export const BUILDINGS = {
  granary: {
    name: '粮仓', glyph: '仓', cost: 35, reqTech: 'farming', yields: { food: 2 }, order: 1,
    desc: '+2 食物。让城市更从容地迎接下一位市民。',
  },
  barracks: {
    name: '校场', glyph: '校', cost: 35, reqTech: 'bronze', yields: { production: 1 }, order: 2,
    maxHpBonus: 15, rangedBonus: 2,
    desc: '+1 生产力、+15 城市生命上限、+2 城防射击强度。',
  },
  council: {
    name: '议事厅', glyph: '议', cost: 45, reqCivic: 'codex', yields: { science: 1, culture: 1 }, order: 3,
    desc: '+1 科技、+1 文化。',
  },
  observatory: {
    name: '观星台', glyph: '观', cost: 60, reqTech: 'astronomy', yields: { science: 2, culture: 1 }, order: 4,
    desc: '+2 科技、+1 文化。',
  },
  library: {
    name: '图书馆', glyph: '书', cost: 45, reqTech: 'writing', reqDistrict: 'campus', yields: { science: 2 }, order: 5,
    desc: '+2 科技。需要本城已建成的学院区。',
  },
  shop: {
    name: '商铺', glyph: '铺', cost: 40, reqTech: 'currency', reqDistrict: 'market', yields: { gold: 2 }, order: 6,
    desc: '+2 金币。需要本城已建成的市集区。',
  },
  hall: {
    name: '礼乐堂', glyph: '乐', cost: 45, reqCivic: 'songs', reqDistrict: 'theater', yields: { culture: 2 }, order: 7,
    desc: '+2 文化。需要本城已建成的艺文广场。',
  },
  foundry: {
    name: '锻造坊', glyph: '锻', cost: 50, reqTech: 'engineering', reqDistrict: 'industry', yields: { production: 2 }, order: 8,
    desc: '+2 生产力。需要本城已建成的匠作区。',
  },
  stonemill: {
    name: '石工坊', glyph: '石', cost: 40, reqTech: 'masonry', yields: { production: 1 }, order: 9,
    desc: '+1 生产力。把城周边的石料变成墙基与路面。',
  },
  silo: {
    name: '粮囤', glyph: '囤', cost: 45, reqTech: 'calendar', yields: { food: 2 }, order: 10,
    desc: '+2 食物。历法让城邦知道什么时候该收、什么时候该藏。',
  },
  academy: {
    name: '学宫', glyph: '宫', cost: 55, reqTech: 'philosophy', yields: { science: 2, culture: 1 }, order: 11,
    desc: '+2 科技、+1 文化。',
  },
  workshop: {
    name: '巧作坊', glyph: '巧', cost: 45, reqTech: 'craftsmanship', yields: { production: 1, gold: 1 }, order: 12,
    desc: '+1 生产力、+1 金币。',
  },
  ironworks: {
    name: '铁作坊', glyph: '铁', cost: 60, reqTech: 'iron', yields: { production: 2 }, order: 13,
    desc: '+2 生产力。炉火让铁器成为城市的骨骼。',
  },
  infirmary: {
    name: '药圃', glyph: '药', cost: 55, reqTech: 'medicine', yields: { food: 2, science: 1 }, order: 14,
    desc: '+2 食物、+1 科技。',
  },
  aqueduct: {
    name: '引水渠', glyph: '渠', cost: 60, reqTech: 'architecture', yields: { food: 2, production: 1 }, order: 15,
    desc: '+2 食物、+1 生产力。',
  },
  printworks: {
    name: '印造坊', glyph: '印', cost: 65, reqTech: 'printing', yields: { science: 2, culture: 1 }, order: 16,
    desc: '+2 科技、+1 文化。',
  },
  clocktower: {
    name: '钟楼', glyph: '钟', cost: 70, reqTech: 'mechanics', yields: { production: 2, science: 1 }, order: 17,
    desc: '+2 生产力、+1 科技。',
  },
  blastfurnace: {
    name: '高炉', glyph: '炉', cost: 80, reqTech: 'metallurgy', yields: { production: 3 }, order: 18,
    desc: '+3 生产力。',
  },
  mill: {
    name: '机织工场', glyph: '机', cost: 85, reqTech: 'steam', yields: { production: 3, gold: 1 }, order: 19,
    desc: '+3 生产力、+1 金币。',
  },
  shrine: {
    name: '祭坛', glyph: '祭', cost: 35, reqCivic: 'ritual', reqDistrict: 'sanctum', yields: { faith: 2 }, order: 20,
    desc: '+2 信仰。需要本城已建成的圣所区。',
  },
  temple: {
    name: '圣殿', glyph: '殿', cost: 60, reqCivic: 'theology', reqDistrict: 'sanctum', yields: { faith: 3, culture: 1 }, order: 21,
    desc: '+3 信仰、+1 文化。需要圣所区。',
  },
  seminary: {
    name: '修道院', glyph: '修', cost: 65, reqCivic: 'reformation', reqDistrict: 'sanctum', yields: { faith: 3, science: 1 }, order: 22,
    desc: '+3 信仰、+1 科技。需要圣所区。',
  },
  scriptorium: {
    name: '藏书阁', glyph: '藏', cost: 45, reqCivic: 'archives', yields: { science: 1, culture: 1 }, order: 23,
    desc: '+1 科技、+1 文化。',
  },
};

export const WONDERS = {
  orrery: {
    name: '天穹仪', glyph: '穹', cost: 120, reqTech: 'astronomy', yields: { science: 3, culture: 1 }, color: '#7fc7ee', order: 1,
    desc: '全图唯一。所在城市 +3 科技、+1 文化。',
  },
  thousand_lanterns: {
    name: '千灯戏台', glyph: '灯', cost: 120, reqCivic: 'guilds', yields: { culture: 2 }, color: '#e6aa71', order: 2,
    extraPolicySlot: 1,
    desc: '全图唯一。所在城市 +2 文化；你的国策位永久 +1。',
  },
  copper_arcade: {
    name: '铜环拱廊', glyph: '环', cost: 115, reqTech: 'bronze', yields: { production: 1 }, color: '#db9a6b', order: 3,
    factionEffect: 'copperArcade',
    desc: '全图唯一。所在城市 +1 生产力；你的所有城市额外 +1 生产力、+15 生命上限。',
  },
  grand_forum: {
    name: '万邦议事坛', glyph: '坛', cost: 135, reqCivic: 'constitution', yields: { science: 2, culture: 2 }, color: '#b7a5e8', order: 4,
    factionEffect: 'grandForum',
    desc: '全图唯一。所在城市 +2 科技、+2 文化；你的所有城市额外 +1 科技、+1 文化。',
  },
  cloud_gallery: {
    name: '揽云阁', glyph: '阁', cost: 160, reqTech: 'architecture', yields: { culture: 2, science: 1 }, color: '#b8d0e8', order: 5,
    desc: '全图唯一。所在城市 +2 文化、+1 科技。',
  },
  mirror_harbor: {
    name: '镜海灯塔', glyph: '灯', cost: 170, reqTech: 'navigation', yields: { gold: 2, science: 2 }, color: '#8bd6ea', order: 6,
    desc: '全图唯一。所在城市 +2 金币、+2 科技。',
  },
  star_archive: {
    name: '星图典府', glyph: '典', cost: 220, reqTech: 'cosmology', yields: { science: 3, culture: 2 }, color: '#9ccdea', order: 7,
    desc: '全图唯一。所在城市 +3 科技、+2 文化。',
  },
  commons_hall: {
    name: '万民厅', glyph: '厅', cost: 180, reqCivic: 'public', yields: { culture: 2, faith: 2, gold: 1 }, color: '#e7bf8e', order: 8,
    extraPolicySlot: 1,
    desc: '全图唯一。所在城市 +2 文化、+2 信仰、+1 金币；你的国策位永久 +1。',
  },
  grand_sanctum: {
    name: '万灵圣所', glyph: '灵', cost: 150, reqCivic: 'reformation', yields: { faith: 4, culture: 2 }, color: '#cbb4f0', order: 9,
    desc: '全图唯一。所在城市 +4 信仰、+2 文化。',
  },
};

export const PROJECTS = {
  star_ark: {
    name: '星穹方舟', glyph: '舟', cost: 420, reqTech: 'star_nav', victory: 'science', color: '#7fc7ee', order: 1,
    desc: '完工时立即赢得「星穹胜利」。一座城市同一时间只能推进一项工程。',
  },
  resonance_festival: {
    name: '万邦庆典', glyph: '庆', cost: 400, reqCivic: 'resonance', victory: 'culture', color: '#c9a3ee', order: 2,
    desc: '完工时立即赢得「共鸣胜利」。一座城市同一时间只能推进一项工程。',
  },
};

export const UNITS = {
  settler: {
    name: '开拓者', glyph: '拓', role: 'civilian', unitClass: 'civilian', cost: 55, moves: 2, sight: 3,
    strength: 0, maxHp: 100, upkeep: 0, charges: 0,
    desc: '可在开阔的陆地上建立新城市。建国后，开拓者完成使命并离场。',
    ability: '建立城市：需距离任意城市至少 4 格，且不能处于他国领土。',
  },
  builder: {
    name: '工匠', glyph: '匠', role: 'civilian', unitClass: 'civilian', cost: 35, moves: 2, sight: 2,
    strength: 0, maxHp: 100, upkeep: 0, charges: 3,
    desc: '带着工具箱与三份劳务。可修建农田、矿场与林场。',
    ability: '改良地块会消耗 1 次劳务与剩余移动力；劳务用尽后离场。',
  },
  scout: {
    name: '斥候', glyph: '斥', role: 'recon', unitClass: 'military', cost: 25, moves: 3, sight: 3,
    strength: 10, maxHp: 100, upkeep: 0,
    desc: '行动敏捷的探路者，在丘陵与密林间如履平地。',
    ability: '「轻装穿行」：忽略丘陵、森林、雨林与湿地的额外移动消耗。',
  },
  warrior: {
    name: '卫士', glyph: '卫', role: 'combat', unitClass: 'military', cost: 35, moves: 2, sight: 2,
    strength: 20, maxHp: 100, upkeep: 1,
    desc: '手持石斧与木盾的基础步兵，可靠而均衡。',
    ability: '近战单位：只能攻击相邻目标。',
  },
  archer: {
    name: '弓手', glyph: '弓', role: 'combat', unitClass: 'military', cost: 45, moves: 2, sight: 2, reqTech: 'archery',
    strength: 15, rangedStrength: 25, range: 2, maxHp: 100, upkeep: 1,
    desc: '从两格之外压制敌军；被贴身攻击时较为脆弱。',
    ability: '远程单位：射程 2。无法在远处占领城市。',
  },
  spearman: {
    name: '持盾卫队', glyph: '盾', role: 'combat', unitClass: 'military', cost: 55, moves: 2, sight: 2, reqTech: 'bronze',
    strength: 25, maxHp: 100, upkeep: 1,
    desc: '披着青铜鳞片与长盾的坚实步兵。',
    ability: '近战单位。',
  },
  cavalry: {
    name: '驰骑', glyph: '骑', role: 'combat', unitClass: 'military', cost: 70, moves: 4, sight: 3, reqTech: 'riding',
    strength: 30, maxHp: 100, upkeep: 2,
    desc: '把风套进缰绳的轻骑。超长移动力让它能迅速支援或突袭。',
    ability: '移动力 4。近战单位。',
  },
  heavy: {
    name: '重甲卫士', glyph: '甲', role: 'combat', unitClass: 'military', cost: 80, moves: 2, sight: 2, reqTech: 'engineering',
    strength: 35, maxHp: 100, upkeep: 2,
    desc: '身着层叠甲片的攻城主力。',
    ability: '近战单位。',
  },
  swordsman: {
    name: '铁刃卫队', glyph: '刃', role: 'combat', unitClass: 'military', cost: 65, moves: 2, sight: 2, reqTech: 'iron',
    strength: 32, maxHp: 100, upkeep: 1,
    desc: '冶铁炉火淬出的长剑与圆盾，是军阵可靠的中坚。',
    ability: '近战单位。',
  },
  musketeer: {
    name: '火铳手', glyph: '铳', role: 'combat', unitClass: 'military', cost: 90, moves: 1, sight: 2, reqTech: 'metallurgy',
    strength: 22, rangedStrength: 42, range: 2, maxHp: 100, upkeep: 2,
    desc: '把炉火与硝烟装进一根铁管，让远方也听见时代。',
    ability: '远程单位：射程 2。无法在远处占领城市。',
  },
  catapult: {
    name: '投石机', glyph: '砲', role: 'combat', unitClass: 'military', cost: 80, moves: 1, sight: 2, reqTech: 'mathematics',
    strength: 20, rangedStrength: 35, range: 2, maxHp: 100, upkeep: 2, siege: true, vsCity: 10,
    desc: '笨重却令城墙颤抖的攻城器械。',
    ability: '射程 2；攻击城市时攻击力 +10。移动力 1。',
  },
};

export const TECHS = {
  farming: {
    name: '农桑', glyph: '桑', tier: 1, cost: 30, prereqs: [], color: '#9bcc78',
    quote: '先让土地记住人的名字。',
    desc: '让第一粒种子成为城市的基石。',
    passive: ['农田额外 +1 食物'],
    boost: { text: '修建 2 块农田', cond: { kind: 'improvements', id: 'farm', count: 2 } },
  },
  mining: {
    name: '采矿', glyph: '矿', tier: 1, cost: 30, prereqs: [], color: '#d4b181',
    quote: '向地脉深处，问一声好。',
    desc: '学会辨认岩层中的脉络。',
    passive: ['矿场额外 +1 生产力'],
    boost: { text: '修建 2 处矿场', cond: { kind: 'improvements', id: 'mine', count: 2 } },
  },
  writing: {
    name: '文字', glyph: '文', tier: 1, cost: 38, prereqs: [], color: '#8db9e8',
    quote: '把风中的话，刻进不会朽坏的泥板。',
    desc: '知识第一次离开了某个人的记忆。',
    boost: { text: '建成 2 座建筑', cond: { kind: 'buildings', count: 2 } },
  },
  archery: {
    name: '弓术', glyph: '弓', tier: 1, cost: 40, prereqs: [], color: '#d4a882',
    quote: '弓弦之后，才有从容的边界。',
    desc: '让猎人能够站得更远。',
    boost: { text: '拥有 3 个军事单位', cond: { kind: 'militaryUnits', count: 3 } },
  },
  currency: {
    name: '铸币', glyph: '币', tier: 2, cost: 70, prereqs: ['mining'], color: '#ecc86d',
    quote: '当陌生人愿意交换，城市便有了第二道城墙。',
    desc: '标准化的钱币，让交易不再依赖彼此的猜测。',
    boost: { text: '国库拥有 60 金币', cond: { kind: 'gold', count: 60 } },
  },
  bronze: {
    name: '青铜冶炼', glyph: '铜', tier: 2, cost: 70, prereqs: ['mining'], color: '#d69d6c',
    quote: '火与锡相遇，勇气有了形状。',
    desc: '更坚硬的合金，带来更可靠的盾与犁。',
    passive: ['解锁持盾卫队与校场'],
    boost: { text: '击败 2 个单位', cond: { kind: 'kills', count: 2 } },
  },
  astronomy: {
    name: '星象学', glyph: '星', tier: 2, cost: 85, prereqs: ['writing'], color: '#7fc7ee',
    quote: '抬头的人，开始为整片天空命名。',
    desc: '从潮汐与候鸟的规律中，读出天穹的节拍。',
    passive: ['解锁观星台与天穹仪'],
    boost: { text: '建成 1 座学院区', cond: { kind: 'districts', id: 'campus', count: 1 } },
  },
  riding: {
    name: '骑术', glyph: '骑', tier: 2, cost: 90, prereqs: ['archery'], color: '#dba583',
    quote: '风被套上缰绳，远方缩短为一次呼吸。',
    desc: '与草原上的生灵结伴而行。',
    passive: ['解锁驰骑'],
    boost: { text: '探索 55 个地块', cond: { kind: 'explored', count: 55 } },
  },
  mathematics: {
    name: '数理', glyph: '数', tier: 3, cost: 135, prereqs: ['astronomy', 'currency'], color: '#83b7df',
    quote: '数清星辰的轨道，也就量出了明天。',
    desc: '从星图到杠杆，世界可以被计算和理解。',
    passive: ['解锁投石机'],
    boost: { text: '拥有 2 座学院区', cond: { kind: 'districts', id: 'campus', count: 2 } },
  },
  engineering: {
    name: '工造', glyph: '造', tier: 3, cost: 140, prereqs: ['bronze', 'currency'], color: '#e0a170',
    quote: '让石头学会承重，让梦想有了脚手架。',
    desc: '拱券、齿轮与大型工坊，改变城市的重量。',
    passive: ['解锁匠作区与重甲卫士'],
    boost: { text: '建成 4 座区域', cond: { kind: 'districts', count: 4 } },
  },
  masonry: {
    name: '砌筑', glyph: '砌', tier: 1, cost: 45, prereqs: [], color: '#c7b08c',
    quote: '把散落的石头排成一行，就有了可以依靠的墙。',
    desc: '石料、灰泥与拱券，让聚落第一次有了可以守住的形状。',
    passive: ['解锁石工坊'],
    boost: { text: '修建 2 处矿场', cond: { kind: 'improvements', id: 'mine', count: 2 } },
  },
  calendar: {
    name: '历法', glyph: '历', tier: 2, cost: 78, prereqs: ['farming', 'writing'], color: '#d8c685',
    quote: '当人们数清了日影的长度，春天便不再只是偶然。',
    desc: '把星移斗转写进历书，让播种与收获都有可以等待的日期。',
    passive: ['解锁粮囤'],
    boost: { text: '建成 3 座建筑', cond: { kind: 'buildings', count: 3 } },
  },
  philosophy: {
    name: '哲思', glyph: '思', tier: 2, cost: 84, prereqs: ['writing'], color: '#a9c4e8',
    quote: '当一个人开始问「为什么」，他就不再只是看见世界。',
    desc: '把对自然的惊奇整理成学问，再把学问传给学生。',
    passive: ['解锁学宫'],
    boost: { text: '拥有 2 座学院区', cond: { kind: 'districts', id: 'campus', count: 2 } },
  },
  craftsmanship: {
    name: '巧艺', glyph: '巧', tier: 2, cost: 78, prereqs: ['masonry', 'mining'], color: '#d6af84',
    quote: '同一种锤声，可以敲出千种器具。',
    desc: '把师徒之间的手感写成可重复的工序。',
    passive: ['解锁巧作坊'],
    boost: { text: '修建 3 处矿场', cond: { kind: 'improvements', id: 'mine', count: 3 } },
  },
  iron: {
    name: '冶铁', glyph: '铁', tier: 3, cost: 150, prereqs: ['bronze', 'masonry'], color: '#c4a7a0',
    quote: '炉温再高一寸，山岩就愿意向人低头。',
    desc: '更高温的炉膛、更坚韧的炉料，铁器开始改变田垄与军阵。',
    passive: ['解锁铁作坊与铁刃卫队'],
    boost: { text: '拥有 5 个军事单位', cond: { kind: 'militaryUnits', count: 5 } },
  },
  medicine: {
    name: '本草', glyph: '药', tier: 3, cost: 145, prereqs: ['writing', 'calendar'], color: '#9bc8a0',
    quote: '草木不认识文字，但它们记得每一种病痛。',
    desc: '把草药、井水与病案放在同一册书里，城市的呼吸因此更长久。',
    passive: ['解锁药圃'],
    boost: { text: '建成 4 座建筑', cond: { kind: 'buildings', count: 4 } },
  },
  architecture: {
    name: '营造', glyph: '筑', tier: 4, cost: 180, prereqs: ['engineering', 'masonry'], color: '#d8be96',
    quote: '木梁会记住一座楼的重量，石头也会记住风。',
    desc: '把拱券、柱列与地基写成一门可以传授的营造法式。',
    passive: ['解锁揽云阁与引水渠'],
    boost: { text: '建成 4 座区域', cond: { kind: 'districts', count: 4 } },
  },
  printing: {
    name: '印造', glyph: '印', tier: 4, cost: 250, prereqs: ['philosophy', 'mathematics'], color: '#b7cfe4',
    quote: '当第一版拓印晾干，纸上的话就长出了翅膀。',
    desc: '把雕刻的字版压上墨与纸，让一本书拥有成千上万次呼吸。',
    passive: ['解锁印造坊'],
    boost: { text: '建成 6 座建筑', cond: { kind: 'buildings', count: 6 } },
  },
  mechanics: {
    name: '机械', glyph: '械', tier: 4, cost: 250, prereqs: ['mathematics', 'engineering'], color: '#d6b083',
    quote: '把力交给齿轮，人的双手便可以去想更大的事。',
    desc: '游丝、杠杆与齿轮咬合，时间与劳作第一次被精确地分配。',
    passive: ['解锁钟楼'],
    boost: { text: '建成 6 座区域', cond: { kind: 'districts', count: 6 } },
  },
  navigation: {
    name: '远航', glyph: '帆', tier: 4, cost: 235, prereqs: ['astronomy', 'calendar', 'currency'], color: '#81c7df',
    quote: '海图的一角留白，是为了让后来的人有地方写名字。',
    desc: '以星度与潮汐校准航线，让灯塔替归舟记住方向。',
    passive: ['解锁镜海灯塔'],
    boost: { text: '探索 120 个地块', cond: { kind: 'explored', count: 120 } },
  },
  metallurgy: {
    name: '冶金', glyph: '炼', tier: 4, cost: 260, prereqs: ['iron', 'engineering'], color: '#d09a8c',
    quote: '火能把石头里的骨头喂得更硬。',
    desc: '鼓风、焦炭与高温，让铁水可以浇铸成更精密的心跳。',
    passive: ['解锁高炉与火铳手'],
    boost: { text: '击败 5 个单位', cond: { kind: 'kills', count: 5 } },
  },
  cosmology: {
    name: '天演', glyph: '演', tier: 5, cost: 380, prereqs: ['astronomy', 'philosophy', 'printing'], color: '#97cbe8',
    quote: '星星也会生老病死吗？问出这个问题的人，已经离开了故乡。',
    desc: '把观测、推演与书籍里的知识合在一起，开始计算天穹自己的年轮。',
    passive: ['解锁星图典府'],
    boost: { text: '建成 2 座奇观', cond: { kind: 'wonders', count: 2 } },
  },
  steam: {
    name: '汽机', glyph: '汽', tier: 5, cost: 390, prereqs: ['mechanics', 'metallurgy'], color: '#d8b088',
    quote: '当壶盖被蒸汽顶起，整个世界都听见了一声轻响。',
    desc: '把火的热量关进铁铸的气缸，让它替人推动轮轴与织机。',
    passive: ['解锁机织工场'],
    boost: { text: '建成 8 座建筑', cond: { kind: 'buildings', count: 8 } },
  },
  star_nav: {
    name: '星穹航行', glyph: '航', tier: 6, cost: 460, prereqs: ['cosmology', 'steam', 'navigation'], color: '#8bd6ea',
    quote: '我们不再等待星火降临——我们去点燃它。',
    desc: '把全部学问铸成一艘方舟。星穹，不再是远方。',
    passive: ['解锁「星穹方舟」工程'],
    boost: { text: '建成「天穹仪」', cond: { kind: 'wonders', id: 'orrery', count: 1 } },
  },
};

export const CIVICS = {
  tribal: {
    name: '部族议事', glyph: '议', tier: 1, cost: 25, prereqs: [], color: '#d8b778', extraPolicySlot: 1,
    quote: '先把火塘围圆，再谈天下。',
    desc: '当不同的声音能被听见，部族便有了共同的意志。',
    passive: ['国策位 +1', '解锁国策「征召」'],
    boost: { text: '探索 18 个地块', cond: { kind: 'explored', count: 18 } },
  },
  codex: {
    name: '天命法典', glyph: '典', tier: 2, cost: 50, prereqs: ['tribal'], color: '#c9a985',
    quote: '把约定刻在所有人都看得见的地方。',
    desc: '从口耳相传的惯例，到人皆可读的成文约定。',
    passive: ['解锁议事厅', '解锁国策「劝学」'],
    boost: { text: '一座城市人口达到 4', cond: { kind: 'maxPop', count: 4 } },
  },
  songs: {
    name: '诗与歌', glyph: '歌', tier: 2, cost: 50, prereqs: ['tribal'], color: '#c39be8',
    quote: '一个部族唱什么，就会成为什么。',
    desc: '故事、歌谣与礼仪，让陌生人也能共享同一种骄傲。',
    passive: ['解锁艺文广场', '解锁国策「礼乐」'],
    boost: { text: '建成 2 座区域', cond: { kind: 'districts', count: 2 } },
  },
  guilds: {
    name: '行会', glyph: '行', tier: 3, cost: 80, prereqs: ['codex'], color: '#e3ad74',
    quote: '手艺需要传人，城市需要彼此。',
    desc: '工匠、商人与艺师结成行会，城市的脉搏更加强劲。',
    passive: ['解锁奇观「千灯戏台」', '解锁国策「通商」'],
    boost: { text: '国库拥有 120 金币', cond: { kind: 'gold', count: 120 } },
  },
  envoys: {
    name: '外交使团', glyph: '使', tier: 3, cost: 95, prereqs: ['codex', 'songs'], color: '#8cc7d3',
    quote: '带一坛酒去，比带一把剑去走得更远。',
    desc: '让书信、礼物与惯例，成为城邦之间的桥梁。',
    passive: ['解锁国策「经世」'],
    boost: { text: '与 2 个文明建立联系', cond: { kind: 'contacts', count: 2 } },
  },
  constitution: {
    name: '立宪学', glyph: '宪', tier: 4, cost: 140, prereqs: ['envoys', 'guilds'], color: '#d8c38a', extraPolicySlot: 1,
    quote: '让权力记得自己从何而来。',
    desc: '当城市的联盟拥有共同的根本约定，万邦便不再只是地图上的名字。',
    passive: ['国策位 +1', '解锁奇观「万邦议事坛」', '解锁国策「匠作」'],
    boost: { text: '拥有 4 座城市', cond: { kind: 'cities', count: 4 } },
  },
  ritual: {
    name: '礼祀', glyph: '祀', tier: 1, cost: 32, prereqs: [], color: '#d9c1a0',
    quote: '当第一缕烟升起，活着的人便在一起了。',
    desc: '把对天地的敬畏写进共同的生活，圣所与祭坛由此而来。',
    passive: ['解锁圣所区', '解锁国策「敬天」'],
    boost: { text: '修建 2 块农田', cond: { kind: 'improvements', id: 'farm', count: 2 } },
  },
  archives: {
    name: '典籍', glyph: '籍', tier: 2, cost: 60, prereqs: ['tribal'], color: '#c9b28f',
    quote: '把说过的话收进架子，它们就不会随风散尽了。',
    desc: '把口耳相传的旧事抄成卷册，城市第一次有了自己的记忆。',
    passive: ['解锁藏书阁', '解锁国策「编修」'],
    boost: { text: '建成 3 座建筑', cond: { kind: 'buildings', count: 3 } },
  },
  theology: {
    name: '神学', glyph: '神', tier: 3, cost: 105, prereqs: ['ritual', 'codex'], color: '#cbb7e2',
    quote: '人们开始用同一个故事，解释彼此为什么应该相爱。',
    desc: '让信仰从祭坛走进学舍，用辩论、经卷与礼仪回答人的问题。',
    passive: ['解锁圣殿', '解锁国策「礼拜」'],
    boost: { text: '建成 1 座圣所区', cond: { kind: 'districts', id: 'sanctum', count: 1 } },
  },
  charter: {
    name: '市约', glyph: '契', tier: 4, cost: 160, prereqs: ['guilds', 'envoys'], color: '#e4bf8c', extraPolicySlot: 1,
    quote: '把彼此的承诺写进契纸，远方的人便敢一起做生意。',
    desc: '用契约规定税赋、通行与信用，城市与城市之间长出了新的道路。',
    passive: ['国策位 +1', '解锁国策「商帮」'],
    boost: { text: '国库拥有 200 金币', cond: { kind: 'gold', count: 200 } },
  },
  reformation: {
    name: '新礼', glyph: '改', tier: 4, cost: 170, prereqs: ['theology'], color: '#d8b2d9',
    quote: '每一次重新点燃的烛光，都在追问旧日的影子。',
    desc: '把祭仪交还给每一个愿意参与的人，修道院与圣所重新生长。',
    passive: ['解锁修道院与万灵圣所'],
    boost: { text: '建成 2 座奇观', cond: { kind: 'wonders', count: 2 } },
  },
  public: {
    name: '公议', glyph: '公', tier: 5, cost: 260, prereqs: ['constitution', 'charter'], color: '#e4caa0', extraPolicySlot: 1,
    quote: '当所有人都能开口，广场便成了比宫殿更坚固的地方。',
    desc: '让不同的声音在同一个厅堂里被记录、被辩驳，也被记住。',
    passive: ['国策位 +1', '解锁奇观「万民厅」'],
    boost: { text: '拥有 5 座城市', cond: { kind: 'cities', count: 5 } },
  },
  resonance: {
    name: '文明共鸣', glyph: '鸣', tier: 6, cost: 480, prereqs: ['public', 'reformation', 'songs'], color: '#d6adf0',
    quote: '万邦的故事交汇之处，便是新的星图。',
    desc: '每一种生活的歌都能被听见时，文明便拥有了共同的节日。',
    passive: ['解锁工程「万邦庆典」'],
    boost: { text: '建成 2 座奇观', cond: { kind: 'wonders', count: 2 } },
  },
};

export const POLICIES = {
  expansion: {
    name: '拓殖', glyph: '拓', reqCivic: null, color: '#a6c985',
    desc: '开拓者与工匠的生产效率 +30%。',
  },
  conscription: {
    name: '征召', glyph: '征', reqCivic: 'tribal', color: '#e09c73',
    desc: '所有战斗单位的生产效率 +25%。',
  },
  scholarship: {
    name: '劝学', glyph: '劝', reqCivic: 'codex', color: '#86bfe4',
    desc: '科技产出 +15%。',
  },
  patronage: {
    name: '礼乐', glyph: '礼', reqCivic: 'songs', color: '#c8a2e9',
    desc: '文化产出 +15%。',
  },
  commerce: {
    name: '通商', glyph: '通', reqCivic: 'guilds', color: '#eec86f',
    desc: '金币产出 +20%。',
  },
  statecraft: {
    name: '经世', glyph: '经', reqCivic: 'envoys', color: '#8fcfc1',
    desc: '每座城市 +1 科技、+1 文化。',
  },
  industry: {
    name: '匠作', glyph: '匠', reqCivic: 'constitution', color: '#e3a16f',
    desc: '区域与建筑的生产效率 +15%。',
  },
  piety: {
    name: '敬天', glyph: '敬', reqCivic: 'ritual', color: '#e4d3b6',
    desc: '信仰产出 +20%。',
  },
  chronicle: {
    name: '编修', glyph: '修', reqCivic: 'archives', color: '#b7cfe4',
    desc: '科技产出 +10%，文化产出 +5%。',
  },
  liturgy: {
    name: '礼拜', glyph: '拜', reqCivic: 'theology', color: '#d8b2d9',
    desc: '信奉你的宗教的城市额外 +1 文化。',
  },
  merchants: {
    name: '商帮', glyph: '帮', reqCivic: 'charter', color: '#e4bf8c',
    desc: '金币产出 +15%。',
  },
};

export const FAITH_FOUND_COST = 30;
export const FAITH_SPREAD_COST = 20;
export const RELIGIONS = {
  starfire: {
    id: 'starfire', name: '星火道', glyph: '星', color: '#f1cd79', bonusYield: 'science',
    quote: '每一粒星火，都是尚未写下的答案。',
    desc: '信奉它的城市 +1 科技、+1 信仰。',
  },
  grove: {
    id: 'grove', name: '林歌道', glyph: '林', color: '#8bcf9e', bonusYield: 'food',
    quote: '树木记得每一阵经过的风。',
    desc: '信奉它的城市 +1 食物、+1 信仰。',
  },
  tide: {
    id: 'tide', name: '潮息道', glyph: '潮', color: '#76c6df', bonusYield: 'gold',
    quote: '潮水退去时，把答案留在沙滩上。',
    desc: '信奉它的城市 +1 金币、+1 信仰。',
  },
  forge: {
    id: 'forge', name: '炉火道', glyph: '炉', color: '#e3a170', bonusYield: 'production',
    quote: '火不只是烧尽，它也让形状诞生。',
    desc: '信奉它的城市 +1 生产力、+1 信仰。',
  },
  verse: {
    id: 'verse', name: '诗心道', glyph: '诗', color: '#cba7e8', bonusYield: 'culture',
    quote: '一首歌走不完的路，交给下一个声音。',
    desc: '信奉它的城市 +1 文化、+1 信仰。',
  },
  still: {
    id: 'still', name: '静山道', glyph: '山', color: '#b9c8c4', bonusYield: 'faith',
    quote: '山不说话，它在等所有声音停下来。',
    desc: '信奉它的城市 +2 信仰。',
  },
};

export const FOCUS_OPTIONS = [
  { id: 'balanced', name: '均衡', glyph: '衡', desc: '综合评估各类产出，稳妥发展。' },
  { id: 'food', name: '食物', glyph: '食', desc: '优先选择食物最多的地块。' },
  { id: 'production', name: '生产', glyph: '锤', desc: '优先选择生产力最多的地块。' },
  { id: 'science', name: '科技', glyph: '研', desc: '优先选择科技最多的地块。' },
  { id: 'culture', name: '文化', glyph: '文', desc: '优先选择文化最多的地块。' },
  { id: 'gold', name: '金币', glyph: '金', desc: '优先选择金币最多的地块。' },
];

export const FACTION_LIST = ['yaochuan', 'qiwu', 'canglan', 'shahai', 'yunxiu', 'feiqi', 'qinghe', 'jingchao'];
export const FACTION_BY_ID = {};

export const FACTIONS = {
  yaochuan: {
    id: 'yaochuan', name: '曜川联邦', short: '曜川', glyph: '曜', motto: '以星火为约',
    color: '#e6b35e', deep: '#7f5720', light: '#ffe4ab', ink: '#2b1d08',
    epithet: '星图学者', plan: 'science',
    traitName: '星穹之约',
    traitDesc: '科技产出 +10%；建造「星穹方舟」所需的生产力 -15%。',
    bias: '喜爱山脉环抱的高地，便于仰望星空。',
    cityNames: ['曜川', '晨星港', '金穗城', '曦台', '澄野', '风铃渡', '白曜关', '云渠', '琥珀原', '观星台', '曙光城', '银梭湾'],
  },
  qiwu: {
    id: 'qiwu', name: '栖梧林庭', short: '栖梧', glyph: '栖', motto: '与万木同息',
    color: '#6fc69e', deep: '#255f4b', light: '#c8f1de', ink: '#0e2b22',
    epithet: '林海歌者', plan: 'culture',
    traitName: '林海之民',
    traitDesc: '森林与雨林地块额外 +1 生产力。',
    bias: '喜爱森林与雨林环绕的丰饶之地。',
    cityNames: ['栖梧', '青岚', '听涛寨', '苔桥', '鹿鸣谷', '翠微', '古木城', '浮岚渡', '蝉歌原', '月影林', '石苔堡', '归鸟洲'],
  },
  canglan: {
    id: 'canglan', name: '沧澜岛盟', short: '沧澜', glyph: '澜', motto: '潮起时启航',
    color: '#69b2e5', deep: '#234f78', light: '#cfe9ff', ink: '#0b2033',
    epithet: '潮汐行商', plan: 'science',
    traitName: '潮汐商路',
    traitDesc: '金币产出 +12%；沿海或临河城市 +1 食物；市集区每邻接一片水域额外 +1 金币。',
    bias: '喜爱近岸的港湾与河口。',
    cityNames: ['沧澜', '潮生港', '珠屿', '听潮台', '碧波城', '蓝鲸湾', '盐风港', '星沙洲', '海雾津', '珊瑚城', '白帆港', '归潮浦'],
  },
  shahai: {
    id: 'shahai', name: '砂海侯国', short: '砂海', glyph: '砂', motto: '于无水处掘金',
    color: '#e08a6c', deep: '#7a3e2d', light: '#ffd6c7', ink: '#32160d',
    epithet: '赤岩匠侯', plan: 'domination',
    traitName: '沙海匠魂',
    traitDesc: '每座城市 +1 生产力；建造区域时生产效率 +15%。',
    bias: '喜爱丘陵与沙原交错的险要地势。',
    cityNames: ['砂海', '赤岩关', '商旅驿', '驼铃镇', '金丘', '烈风台', '绿洲城', '玄石堡', '沙舟渡', '霞岭', '赤金城', '风蚀台'],
  },
  yunxiu: {
    id: 'yunxiu', name: '云岫学宫', short: '云岫', glyph: '岫', motto: '向天发问，向山借书',
    color: '#b594e8', deep: '#5b438f', light: '#e9dcff', ink: '#201736',
    epithet: '观星学者', plan: 'science',
    traitName: '问天之学',
    traitDesc: '科技产出 +8%；学院区每相邻一座山脉额外 +1 科技。',
    bias: '喜爱被群山托起的高地，便于观测星象。',
    cityNames: ['云岫', '听星台', '书崖', '落霞城', '墨池', '望舒港', '青简', '风谷', '观澜台', '玉衡城', '银河渡', '白石院'],
  },
  feiqi: {
    id: 'feiqi', name: '绯旗盟', short: '绯旗', glyph: '绯', motto: '以赤旗为誓',
    color: '#da6f90', deep: '#7e324c', light: '#ffd6e2', ink: '#2f0f1b',
    epithet: '赤旗军侯', plan: 'domination',
    traitName: '赤旗军魂',
    traitDesc: '所有战斗单位的攻击与防御 +2。',
    bias: '喜爱丘陵起伏、便于设防的土地。',
    cityNames: ['绯旗', '赤堡', '烈风关', '铁砧城', '赤纹港', '霜刃堡', '铜鼓原', '长矛渡', '烟霞城', '重盾垒', '丹崖', '旗望台'],
  },
  qinghe: {
    id: 'qinghe', name: '青禾乡约', short: '青禾', glyph: '禾', motto: '耕读传家，岁岁有歌',
    color: '#b8c95f', deep: '#616f28', light: '#eef4bf', ink: '#22270c',
    epithet: '田园诗人', plan: 'culture',
    traitName: '耕读传家',
    traitDesc: '农田额外 +1 食物；每座城市 +1 食物；文化产出 +6%。',
    bias: '喜爱河流滋润的平原与草地。',
    cityNames: ['青禾', '稻香里', '柳溪', '书田城', '杏花渡', '桑梓邑', '听雨庄', '丰年原', '耕月', '竹溪', '翠穗城', '云水乡'],
  },
  jingchao: {
    id: 'jingchao', name: '镜潮商盟', short: '镜潮', glyph: '汇', motto: '百川通汇，四海同市',
    color: '#3fc3b5', deep: '#1d665f', light: '#c7f5ef', ink: '#082b28',
    epithet: '潮声掌柜', plan: 'science',
    traitName: '通汇之道',
    traitDesc: '金币产出 +10%；用金币购买单位与建筑时价格 −15%。',
    bias: '喜爱海岸与河口，便于经营买卖。',
    cityNames: ['镜潮', '通汇港', '银帆城', '潮市', '盐仓', '明珠滩', '双桅港', '碧波市', '海贝城', '望港', '归舟渡', '潮生坊'],
  },
};

for (const id of FACTION_LIST) FACTION_BY_ID[id] = FACTIONS[id];

export const DIFFICULTIES = {
  easy: {
    id: 'easy', name: '悠游', glyph: '游',
    desc: '对手发展较慢，适合熟悉规则与慢慢看风景。',
    aiYield: 0.8, aiStartGold: 0, aiExtraWarrior: false,
  },
  normal: {
    id: 'normal', name: '均衡', glyph: '衡',
    desc: '标准节奏。对手会正常扩张、建设，并争夺胜利。',
    aiYield: 1.0, aiStartGold: 0, aiExtraWarrior: false,
  },
  hard: {
    id: 'hard', name: '砺锋', glyph: '锋',
    desc: '对手产出 +25%，开局额外拥有 1 名卫士与 30 金币。',
    aiYield: 1.25, aiStartGold: 30, aiExtraWarrior: true,
  },
};

export const ERA_NAMES = [
  { at: 0, name: '初火时代' },
  { at: 20, name: '拓野时代' },
  { at: 45, name: '百工时代' },
  { at: 75, name: '星图时代' },
  { at: 110, name: '远航时代' },
];

export const VICTORY_ROUTES = {
  science: { name: '星穹胜利', glyph: '穹', desc: '研究「星穹航行」，并在任意城市建成工程「星穹方舟」。', color: '#7fc7ee' },
  culture: { name: '共鸣胜利', glyph: '鸣', desc: '研究市政「文明共鸣」，并在任意城市建成工程「万邦庆典」。', color: '#c9a3ee' },
  domination: { name: '统御胜利', glyph: '冠', desc: '占领所有其他文明最初的首都。', color: '#e6aa71' },
  score: { name: '纪年胜利', glyph: '纪', desc: '第 140 回合结束时，综合得分最高者获胜。', color: '#d8c38a' },
};

export const VICTORY_LABELS = {
  science: '星穹胜利', culture: '共鸣胜利', domination: '统御胜利', score: '纪年胜利', elimination: '文明覆灭',
};

export const HELP_SECTIONS = [
  {
    id: 'loop', title: '核心循环', glyph: '环',
    paragraphs: [
      '每回合你都可以移动单位、选择研究与市政、管理城市生产，然后结束回合。所有文明在同一轮中行动；结算后进入下一回合。',
      '产出分为六类：食物让城市人口增长，生产力推动城市当前项目，金币可购买单位与建筑或用作外交礼物，科技推进当前科技，文化推进当前市政，信仰用于立教与布道。',
    ],
    bullets: [
      '开拓者建立首都后，点击城市横幅打开城市管理。',
      '选中单位后，可到达的地块会高亮；点击敌军或敌城即可攻击。',
      '按「结束回合」或空格进入下一回合。',
    ],
  },
  {
    id: 'city', title: '城市与区域', glyph: '城',
    paragraphs: [
      '城市会自动按你选择的倾向（均衡、食物、生产、科技、文化、金币）分配市民到最佳地块。你可以随时在城市面板切换倾向。',
      '人口每增长 1 点，城市可多经营 1 块地块；文化也会推动边界自然扩张。食物盈余为「总食物 − 2 × 人口」。',
    ],
    bullets: [
      '区域必须建在城市自己拥有的相邻地块上，不能与资源或城市中心重叠。',
      '学院区喜爱山脉与雨林；市集区喜爱河流与海岸；艺文广场喜爱其他区域；匠作区喜爱丘陵与矿场。',
      '部分建筑需要先建成对应区域（如图书馆需要学院区）。',
      '单位与建筑可以用金币立即购得：价格是生产力的两倍。区域、奇观与工程不能用金币购买。',
      '城市生产列表只显示当前确实可以安排的项目；未解锁、缺少前置区域、已建成或已被抢先的唯一项目不会出现。',
      '3D 地图上，每块可见地块的产出会显示为地面上的彩色徽记；按 Y 或点右下角「产」可隐藏/显示。鼠标悬停可查看完整产出与资源说明。',
      '资源分为粮食加成（麦穗）、矿产（石料、金矿、晶簇）与奢侈品（香料、丝绸、瑶玉）；修建匹配的改良（农田/矿场/林场）会获得额外产出。',
      '已探索地区可能出现中立「古村」：让任意单位踏足即可获得一次奖励——30 金币、当前科技或市政 20 点进度，或 20 信仰。',
    ],
  },
  {
    id: 'units', title: '单位与战斗', glyph: '战',
    paragraphs: [
      '同一地块可以驻扎 1 个军事单位与 1 个平民单位；同类单位不能重叠。',
      '近战单位只能攻击相邻目标；远程单位可在射程内攻击，且不会受到反击。任何攻击都会消耗该单位本回合剩余的移动力。',
      '单位在己方城市中心、己方领土或驻守状态下，会在回合结算时恢复生命。战斗受伤的单位继续战斗有风险，可先休整。',
    ],
    bullets: [
      '近战击杀敌军会占据其地块；远程击杀不会前进。',
      '近战攻击敌城会削减城防；城防归零后，近战单位进入即可占领城市。',
      '每座城市每回合可以发动一次射程 2 的城防射击，在右侧城市面板中选择目标；它不会受到反击。',
      '击败敌军可为单位累积经验，升级会提高攻击与防御。',
      '同格可同时驻扎军事与平民单位。3D 模型互相遮挡时，再次点击同一支已选中的队伍，或点击地块旁的「⇄ N 队」徽记，可在同格队伍间循环切换；右侧「同格队伍」列表也可直接选择。',
    ],
  },
  {
    id: 'research', title: '科技、市政与国策', glyph: '研',
    paragraphs: [
      '科技由科技产出推动，市政由文化产出推动。研究完成后解锁新的单位、建筑、区域、奇观或国策。部分项目有唯一性：同一奇观全图只能建成一次。',
      '每项科技与市政都有一条「灵感条件」。达成条件会立即获得该项 40% 的研究进度。',
    ],
    bullets: [
      '国策位由市政「部族议事」「立宪学」与奇观「千灯戏台」提供。',
      '国策会显著改变玩法：例如「拓殖」加速开拓者与工匠，「征召」加速战斗单位。',
      '科技树与市政树以分阶节点和前置连线表示依赖关系；国策面板只列出已经解锁、可以立刻启用的国策，未解锁的国策会在对应市政节点中预告。',
      '「星穹方舟」与「万邦庆典」是两条文明胜利路线；统御胜利则需要占领对手最初的首都。',
    ],
  },
  {
    id: 'diplomacy', title: '外交与万邦', glyph: '邦',
    paragraphs: [
      '当你的单位接近另一个文明时，双方便会建立联系。打开「万邦」可以查看关系、送礼、宣战与议和。',
      '关系受赠礼、战争行为、边境摩擦与军力差距影响。战争持续越久，AI 越可能接受和平；和平后会有 3 回合休战期。',
    ],
    bullets: [
      '赠送 10 金币可改善关系，赠送 25 金币效果更强。',
      '宣战会大幅恶化关系，并让其他文明对你更加警惕。',
      '与 AI 议和需要它认为继续战争不再值得；通常至少交战 5 回合之后才可能接受。',
    ],
  },
  {
    id: 'faith', title: '信仰与宗教', glyph: '信',
    paragraphs: [
      '完成市政「礼祀」后，可以在城市中修建圣所区（基础 +2 信仰；相邻山脉或森林提高产出），再建祭坛、圣殿等宗教建筑。所有信奉同一宗教的城市会获得该宗教的固定产出加成并产出信仰。',
      '当一座城市建成圣所区并积累 30 信仰，可以花费 30 信仰立下一种信仰；圣城会率先信奉它。之后可花费 20 信仰，让自己的其他城市布道改信。',
    ],
    bullets: [
      '点击顶部资源栏的「信仰」可以打开宗教面板；六种信仰各有不同加成：科技、食物、金币、生产力、文化或额外的信仰。',
      '国策「敬天」提高信仰产出 20%，「礼拜」让信奉你宗教的城市额外 +1 文化。',
      '每种信仰只能由一个文明立下；已立下的信仰不能被其他文明再次选择。AI 也会建造圣所、立教与布道。',
    ],
  },
  {
    id: 'shortcuts', title: '操作与快捷键', glyph: '键',
    paragraphs: ['鼠标左键选择与操作，按住左键拖动地图，滚轮缩放。地图默认使用 WebGL 3D 立体世界：有高度的六边形地块、森林山峰、城市与九类不同的立体人物模型；地图右下角的「3D」按钮或菜单中的「3D 立体世界」开关可以切回平面俯视。'],
    bullets: [
      'WASD / 方向键：平移镜头；+ / −：缩放',
      '空格 / Enter：结束回合（仍有可行动单位时会先确认）',
      'N / Tab：切换到下一个可行动单位；B：建立城市；F：驻守；H：休整',
      'Y：切换地块产出显示；Esc：取消选址 / 关闭面板 / 取消选择',
    ],
  },
  {
    id: 'credits', title: '原创与边界', glyph: '权',
    paragraphs: [
      '《万境纪元》是一款原创的、可离线运行的类 4X 回合制策略游戏，不是《文明 VI》的复刻版。它的规则灵感来自回合制大战略这一悠久的游戏类型，但世界、派系、文案、数值、程序化画面与声音均为本项目原创或程序生成。',
      '本项目不包含任何《文明 VI》或 Firaxis Games / 2K 的素材、标识、文本、音乐或代码。无外部素材包、字体文件或第三方服务依赖；3D 渲染使用本地打包的 Three.js 0.160（MIT 许可），不在运行时联网加载。',
    ],
    bullets: [
      '内容范围：40×26 的六边形大陆、八个原创文明、WebGL 3D 世界与差异化立体单位、24 项科技与 13 项市政的连线树、信仰与六种宗教、城市、产出、区域、建筑、奇观、单位、战斗、国策、灵感、外交、AI、迷雾、存档、多种胜利条件。',
      '未包含：贸易路线、间谍、城邦、大人物与时代得分、政策卡槽之外的政体晋升、海军、世界议会、自然灾害、多人联机与《文明 VI》的独特领袖能力。',
    ],
  },
];

export const BUILD_INFO = {
  version: GAME_VERSION,
  tagline: '六边形的大地，正在等待它的名字。',
  intro: '从一簇篝火、一名开拓者和一张未被命名的大陆开始。探索迷雾，建立城市，让工匠与学者各得其所；在星图、歌声与铁与火之间，为你的文明找到通往未来的那条路。',
};
