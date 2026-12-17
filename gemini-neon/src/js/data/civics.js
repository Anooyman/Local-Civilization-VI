// 《文明6》6大时代 22项市政与鼓舞(Inspiration)

export const CIVICS = {
  code_of_laws: {
    id: 'code_of_laws', name: '法典', era: 'ancient', col: 0, row: 1, cost: 20,
    prereqs: [], unlocks: ['酋邦', '纪律', '测量', '城市规划', '君主崇拜'], inspDesc: '基础市政',
  },
  craftsmanship: {
    id: 'craftsmanship', name: '技艺', era: 'ancient', col: 1, row: 0, cost: 40,
    prereqs: ['code_of_laws'], unlocks: ['斯巴达教育', '伊尔库姆'], inspDesc: '改良 3 个地块', inspId: 'improve_3_tiles',
  },
  foreign_trade: {
    id: 'foreign_trade', name: '对外贸易', era: 'ancient', col: 1, row: 2, cost: 40,
    prereqs: ['code_of_laws'], unlocks: ['商人', '商队旅馆'], inspDesc: '探索 25 个地块', inspId: 'explore_25_tiles',
  },
  military_tradition: {
    id: 'military_tradition', name: '军事传统', era: 'ancient', col: 2, row: 0, cost: 50,
    prereqs: ['craftsmanship'], unlocks: ['启用夹击与支援', '演习'], inspDesc: '清除 1 座蛮族营地', inspId: 'clear_barb_camp',
  },
  state_workforce: {
    id: 'state_workforce', name: '国家劳动力', era: 'ancient', col: 2, row: 1, cost: 70,
    prereqs: ['craftsmanship'], unlocks: ['徭役', '征兵'], inspDesc: '建成任意专业区域', inspId: 'build_any_district',
  },
  early_empire: {
    id: 'early_empire', name: '早期帝国', era: 'ancient', col: 2, row: 2, cost: 70,
    prereqs: ['foreign_trade'], unlocks: ['殖民(+50%开拓者)', '开放边界'], inspDesc: '全国人口达 6', inspId: 'pop_6',
  },
  mysticism: {
    id: 'mysticism', name: '神秘主义', era: 'ancient', col: 2, row: 3, cost: 55,
    prereqs: ['foreign_trade'], unlocks: ['启示', '+1 城邦使者'], inspDesc: '建立圣地或获得25信仰', inspId: 'faith_25',
  },

  // === 古典时代 ===
  games_recreation: {
    id: 'games_recreation', name: '游戏与娱乐', era: 'classical', col: 3, row: 0, cost: 110,
    prereqs: ['state_workforce'], unlocks: ['娱乐中心', '竞技场', '斗兽场'], inspDesc: '研发建造科技', inspId: 'tech_construction',
  },
  political_philosophy: {
    id: 'political_philosophy', name: '政治哲学', era: 'classical', col: 3, row: 1, cost: 120,
    prereqs: ['state_workforce', 'early_empire'], unlocks: ['独裁', '寡头', '古典共和', '魅力领袖'], inspDesc: '遇见 2 个文明', inspId: 'meet_2_civs',
  },
  drama_poetry: {
    id: 'drama_poetry', name: '戏剧与诗歌', era: 'classical', col: 3, row: 2, cost: 110,
    prereqs: ['early_empire'], unlocks: ['剧院广场', '卫城', '古罗马剧场', '大图书馆'], inspDesc: '建成 1 座奇观', inspId: 'build_wonder',
  },
  military_training: {
    id: 'military_training', name: '军事训练', era: 'classical', col: 4, row: 0, cost: 150,
    prereqs: ['military_tradition', 'games_recreation'], unlocks: ['突袭', '+1 城邦使者'], inspDesc: '建成 1 座军营', inspId: 'build_encampment',
  },
  defensive_tactics: {
    id: 'defensive_tactics', name: '防御战术', era: 'classical', col: 4, row: 1, cost: 165,
    prereqs: ['political_philosophy'], unlocks: ['壁垒(城墙+100%)'], inspDesc: '处于战争状态', inspId: 'be_at_war',
  },
  recorded_history: {
    id: 'recorded_history', name: '历史记录', era: 'classical', col: 4, row: 2, cost: 165,
    prereqs: ['political_philosophy', 'drama_poetry'], unlocks: ['自然哲学(学院翻倍)', '科学灵感'], inspDesc: '建成 2 座学院', inspId: 'two_campuses',
  },

  // === 中世纪 ===
  feudalism: {
    id: 'feudalism', name: '封建主义', era: 'medieval', col: 5, row: 0, cost: 250,
    prereqs: ['defensive_tactics'], unlocks: ['农奴制(建造者+2次)', '农场三角加成'], inspDesc: '建造 6 座农场', inspId: 'six_farms',
  },
  civil_service: {
    id: 'civil_service', name: '行政部门', era: 'medieval', col: 5, row: 1, cost: 260,
    prereqs: ['defensive_tactics', 'recorded_history'], unlocks: ['精英政治', '+1 城邦使者'], inspDesc: '拥有 10 人口城市', inspId: 'city_pop_10',
  },
  guilds: {
    id: 'guilds', name: '公会', era: 'medieval', col: 5, row: 2, cost: 280,
    prereqs: ['feudalism', 'civil_service'], unlocks: ['城镇特许状', '工匠'], inspDesc: '建成 2 座市场', inspId: 'two_markets_civic',
  },
  divine_right: {
    id: 'divine_right', name: '君权神授', era: 'medieval', col: 6, row: 0, cost: 340,
    prereqs: ['civil_service'], unlocks: ['君主制', '骑士精神'], inspDesc: '建成 2 座神祠/寺庙', inspId: 'two_temples',
  },

  // === 文艺复兴 ===
  exploration: {
    id: 'exploration', name: '探索', era: 'renaissance', col: 7, row: 0, cost: 430,
    prereqs: ['guilds', 'divine_right'], unlocks: ['商业共和', '殖民税收'], inspDesc: '拥有 4 座城市', inspId: 'four_cities',
  },
  humanism: {
    id: 'humanism', name: '人文主义', era: 'renaissance', col: 7, row: 1, cost: 460,
    prereqs: ['guilds'], unlocks: ['考古博物馆', '理性主义(学院+50%)'], inspDesc: '建成 2 座剧院广场', inspId: 'two_theaters',
  },

  // === 工业时代 ===
  enlightenment: {
    id: 'enlightenment', name: '启蒙运动', era: 'industrial', col: 8, row: 1, cost: 600,
    prereqs: ['exploration', 'humanism'], unlocks: ['自由市场', '航天竞赛先驱(+15%宇航)', '+2 城邦使者'], inspDesc: '招募 2 位伟人', inspId: 'two_gps',
  },
  nationalism: {
    id: 'nationalism', name: '民族主义', era: 'industrial', col: 8, row: 2, cost: 600,
    prereqs: ['humanism'], unlocks: ['全民皆兵(+5全军战力)', '军备动员'], inspDesc: '处于战争或拥有6支部队', inspId: 'six_units',
  },

  // === 现代纪元 ===
  ideology: {
    id: 'ideology', name: '现代意识形态', era: 'modern', col: 9, row: 1, cost: 820,
    prereqs: ['enlightenment', 'nationalism'], unlocks: ['民主制', '共产主义', '法西斯主义', '太空竞赛(+25%项目)'], inspDesc: '建成 1 座工厂或大学', inspId: 'modern_ready',
  },
};

export const CIVIC_LIST = Object.values(CIVICS);
