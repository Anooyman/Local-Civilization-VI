// 《文明6》6时代完整单位、专业区域、建筑、世界奇观、改良设施、资源与晋升数据表

export const TERRAINS = {
  grassland: { id: 'grassland', name: '草原', food: 2, prod: 0, gold: 0, color: '#6ba84f', moveCost: 1 },
  plains:    { id: 'plains',    name: '平原', food: 1, prod: 1, gold: 0, color: '#a89f54', moveCost: 1 },
  desert:    { id: 'desert',    name: '沙漠', food: 0, prod: 0, gold: 0, color: '#d9c07e', moveCost: 1 },
  tundra:    { id: 'tundra',    name: '冻土', food: 1, prod: 0, gold: 0, color: '#8d9b94', moveCost: 1 },
  snow:      { id: 'snow',      name: '雪地', food: 0, prod: 0, gold: 0, color: '#dde5ea', moveCost: 1 },
  coast:     { id: 'coast',     name: '浅海', food: 1, prod: 0, gold: 1, color: '#2b7ba8', moveCost: 1, water: true },
  ocean:     { id: 'ocean',     name: '深海', food: 1, prod: 0, gold: 0, color: '#14446b', moveCost: 1, water: true },
};

export const FEATURES = {
  woods:       { id: 'woods',       name: '森林',     prod: 1, defense: 3, moveAdd: 1, chopProd: 35, chopTech: 'mining' },
  rainforest:  { id: 'rainforest',  name: '雨林',     food: 1, defense: 3, moveAdd: 1, chopFood: 20, chopProd: 20, chopTech: 'bronze_working' },
  marsh:       { id: 'marsh',       name: '沼泽',     food: 1, defense: -2, moveAdd: 1, chopFood: 35, chopTech: 'irrigation' },
  oasis:       { id: 'oasis',       name: '绿洲',     food: 3, gold: 1, defense: 0, freshWater: true },
  floodplains: { id: 'floodplains', name: '洪泛平原', food: 2, defense: -2 },
};

export const NATURAL_WONDERS = {
  everest:     { id: 'everest',     name: '珠穆朗玛峰',   icon: '🏔️', adjFaith: 1, desc: '相邻地块 +1 信仰值' },
  kilimanjaro: { id: 'kilimanjaro', name: '乞力马扎罗山', icon: '🌋', adjFood: 2, desc: '相邻地块 +2 食物' },
  torres:      { id: 'torres',      name: '百内国家公园', icon: '⛰️', adjFood: 1, adjProd: 1, desc: '相邻地块 +1 食物、+1 生产力' },
  reef:        { id: 'reef',        name: '大堡礁',       icon: '🪸', adjScience: 2, adjFood: 1, isWater: true, desc: '相邻地块 +2 科技、+1 食物' },
};

export const RESOURCES = {
  // 加成资源
  wheat:   { id: 'wheat',   name: '小麦', icon: '🌾', kind: 'bonus', food: 1, imp: 'farm', terrains: ['plains', 'grassland'] },
  cattle:  { id: 'cattle',  name: '牛',   icon: '🐄', kind: 'bonus', food: 1, imp: 'pasture', terrains: ['grassland'] },
  sheep:   { id: 'sheep',   name: '羊',   icon: '🐑', kind: 'bonus', food: 1, imp: 'pasture', terrains: ['grassland', 'plains', 'desert'] },
  stone:   { id: 'stone',   name: '石头', icon: '🪨', kind: 'bonus', prod: 1, imp: 'quarry', terrains: ['grassland', 'plains'] },
  copper:  { id: 'copper',  name: '铜',   icon: '🥉', kind: 'bonus', gold: 2, imp: 'mine', terrains: ['grassland', 'plains', 'desert'] },
  deer:    { id: 'deer',    name: '鹿',   icon: '🦌', kind: 'bonus', prod: 1, imp: 'camp', terrains: ['grassland', 'plains', 'tundra'] },
  fish:    { id: 'fish',    name: '鱼',   icon: '🐟', kind: 'bonus', food: 1, imp: 'fishing_boats', terrains: ['coast'] },
  bananas: { id: 'bananas', name: '香蕉', icon: '🍌', kind: 'bonus', food: 1, imp: 'plantation', terrains: ['grassland', 'plains'] },

  // 奢侈品资源
  silk:    { id: 'silk',    name: '丝绸',   icon: '🧵', kind: 'luxury', culture: 1, imp: 'plantation', terrains: ['grassland', 'plains'] },
  wine:    { id: 'wine',    name: '葡萄酒', icon: '🍷', kind: 'luxury', food: 1, gold: 1, imp: 'plantation', terrains: ['grassland', 'plains'] },
  gems:    { id: 'gems',    name: '宝石',   icon: '💎', kind: 'luxury', gold: 3, imp: 'mine', terrains: ['grassland', 'plains', 'desert', 'tundra'] },
  ivory:   { id: 'ivory',   name: '象牙',   icon: '🐘', kind: 'luxury', prod: 1, gold: 1, imp: 'camp', terrains: ['plains', 'desert'] },
  spices:  { id: 'spices',  name: '香料',   icon: '🌶️', kind: 'luxury', food: 2, imp: 'plantation', terrains: ['grassland', 'plains'] },
  marble:  { id: 'marble',  name: '大理石', icon: '🏛️', kind: 'luxury', culture: 1, imp: 'quarry', terrains: ['grassland', 'plains'] },
  cotton:  { id: 'cotton',  name: '棉花',   icon: '☁️', kind: 'luxury', gold: 3, imp: 'plantation', terrains: ['grassland', 'plains'] },

  // 战略资源 (马/铁/硝石/煤/石油)
  horses:  { id: 'horses',  name: '马',   icon: '🐎', kind: 'strategic', food: 1, prod: 1, imp: 'pasture', revealTech: 'animal_husbandry', terrains: ['grassland', 'plains'] },
  iron:    { id: 'iron',    name: '铁',   icon: '⛏️', kind: 'strategic', science: 1, prod: 1, imp: 'mine', revealTech: 'bronze_working', terrains: ['grassland', 'plains', 'desert', 'tundra'] },
  niter:   { id: 'niter',   name: '硝石', icon: '💥', kind: 'strategic', food: 1, prod: 1, imp: 'mine', revealTech: 'gunpowder', terrains: ['grassland', 'plains', 'desert', 'tundra'] },
  coal:    { id: 'coal',    name: '煤炭', icon: '⚫', kind: 'strategic', prod: 2, imp: 'mine', revealTech: 'industrialization', terrains: ['grassland', 'plains', 'tundra'] },
  oil:     { id: 'oil',     name: '石油', icon: '🛢️', kind: 'strategic', prod: 3, imp: 'mine', revealTech: 'combustion', terrains: ['desert', 'tundra', 'plains'] },
};

export const IMPROVEMENTS = {
  farm:          { id: 'farm',          name: '农场',   icon: '🌾', techReq: null, food: 1, housing: 0.5, desc: '+1粮、+0.5住房（封建主义后相邻2农场再+1粮）' },
  mine:          { id: 'mine',          name: '矿山',   icon: '⛏️', techReq: 'mining', prod: 1, desc: '+1锤（学徒制+1、工业化再+1）' },
  quarry:        { id: 'quarry',        name: '采石场', icon: '🪨', techReq: 'mining', prod: 1, desc: '+1生产力（工业区相邻+1）' },
  pasture:       { id: 'pasture',       name: '牧场',   icon: 'Fence', iconChar: '🐄', techReq: 'animal_husbandry', prod: 1, housing: 0.5, desc: '+1锤、+0.5住房（马镫后+1粮）' },
  plantation:    { id: 'plantation',    name: '种植园', icon: '🌿', techReq: 'irrigation', gold: 2, housing: 0.5, desc: '+2金币、+0.5住房' },
  camp:          { id: 'camp',          name: '营地',   icon: '⛺', techReq: 'animal_husbandry', gold: 1, housing: 0.5, desc: '+1金币、+0.5住房' },
  lumber_mill:   { id: 'lumber_mill',   name: '伐木场', icon: '🪵', techReq: 'construction', prod: 2, desc: '森林地块 +2锤（机械后+1）' },
  fishing_boats: { id: 'fishing_boats', name: '渔船',   icon: '⛵', techReq: 'sailing', food: 1, housing: 0.5, desc: '+1粮、+0.5住房（制图学+2金）' },
};

export const DISTRICTS = {
  campus: {
    id: 'campus', name: '学院', icon: '🔬', color: '#38bdf8',
    techReq: 'writing', cost: 54, maintenance: 1, yieldType: 'science', gpType: 'scientist',
    desc: '科技核心：相邻山脉 +1、大堡礁 +2、每2雨林/区域 +1 科技；每回合产出大科学家点数。',
  },
  holy_site: {
    id: 'holy_site', name: '圣地', icon: '🕊️', color: '#e2e8f0',
    techReq: 'astrology', cost: 54, maintenance: 1, yieldType: 'faith',
    desc: '信仰区域：相邻自然奇观 +2、山脉 +1、每2森林/区域 +1 信仰。',
  },
  commercial_hub: {
    id: 'commercial_hub', name: '商业中心', icon: '💰', color: '#facc15',
    techReq: 'currency', cost: 54, maintenance: 0, yieldType: 'gold', gpType: 'merchant',
    desc: '经济核心：沿河 +2、相邻港口 +2、每2区域 +1 金币；产出大商业家点数。',
  },
  industrial_zone: {
    id: 'industrial_zone', name: '工业区', icon: '⚙️', color: '#fb923c',
    techReq: 'apprenticeship', cost: 54, maintenance: 1, yieldType: 'prod', gpType: 'engineer',
    desc: '工业核心：采石场 +1、矿山/伐木场/区域提供生产力相邻；产出大工程师点数。',
  },
  hansa: {
    id: 'hansa', name: '商业行会', icon: '🏭', color: '#f97316',
    civOnly: 'germany', replaces: 'industrial_zone',
    techReq: 'apprenticeship', cost: 27, maintenance: 1, yieldType: 'prod', gpType: 'engineer',
    desc: '德国特色工业区（半价）：相邻商业中心 +2 锤，相邻资源 +1 锤！',
  },
  theater_square: {
    id: 'theater_square', name: '剧院广场', icon: '🎭', color: '#c084fc',
    civicReq: 'drama_poetry', cost: 54, maintenance: 1, yieldType: 'culture',
    desc: '文化核心：相邻奇观 +2 文化，每2相邻区域 +1 文化。',
  },
  acropolis: {
    id: 'acropolis', name: '卫城', icon: '🏛️', color: '#a855f7',
    civOnly: 'greece', replaces: 'theater_square', mustBeHills: true,
    civicReq: 'drama_poetry', cost: 27, maintenance: 1, yieldType: 'culture',
    desc: '希腊特色剧院（半价，丘陵）：相邻市中心 +1、奇观 +2、每个区域 +1 文化！',
  },
  encampment: {
    id: 'encampment', name: '军营', icon: '🏰', color: '#ef4444',
    techReq: 'bronze_working', cost: 54, maintenance: 1, yieldType: 'prod', gpType: 'general',
    cannotAdjCityCenter: true,
    desc: '军事堡垒（不可相邻市中心）：产出大将军点数，提供训练加成。',
  },
  harbor: {
    id: 'harbor', name: '港口', icon: '⚓', color: '#0ea5e9',
    techReq: 'celestial_navigation', cost: 54, maintenance: 0, yieldType: 'gold',
    isWaterDistrict: true,
    desc: '建于浅海：相邻市中心 +2 金，海洋资源 +1 金。',
  },
  entertainment_complex: {
    id: 'entertainment_complex', name: '娱乐中心', icon: '🎪', color: '#f472b6',
    civicReq: 'games_recreation', cost: 54, maintenance: 1, yieldType: 'amenity',
    amenities: 1, desc: '为所在城市提供 +1 宜居度。',
  },
  bath: {
    id: 'bath', name: '浴场', icon: '⛲', color: '#38bdf8',
    civOnly: 'rome', replaces: 'entertainment_complex',
    techReq: 'engineering', cost: 27, maintenance: 0, yieldType: 'amenity',
    housing: 2, amenities: 1, desc: '罗马特色区域（半价）：+2 住房、+1 宜居度！',
  },
  spaceport: {
    id: 'spaceport', name: '宇航中心', icon: '🚀', color: '#60a5fa',
    techReq: 'rocketry', cost: 320, maintenance: 2, yieldType: 'science', flatOnly: true,
    noPopLimit: true,
    desc: '【科技胜利必备】建于平地，不占人口槽位！建成后可启动地球卫星/登月/火星殖民项目。',
  },
};

export const BUILDINGS = {
  monument:       { id: 'monument',       name: '纪念碑',     district: 'city_center', techReq: null, cost: 60, maintenance: 0, yields: { culture: 2 }, desc: '+2 文化' },
  granary:        { id: 'granary',        name: '粮仓',       district: 'city_center', techReq: 'pottery', cost: 65, maintenance: 0, yields: { food: 1 }, housing: 2, desc: '+1 食物，+2 住房' },
  water_mill:     { id: 'water_mill',     name: '水磨',       district: 'city_center', techReq: 'wheel', cost: 80, maintenance: 0, requiresRiver: true, yields: { food: 1, prod: 1 }, desc: '需沿河：+1 粮，+1 锤' },
  ancient_walls:  { id: 'ancient_walls',  name: '远古城墙',   district: 'city_center', techReq: 'masonry', cost: 80, maintenance: 0, wallHp: 100, wallCs: 3, desc: '100 外城防与 2 格远程反击' },
  medieval_walls: { id: 'medieval_walls', name: '中世纪城墙', district: 'city_center', techReq: 'castles', buildingReq: 'ancient_walls', cost: 225, maintenance: 0, wallHp: 200, wallCs: 6, desc: '200 外城防与更高城防力' },

  library:        { id: 'library',        name: '图书馆',     district: 'campus', techReq: 'writing', cost: 90, maintenance: 1, yields: { science: 2 }, desc: '+2 科技' },
  university:     { id: 'university',     name: '大学',       district: 'campus', techReq: 'education', buildingReq: 'library', cost: 250, maintenance: 2, yields: { science: 4 }, housing: 1, desc: '+4 科技，+1 住房' },
  research_lab:   { id: 'research_lab',   name: '研究实验室', district: 'campus', techReq: 'scientific_theory', buildingReq: 'university', cost: 400, maintenance: 3, yields: { science: 7 }, desc: '+7 科技（化学后再+4）' },

  market:         { id: 'market',         name: '市场',       district: 'commercial_hub', techReq: 'currency', cost: 120, maintenance: 0, yields: { gold: 3 }, extraTradeRoute: 1, desc: '+3 金币，+1 商路容量' },
  bank:           { id: 'bank',           name: '银行',       district: 'commercial_hub', techReq: 'banking', buildingReq: 'market', cost: 290, maintenance: 0, yields: { gold: 5 }, desc: '+5 金币' },
  stock_exchange: { id: 'stock_exchange', name: '证券交易所', district: 'commercial_hub', techReq: 'economics', buildingReq: 'bank', cost: 380, maintenance: 0, yields: { gold: 9 }, desc: '+9 金币' },

  workshop:       { id: 'workshop',       name: '工作坊',     district: 'industrial_zone', techReq: 'apprenticeship', cost: 195, maintenance: 1, yields: { prod: 3 }, desc: '+3 生产力' },
  factory:        { id: 'factory',        name: '工厂',       district: 'industrial_zone', techReq: 'industrialization', buildingReq: 'workshop', cost: 330, maintenance: 2, yields: { prod: 6 }, desc: '+6 生产力（6格内友城共享 +3 生产力！）' },

  amphitheater:   { id: 'amphitheater',   name: '古罗马剧场', district: 'theater_square', civicReq: 'drama_poetry', cost: 150, maintenance: 1, yields: { culture: 2 }, desc: '+2 文化' },
  museum:         { id: 'museum',         name: '考古博物馆', district: 'theater_square', civicReq: 'humanism', buildingReq: 'amphitheater', cost: 290, maintenance: 2, yields: { culture: 4 }, desc: '+4 文化' },

  shrine:         { id: 'shrine',         name: '神祠',       district: 'holy_site', techReq: 'astrology', cost: 70, maintenance: 1, yields: { faith: 2 }, desc: '+2 信仰' },
  temple:         { id: 'temple',         name: '寺庙',       district: 'holy_site', techReq: 'education', buildingReq: 'shrine', cost: 120, maintenance: 2, yields: { faith: 4 }, desc: '+4 信仰' },

  barracks:       { id: 'barracks',       name: '兵营',       district: 'encampment', techReq: 'bronze_working', cost: 90, maintenance: 1, yields: { prod: 1 }, housing: 1, desc: '+1 锤，+1 住房' },
  armory:         { id: 'armory',         name: '兵工厂',     district: 'encampment', techReq: 'military_tactics', buildingReq: 'barracks', cost: 195, maintenance: 2, yields: { prod: 2 }, desc: '+2 锤' },

  lighthouse:     { id: 'lighthouse',     name: '灯塔',       district: 'harbor', techReq: 'celestial_navigation', cost: 120, maintenance: 0, yields: { food: 1, gold: 1 }, housing: 1, extraTradeRoute: 1, desc: '+1粮 +1金 +1住房 +1商路' },
  arena:          { id: 'arena',          name: '竞技场',     district: 'entertainment_complex', civicReq: 'games_recreation', cost: 150, maintenance: 1, yields: { culture: 1 }, amenities: 2, desc: '+1 文化，+2 宜居度' },
};

export const WONDERS = {
  pyramids:          { id: 'pyramids', name: '金字塔', icon: '🔺', era: 'ancient', techReq: 'masonry', cost: 220, terrains: ['desert'], flatOnly: true, yields: { culture: 2 }, desc: '平坦沙漠：送1建造者，所有建造者+1次数！' },
  stonehenge:        { id: 'stonehenge', name: '巨石阵', icon: '🪨', era: 'ancient', techReq: 'astrology', cost: 180, terrains: ['grassland', 'plains'], flatOnly: true, yields: { faith: 4 }, desc: '平地：+4信仰，立刻+80信仰。' },
  hanging_gardens:   { id: 'hanging_gardens', name: '空中花园', icon: '🌺', era: 'ancient', techReq: 'irrigation', cost: 180, requiresRiver: true, yields: { food: 2 }, housing: 2, desc: '沿河：全国成长+15%，本城+2住房。' },
  great_library:     { id: 'great_library', name: '大图书馆', icon: '📚', era: 'classical', civicReq: 'drama_poetry', cost: 320, flatOnly: true, yields: { science: 4, culture: 2 }, desc: '平地：+4科+2文，触发全部远古/古典尤里卡！' },
  colosseum:         { id: 'colosseum', name: '罗马斗兽场', icon: '🏟️', era: 'classical', civicReq: 'games_recreation', cost: 340, flatOnly: true, yields: { culture: 3 }, amenities: 2, desc: '平地：6格内己方城市+2文化、+2宜居度！' },
  petra:             { id: 'petra', name: '佩特拉古城', icon: '🏜️', era: 'classical', techReq: 'mathematics', cost: 340, terrains: ['desert'], flatOnly: true, yields: { gold: 4 }, desc: '沙漠：本城沙漠地块+2粮+2金+1锤！' },
  forbidden_city:    { id: 'forbidden_city', name: '紫禁城', icon: '🏯', era: 'renaissance', techReq: 'banking', cost: 520, flatOnly: true, yields: { culture: 5 }, desc: '平地：+5文化，永久增加 +1 通配符政策槽位！' },
  oxford_university: { id: 'oxford_university', name: '牛津大学', icon: '🎓', era: 'renaissance', techReq: 'education', cost: 540, flatOnly: true, yields: { science: 5 }, desc: '平地：本城+20%科技，免费完成1项科技！' },
  ruhr_valley:       { id: 'ruhr_valley', name: '鲁尔山谷', icon: '🏭', era: 'industrial', techReq: 'industrialization', cost: 680, requiresRiver: true, yields: { prod: 5 }, desc: '沿河：本城 +25% 生产力，且本城所有矿山/采石场额外 +1 锤！' },
  big_ben:           { id: 'big_ben', name: '大本钟', icon: '🕰️', era: 'industrial', techReq: 'economics', cost: 680, requiresRiver: true, yields: { gold: 8 }, desc: '沿河：建成时国库现有金币直接翻倍 (+100%)，且 +1 经济槽！' },
};

export const UNITS = {
  settler:         { id: 'settler', name: '开拓者', icon: '🚩', unitClass: 'civilian', isCivilian: true, cost: 80, mp: 2, sight: 2, maintenance: 0, techReq: null, desc: '建立新城市（消耗1母城人口）。选中自动开启水源滤镜。' },
  builder:         { id: 'builder', name: '建造者', icon: '🔨', unitClass: 'civilian', isCivilian: true, cost: 50, mp: 2, sight: 2, maintenance: 0, charges: 3, techReq: null, desc: '瞬间改良地块、砍树收获生产力。默认3次。' },
  trader:          { id: 'trader', name: '商人', icon: '🐪', unitClass: 'civilian', isCivilian: true, cost: 40, mp: 2, sight: 2, maintenance: 0, civicReq: 'foreign_trade', desc: '开辟商路并自动铺路，每回合带来粮/锤/金。' },

  scout:           { id: 'scout', name: '侦察兵', icon: '🧭', unitClass: 'recon', era: 'ancient', cost: 30, cs: 10, mp: 3, sight: 3, maintenance: 0, techReq: null, desc: '高机动侦察单位。' },

  warrior:         { id: 'warrior', name: '勇士', icon: '🪓', unitClass: 'melee', era: 'ancient', cost: 40, cs: 20, mp: 2, sight: 2, maintenance: 0, techReq: null, upgradesTo: 'swordsman', desc: '远古基础近战，克制抗骑兵 (+5)。' },
  swordsman:       { id: 'swordsman', name: '剑客', icon: '⚔️', unitClass: 'melee', era: 'classical', cost: 90, cs: 35, mp: 2, sight: 2, maintenance: 2, techReq: 'iron_working', resourceReq: 'iron', upgradesTo: 'man_at_arms', desc: '古典主力近战（需铁）。' },
  legion:          { id: 'legion', name: '罗马军团', icon: '🛡️', unitClass: 'melee', era: 'classical', civOnly: 'rome', replaces: 'swordsman', cost: 100, cs: 40, mp: 2, sight: 2, maintenance: 2, techReq: 'iron_working', upgradesTo: 'man_at_arms', desc: '罗马特色近战（40战力，无需铁）。' },
  man_at_arms:     { id: 'man_at_arms', name: '披甲战士', icon: '🗡️', unitClass: 'melee', era: 'medieval', cost: 160, cs: 45, mp: 2, sight: 2, maintenance: 3, techReq: 'apprenticeship', resourceReq: 'iron', upgradesTo: 'musketman', desc: '中世纪重装步兵。' },
  samurai:         { id: 'samurai', name: '日本武士', icon: '🥷', unitClass: 'melee', era: 'medieval', civOnly: 'japan', replaces: 'man_at_arms', cost: 160, cs: 48, mp: 2, sight: 2, maintenance: 3, techReq: 'military_tactics', noInjuryPenalty: true, upgradesTo: 'musketman', desc: '日本特色近战：受伤完全不降战力！' },
  musketman:       { id: 'musketman', name: '火枪手', icon: '🔫', unitClass: 'melee', era: 'renaissance', cost: 240, cs: 55, mp: 2, sight: 2, maintenance: 4, techReq: 'gunpowder', resourceReq: 'niter', upgradesTo: 'line_infantry', desc: '文艺复兴火药步兵。' },
  line_infantry:   { id: 'line_infantry', name: '线列步兵', icon: '🎖️', unitClass: 'melee', era: 'industrial', cost: 320, cs: 65, mp: 2, sight: 2, maintenance: 5, techReq: 'rifling', upgradesTo: 'infantry', desc: '工业时代主力步兵。' },
  infantry:        { id: 'infantry', name: '现代步兵', icon: '🪖', unitClass: 'melee', era: 'modern', cost: 420, cs: 78, mp: 2, sight: 2, maintenance: 6, techReq: 'combustion', resourceReq: 'oil', desc: '现代机械化步兵主力。' },

  spearman:        { id: 'spearman', name: '枪兵', icon: '🔱', unitClass: 'anti_cav', era: 'ancient', cost: 65, cs: 25, mp: 2, sight: 2, maintenance: 1, techReq: 'bronze_working', upgradesTo: 'pikeman', desc: '对骑兵 +10 战力。' },
  hoplite:         { id: 'hoplite', name: '重装步兵', icon: '🏛️', unitClass: 'anti_cav', era: 'ancient', civOnly: 'greece', replaces: 'spearman', cost: 65, cs: 28, mp: 2, sight: 2, maintenance: 1, techReq: 'bronze_working', upgradesTo: 'pikeman', desc: '希腊特色：与重装步兵相邻 +10 战力！' },
  pikeman:         { id: 'pikeman', name: '长矛兵', icon: '📍', unitClass: 'anti_cav', era: 'medieval', cost: 180, cs: 45, mp: 2, sight: 2, maintenance: 2, techReq: 'military_tactics', desc: '中世纪抗骑兵主力（对骑兵 +10）。' },

  slinger:         { id: 'slinger', name: '投石兵', icon: '🪨', unitClass: 'ranged', era: 'ancient', cost: 35, cs: 5, rcs: 15, range: 1, mp: 2, sight: 2, maintenance: 0, techReq: null, upgradesTo: 'archer', desc: '远古1格远程，击杀触发箭术尤里卡。' },
  archer:          { id: 'archer', name: '弓箭手', icon: '🏹', unitClass: 'ranged', era: 'ancient', cost: 60, cs: 15, rcs: 25, range: 2, mp: 2, sight: 2, maintenance: 1, techReq: 'archery', upgradesTo: 'crossbowman', desc: '2格远程核心火力。' },
  crossbowman:     { id: 'crossbowman', name: '弩手', icon: '🎯', unitClass: 'ranged', era: 'medieval', cost: 180, cs: 30, rcs: 40, range: 2, mp: 2, sight: 2, maintenance: 3, techReq: 'machinery', upgradesTo: 'field_cannon', desc: '中世纪2格远程主力。' },
  crouching_tiger: { id: 'crouching_tiger', name: '虎蹲炮', icon: '🧨', unitClass: 'ranged', era: 'medieval', civOnly: 'china', replaces: 'crossbowman', cost: 160, cs: 32, rcs: 50, range: 1, mp: 2, sight: 2, maintenance: 2, techReq: 'machinery', upgradesTo: 'field_cannon', desc: '中国特色火器：1格射程 50 恐怖远程战力！' },
  field_cannon:    { id: 'field_cannon', name: '野战加农炮', icon: '💥', unitClass: 'ranged', era: 'industrial', cost: 320, cs: 50, rcs: 62, range: 2, mp: 2, sight: 2, maintenance: 5, techReq: 'rifling', desc: '工业时代强力2格远程火力。' },

  heavy_chariot:   { id: 'heavy_chariot', name: '重型战车', icon: '🛞', unitClass: 'heavy_cav', era: 'ancient', cost: 65, cs: 28, mp: 2, sight: 2, maintenance: 1, techReq: 'wheel', upgradesTo: 'knight', desc: '无视控制区。' },
  maryannu:        { id: 'maryannu', name: '贵族战车射手', icon: '🏹', unitClass: 'ranged', era: 'ancient', civOnly: 'egypt', replaces: 'heavy_chariot', cost: 100, cs: 25, rcs: 35, range: 2, mp: 4, sight: 2, maintenance: 2, techReq: 'wheel', upgradesTo: 'crossbowman', desc: '埃及特色4移速远程战车！' },
  horseman:        { id: 'horseman', name: '骑手', icon: '🐴', unitClass: 'light_cav', era: 'classical', cost: 80, cs: 36, mp: 4, sight: 2, maintenance: 2, techReq: 'horseback_riding', resourceReq: 'horses', desc: '4移速轻骑兵，无视控制区。' },
  knight:          { id: 'knight', name: '骑士', icon: '🐎', unitClass: 'heavy_cav', era: 'medieval', cost: 220, cs: 50, mp: 4, sight: 2, maintenance: 4, techReq: 'stirrups', resourceReq: 'horses', upgradesTo: 'tank', desc: '中世纪重骑兵王牌。' },
  tank:            { id: 'tank', name: '主战坦克', icon: '🚜', unitClass: 'heavy_cav', era: 'modern', cost: 440, cs: 85, mp: 4, sight: 3, maintenance: 7, techReq: 'combustion', resourceReq: 'oil', desc: '现代陆战之王：85战力、4移速、无视控制区！' },

  battering_ram:   { id: 'battering_ram', name: '攻城槌', icon: '🪵', unitClass: 'support', era: 'ancient', cost: 65, cs: 10, mp: 2, sight: 2, maintenance: 1, techReq: 'masonry', desc: '相邻敌城时，近战单位可全额破坏远古城墙！' },
  catapult:        { id: 'catapult', name: '投石车', icon: '🪨', unitClass: 'siege', era: 'classical', cost: 120, cs: 23, rcs: 35, range: 2, mp: 2, sight: 2, maintenance: 2, techReq: 'engineering', upgradesTo: 'trebuchet', desc: '攻城器械：全额破坏城墙。' },
  trebuchet:       { id: 'trebuchet', name: '抛石机', icon: '☄️', unitClass: 'siege', era: 'medieval', cost: 200, cs: 35, rcs: 45, range: 2, mp: 2, sight: 2, maintenance: 3, techReq: 'castles', upgradesTo: 'bombard', desc: '中世纪重型攻城器械。' },
  bombard:         { id: 'bombard', name: '射石炮', icon: '💣', unitClass: 'siege', era: 'renaissance', cost: 280, cs: 45, rcs: 58, range: 2, mp: 2, sight: 2, maintenance: 4, techReq: 'gunpowder', resourceReq: 'niter', upgradesTo: 'artillery', desc: '文艺复兴攻城火炮。' },
  artillery:       { id: 'artillery', name: '重型大炮', icon: '🧨', unitClass: 'siege', era: 'modern', cost: 400, cs: 60, rcs: 82, range: 3, mp: 2, sight: 2, maintenance: 6, techReq: 'steel', desc: '现代 3 格超远射程重炮，对城市防线毁灭性打击！' },

  galley:          { id: 'galley', name: '桨帆船', icon: '⛵', unitClass: 'naval_melee', isNaval: true, era: 'ancient', cost: 65, cs: 30, mp: 3, sight: 2, maintenance: 1, techReq: 'sailing', desc: '近战海军单位。' },
};

export const PROMOTIONS = {
  battlecry: { id: 'battlecry', name: '战吼',     desc: '对抗近战和远程单位 +7 战力', bonusVsLand: 7 },
  tortoise:  { id: 'tortoise',  name: '龟甲阵',   desc: '防御远程攻击 +10 战力', defVsRanged: 10 },
  volley:    { id: 'volley',    name: '齐射',     desc: '远程攻击陆地单位 +5 战力', rangedAtk: 5 },
  siege_exp: { id: 'siege_exp', name: '攻城专家', desc: '攻击城市与区域 +10 战力', vsCity: 10 },
  ambush:    { id: 'ambush',    name: '伏击',     desc: '全场景战斗力 +5', flatBonus: 5 },
  march:     { id: 'march',     name: '强行军',   desc: '移动力 +1，回血 +5', extraMp: 1, extraHeal: 5 },
};
