// 《文明6》6大时代 36项完整科技与尤里卡(Eureka)触发条件

export const ERAS = [
  { id: 'ancient',     name: '远古时代', col: 0 },
  { id: 'classical',   name: '古典时代', col: 1 },
  { id: 'medieval',    name: '中世纪',   col: 2 },
  { id: 'renaissance', name: '文艺复兴', col: 3 },
  { id: 'industrial',  name: '工业时代', col: 4 },
  { id: 'modern',      name: '现代纪元', col: 5 },
];

export const TECHS = {
  // === 远古时代 ===
  pottery: {
    id: 'pottery', name: '制陶术', era: 'ancient', col: 0, row: 0, cost: 25,
    prereqs: [], unlocks: ['粮仓'], eurekaDesc: '基础科技',
  },
  animal_husbandry: {
    id: 'animal_husbandry', name: '畜牧业', era: 'ancient', col: 0, row: 1, cost: 25,
    prereqs: [], unlocks: ['牧场', '营地', '显示马资源'], eurekaDesc: '基础科技',
  },
  mining: {
    id: 'mining', name: '采矿业', era: 'ancient', col: 0, row: 2, cost: 25,
    prereqs: [], unlocks: ['矿山', '采石场', '砍伐森林'], eurekaDesc: '基础科技',
  },
  sailing: {
    id: 'sailing', name: '航海术', era: 'ancient', col: 0, row: 3, cost: 50,
    prereqs: [], unlocks: ['渔船', '桨帆船'], eurekaDesc: '在海岸旁建立城市', eurekaId: 'found_coast_city',
  },
  astrology: {
    id: 'astrology', name: '占星术', era: 'ancient', col: 0, row: 4, cost: 50,
    prereqs: [], unlocks: ['圣地', '神祠', '巨石阵'], eurekaDesc: '发现一处自然奇观', eurekaId: 'find_natural_wonder',
  },

  irrigation: {
    id: 'irrigation', name: '灌溉', era: 'ancient', col: 1, row: 0, cost: 50,
    prereqs: ['pottery'], unlocks: ['种植园', '空中花园', '清除沼泽'], eurekaDesc: '建造 1 座农场', eurekaId: 'build_farm',
  },
  writing: {
    id: 'writing', name: '写作', era: 'ancient', col: 1, row: 1, cost: 50,
    prereqs: ['pottery'], unlocks: ['学院', '图书馆'], eurekaDesc: '遇见另一个文明', eurekaId: 'meet_civ',
  },
  archery: {
    id: 'archery', name: '箭术', era: 'ancient', col: 1, row: 2, cost: 50,
    prereqs: ['animal_husbandry'], unlocks: ['弓箭手'], eurekaDesc: '用投石兵击杀单位', eurekaId: 'slinger_kill',
  },
  masonry: {
    id: 'masonry', name: '砌砖', era: 'ancient', col: 1, row: 3, cost: 80,
    prereqs: ['mining'], unlocks: ['远古城墙', '攻城槌', '金字塔'], eurekaDesc: '建造 1 座采石场', eurekaId: 'build_quarry',
  },
  bronze_working: {
    id: 'bronze_working', name: '青铜铸造', era: 'ancient', col: 1, row: 4, cost: 80,
    prereqs: ['mining'], unlocks: ['军营', '兵营', '枪兵', '显示铁'], eurekaDesc: '击杀 3 个蛮族单位', eurekaId: 'kill_3_barbs',
  },
  wheel: {
    id: 'wheel', name: '车轮', era: 'ancient', col: 1, row: 5, cost: 80,
    prereqs: ['mining', 'animal_husbandry'], unlocks: ['水磨', '重型战车', '战车射手'], eurekaDesc: '建造 1 座矿山', eurekaId: 'build_mine',
  },

  // === 古典时代 ===
  celestial_navigation: {
    id: 'celestial_navigation', name: '天文导航', era: 'classical', col: 2, row: 0, cost: 120,
    prereqs: ['sailing', 'astrology'], unlocks: ['港口', '灯塔'], eurekaDesc: '改良海洋资源', eurekaId: 'build_fishing_boat',
  },
  currency: {
    id: 'currency', name: '货币', era: 'classical', col: 2, row: 1, cost: 120,
    prereqs: ['writing'], unlocks: ['商业中心', '市场'], eurekaDesc: '建立 1 条商路', eurekaId: 'make_trade_route',
  },
  horseback_riding: {
    id: 'horseback_riding', name: '骑马', era: 'classical', col: 2, row: 2, cost: 120,
    prereqs: ['archery'], unlocks: ['骑手'], eurekaDesc: '建造 1 座牧场', eurekaId: 'build_pasture',
  },
  iron_working: {
    id: 'iron_working', name: '炼铁术', era: 'classical', col: 2, row: 3, cost: 120,
    prereqs: ['bronze_working'], unlocks: ['剑客', '罗马军团'], eurekaDesc: '建造 1 座铁矿', eurekaId: 'improve_iron',
  },
  shipbuilding: {
    id: 'shipbuilding', name: '造船术', era: 'classical', col: 2, row: 4, cost: 160,
    prereqs: ['sailing'], unlocks: ['单位浅海下水能力'], eurekaDesc: '建成 1 座港口', eurekaId: 'build_harbor',
  },

  mathematics: {
    id: 'mathematics', name: '数学', era: 'classical', col: 3, row: 1, cost: 180,
    prereqs: ['currency'], unlocks: ['佩特拉古城'], eurekaDesc: '建成 3 种不同专业区域', eurekaId: 'three_districts',
  },
  construction: {
    id: 'construction', name: '建造', era: 'classical', col: 3, row: 2, cost: 180,
    prereqs: ['masonry', 'horseback_riding'], unlocks: ['伐木场'], eurekaDesc: '建成 3 座改良设施', eurekaId: 'three_improvements',
  },
  engineering: {
    id: 'engineering', name: '工程', era: 'classical', col: 3, row: 3, cost: 180,
    prereqs: ['wheel', 'masonry'], unlocks: ['投石车', '罗马浴场'], eurekaDesc: '建成远古城墙', eurekaId: 'build_walls',
  },

  // === 中世纪 ===
  apprenticeship: {
    id: 'apprenticeship', name: '学徒制', era: 'medieval', col: 4, row: 0, cost: 260,
    prereqs: ['currency', 'horseback_riding'], unlocks: ['工业区', '工作坊', '商业行会', '披甲战士'], eurekaDesc: '建造 3 座矿山', eurekaId: 'three_mines',
  },
  machinery: {
    id: 'machinery', name: '机械', era: 'medieval', col: 4, row: 1, cost: 280,
    prereqs: ['iron_working', 'engineering'], unlocks: ['弩手', '虎蹲炮', '伐木场+1锤'], eurekaDesc: '拥有 3 个弓箭手', eurekaId: 'three_archers',
  },
  education: {
    id: 'education', name: '教育', era: 'medieval', col: 4, row: 2, cost: 300,
    prereqs: ['mathematics'], unlocks: ['大学', '牛津大学'], eurekaDesc: '建成 2 座图书馆', eurekaId: 'two_libraries',
  },
  stirrups: {
    id: 'stirrups', name: '马镫', era: 'medieval', col: 4, row: 3, cost: 300,
    prereqs: ['horseback_riding'], unlocks: ['骑士', '牧场+1粮'], eurekaDesc: '完成封建主义市政', eurekaId: 'civic_feudalism',
  },
  military_tactics: {
    id: 'military_tactics', name: '军事战术', era: 'medieval', col: 4, row: 4, cost: 280,
    prereqs: ['mathematics'], unlocks: ['长矛兵', '日本武士'], eurekaDesc: '使用枪兵击杀单位', eurekaId: 'spearman_kill',
  },
  castles: {
    id: 'castles', name: '城堡', era: 'medieval', col: 5, row: 2, cost: 340,
    prereqs: ['construction', 'engineering'], unlocks: ['中世纪城墙', '抛石机'], eurekaDesc: '6槽政体或2座城墙', eurekaId: 'six_slot_gov',
  },

  // === 文艺复兴 ===
  gunpowder: {
    id: 'gunpowder', name: '火药', era: 'renaissance', col: 6, row: 1, cost: 430,
    prereqs: ['apprenticeship', 'military_tactics'], unlocks: ['火枪手', '射石炮', '显示硝石'], eurekaDesc: '建成兵工厂', eurekaId: 'build_armory',
  },
  banking: {
    id: 'banking', name: '银行业', era: 'renaissance', col: 6, row: 2, cost: 430,
    prereqs: ['education', 'stirrups'], unlocks: ['银行', '紫禁城'], eurekaDesc: '建成 2 座市场', eurekaId: 'two_markets',
  },
  cartography: {
    id: 'cartography', name: '制图学', era: 'renaissance', col: 6, row: 3, cost: 430,
    prereqs: ['shipbuilding'], unlocks: ['单位跨越深海', '渔船+2金'], eurekaDesc: '建成 2 座港口', eurekaId: 'two_harbors',
  },

  // === 工业时代 ===
  industrialization: {
    id: 'industrialization', name: '工业化', era: 'industrial', col: 7, row: 0, cost: 560,
    prereqs: ['apprenticeship'], unlocks: ['工厂', '鲁尔山谷', '显示煤炭', '矿山+1锤'], eurekaDesc: '建成 2 座工作坊', eurekaId: 'two_workshops',
  },
  scientific_theory: {
    id: 'scientific_theory', name: '科学理论', era: 'industrial', col: 7, row: 1, cost: 580,
    prereqs: ['education', 'banking'], unlocks: ['研究实验室', '学院+25%科技'], eurekaDesc: '建成 2 座大学', eurekaId: 'two_universities',
  },
  rifling: {
    id: 'rifling', name: '膛线', era: 'industrial', col: 7, row: 2, cost: 580,
    prereqs: ['gunpowder'], unlocks: ['线列步兵', '野战加农炮'], eurekaDesc: '改良硝石资源', eurekaId: 'improve_niter',
  },
  economics: {
    id: 'economics', name: '经济学', era: 'industrial', col: 7, row: 3, cost: 580,
    prereqs: ['banking', 'cartography'], unlocks: ['证券交易所', '大本钟'], eurekaDesc: '建成 2 座银行', eurekaId: 'two_banks',
  },

  // === 现代纪元 ===
  steel: {
    id: 'steel', name: '钢铁', era: 'modern', col: 8, row: 0, cost: 720,
    prereqs: ['industrialization', 'rifling'], unlocks: ['大炮', '城市自动城防升级'], eurekaDesc: '建成 1 座工厂', eurekaId: 'build_factory',
  },
  combustion: {
    id: 'combustion', name: '内燃机', era: 'modern', col: 8, row: 1, cost: 760,
    prereqs: ['industrialization', 'rifling'], unlocks: ['坦克', '现代步兵', '显示石油'], eurekaDesc: '改良煤炭资源', eurekaId: 'improve_coal',
  },
  chemistry: {
    id: 'chemistry', name: '化学', era: 'modern', col: 8, row: 2, cost: 760,
    prereqs: ['scientific_theory', 'economics'], unlocks: ['研究实验室产出+4'], eurekaDesc: '招募任意 1 位伟人', eurekaId: 'recruit_gp',
  },
  rocketry: {
    id: 'rocketry', name: '火箭研究', era: 'modern', col: 9, row: 1, cost: 920,
    prereqs: ['steel', 'combustion', 'chemistry'], unlocks: ['宇航中心', '地球卫星/登月/火星殖民项目'], eurekaDesc: '建成 2 座研究实验室', eurekaId: 'two_labs',
  },
};

export const TECH_LIST = Object.values(TECHS);
