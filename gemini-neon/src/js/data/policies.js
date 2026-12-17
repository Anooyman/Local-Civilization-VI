// 《文明6》8大政体 (至现代三大意识形态) 与 28张四色政策卡

export const GOVERNMENTS = {
  chiefdom: {
    id: 'chiefdom', name: '酋邦', civicReq: null,
    slots: { military: 1, economic: 1, diplomatic: 0, wildcard: 0 },
    bonusDesc: '初始政体，无额外加成。', effects: {},
  },
  autocracy: {
    id: 'autocracy', name: '独裁', civicReq: 'political_philosophy',
    slots: { military: 2, economic: 1, diplomatic: 0, wildcard: 1 },
    bonusDesc: '首都全产出 +1；建造奇观 +10% 生产力。',
    effects: { capitalAllYield: 1, wonderProdPct: 0.10 },
  },
  oligarchy: {
    id: 'oligarchy', name: '寡头政治', civicReq: 'political_philosophy',
    slots: { military: 1, economic: 1, diplomatic: 1, wildcard: 1 },
    bonusDesc: '所有近战/抗骑兵单位 +4 战斗力；战斗经验 +20%。',
    effects: { meleeCombatBonus: 4, xpPct: 0.20 },
  },
  classical_republic: {
    id: 'classical_republic', name: '古典共和', civicReq: 'political_philosophy',
    slots: { military: 0, economic: 2, diplomatic: 1, wildcard: 1 },
    bonusDesc: '拥有区域的城市 +1 住房、+1 宜居度；伟人点数 +20%。',
    effects: { districtCityHousing: 1, districtCityAmenity: 1, gpMult: 0.20 },
  },
  monarchy: {
    id: 'monarchy', name: '君主制', civicReq: 'divine_right',
    slots: { military: 3, economic: 1, diplomatic: 1, wildcard: 1 },
    bonusDesc: '每级城墙 +1 住房与 +2 信仰；城邦影响力加速。',
    effects: { wallHousing: 1, wallFaith: 2 },
  },
  merchant_republic: {
    id: 'merchant_republic', name: '商业共和', civicReq: 'exploration',
    slots: { military: 1, economic: 2, diplomatic: 1, wildcard: 2 },
    bonusDesc: '商路容量 +2；金币购买折扣 15%；有区域的城市 +10% 生产力。',
    effects: { extraTradeRoutes: 2, goldDiscount: 0.15, districtProdPct: 0.10 },
  },
  democracy: {
    id: 'democracy', name: '民主制', civicReq: 'ideology',
    slots: { military: 1, economic: 3, diplomatic: 2, wildcard: 2 },
    bonusDesc: '【现代政体】金币购买折扣 25%；所有拥有区域的城市 +2 食物、+2 生产力；伟人点数 +30%！',
    effects: { goldDiscount: 0.25, districtFood: 2, districtProdFlat: 2, gpMult: 0.30 },
  },
  communism: {
    id: 'communism', name: '共产主义', civicReq: 'ideology',
    slots: { military: 3, economic: 3, diplomatic: 1, wildcard: 1 },
    bonusDesc: '【现代政体】全国所有城市 +15% 生产力、+10% 科技值，全军防御 +4！',
    effects: { empireProdPct: 0.15, empireSciPct: 0.10, meleeCombatBonus: 4 },
  },
  fascism: {
    id: 'fascism', name: '法西斯主义', civicReq: 'ideology',
    slots: { military: 4, economic: 1, diplomatic: 1, wildcard: 2 },
    bonusDesc: '【现代政体】所有战斗单位 +5 战斗力；生产军事单位 +40% 生产力！',
    effects: { allCombatBonus: 5, allUnitProdPct: 0.40 },
  },
};

export const POLICIES = {
  // === 军事卡 (red) ===
  discipline: {
    id: 'discipline', name: '纪律', type: 'military', civicReq: 'code_of_laws',
    desc: '与蛮族战斗时 +5 战斗力。', effect: { vsBarbCS: 5 },
  },
  survey: {
    id: 'survey', name: '测量', type: 'military', civicReq: 'code_of_laws',
    desc: '侦察单位经验值翻倍 (+100%)。', effect: { reconXpMult: 2 },
  },
  agoge: {
    id: 'agoge', name: '斯巴达教育', type: 'military', civicReq: 'craftsmanship',
    desc: '生产陆地近战/远程/抗骑兵单位 +50% 生产力。', effect: { landUnitProdPct: 0.50 },
  },
  conscription: {
    id: 'conscription', name: '征兵', type: 'military', civicReq: 'state_workforce',
    desc: '所有单位维护费 -1 金币。', effect: { unitMaintReduction: 1 },
  },
  maneuver: {
    id: 'maneuver', name: '演习', type: 'military', civicReq: 'military_tradition',
    desc: '生产轻/重骑兵及坦克 +50% 生产力。', effect: { cavUnitProdPct: 0.50 },
  },
  limes: {
    id: 'limes', name: '壁垒', type: 'military', civicReq: 'defensive_tactics',
    desc: '建造城墙 +100% 生产力。', effect: { wallProdPct: 1.0 },
  },
  raid: {
    id: 'raid', name: '突袭', type: 'military', civicReq: 'military_training',
    desc: '攻城与近战单位攻城时 +5 战斗力。', effect: { vsCityCS: 5 },
  },
  chivalry: {
    id: 'chivalry', name: '骑士精神', type: 'military', civicReq: 'divine_right',
    desc: '生产中世纪及以上军事单位 +50% 生产力。', effect: { medievalUnitProdPct: 0.50 },
  },
  national_defense: {
    id: 'national_defense', name: '全民皆兵', type: 'military', civicReq: 'nationalism',
    desc: '所有战斗单位 +5 战斗力！', effect: { allCombatCS: 5 },
  },

  // === 经济卡 (yellow) ===
  urban_planning: {
    id: 'urban_planning', name: '城市规划', type: 'economic', civicReq: 'code_of_laws',
    desc: '所有城市 +1 生产力。', effect: { cityProd: 1 },
  },
  god_king: {
    id: 'god_king', name: '君主崇拜', type: 'economic', civicReq: 'code_of_laws',
    desc: '首都 +1 信仰值、+1 金币。', effect: { capitalFaith: 1, capitalGold: 1 },
  },
  ilkum: {
    id: 'ilkum', name: '伊尔库姆', type: 'economic', civicReq: 'craftsmanship',
    desc: '生产建造者 +30% 生产力。', effect: { builderProdPct: 0.30 },
  },
  colonization: {
    id: 'colonization', name: '殖民', type: 'economic', civicReq: 'early_empire',
    desc: '生产开拓者 +50% 生产力。', effect: { settlerProdPct: 0.50 },
  },
  corvee: {
    id: 'corvee', name: '徭役', type: 'economic', civicReq: 'state_workforce',
    desc: '建造世界奇观 +15% 生产力。', effect: { wonderProdPct: 0.15 },
  },
  caravansaries: {
    id: 'caravansaries', name: '商队旅馆', type: 'economic', civicReq: 'foreign_trade',
    desc: '所有商路 +2 金币。', effect: { tradeGold: 2 },
  },
  natural_philosophy: {
    id: 'natural_philosophy', name: '自然哲学', type: 'economic', civicReq: 'recorded_history',
    desc: '学院区域相邻加成翻倍 (+100%)。', effect: { doubleCampusAdj: true },
  },
  serfdom: {
    id: 'serfdom', name: '农奴制', type: 'economic', civicReq: 'feudalism',
    desc: '新训练的建造者额外 +2 次使用次数！', effect: { extraBuilderCharges: 2 },
  },
  town_charters: {
    id: 'town_charters', name: '城镇特许状', type: 'economic', civicReq: 'guilds',
    desc: '商业中心相邻加成翻倍 (+100%)。', effect: { doubleCommercialAdj: true },
  },
  craftsmen: {
    id: 'craftsmen', name: '工匠', type: 'economic', civicReq: 'guilds',
    desc: '工业区/商业行会相邻加成翻倍 (+100%)。', effect: { doubleIndustrialAdj: true },
  },
  meritocracy: {
    id: 'meritocracy', name: '精英政治', type: 'economic', civicReq: 'civil_service',
    desc: '每座专业区域为所在城市 +1 文化值。', effect: { culturePerDistrict: 1 },
  },
  colonial_taxes: {
    id: 'colonial_taxes', name: '殖民税收', type: 'economic', civicReq: 'exploration',
    desc: '非首都城市 +25% 金币与 +10% 生产力。', effect: { nonCapGoldPct: 0.25, nonCapProdPct: 0.10 },
  },
  rationalism: {
    id: 'rationalism', name: '理性主义', type: 'economic', civicReq: 'humanism',
    desc: '所有学院建筑（图书馆/大学/实验室）科技产出 +50%！', effect: { campusBuildingPct: 0.50 },
  },
  free_market: {
    id: 'free_market', name: '自由市场', type: 'economic', civicReq: 'enlightenment',
    desc: '所有商业中心建筑金币产出 +50%，全国每回合 +8 金币。', effect: { empireGold: 8 },
  },

  // === 外交卡 (green) ===
  charismatic_leader: {
    id: 'charismatic_leader', name: '魅力领袖', type: 'diplomatic', civicReq: 'political_philosophy',
    desc: '所有城市 +1 宜居度；每回合城邦影响力点数 +2。', effect: { cityAmenity: 1, envoyPts: 2 },
  },
  diplomatic_league: {
    id: 'diplomatic_league', name: '外交联盟', type: 'diplomatic', civicReq: 'political_philosophy',
    desc: '全国每回合 +2 文化、+2 金币、+1 城邦影响力。', effect: { empireCulture: 2, empireGold: 2, envoyPts: 1 },
  },

  // === 通配符卡 (purple) ===
  revelation: {
    id: 'revelation', name: '启示', type: 'wildcard', civicReq: 'mysticism',
    desc: '全国每回合 +2 信仰值、+1 科技值。', effect: { empireFaith: 2, empireScience: 1 },
  },
  inspiration_card: {
    id: 'inspiration_card', name: '科学灵感', type: 'wildcard', civicReq: 'recorded_history',
    desc: '每座学院额外 +2 科技与 +2 大科学家点数。', effect: { sciencePerCampus: 2, gsBonus: 2 },
  },
  integrated_space_cell: {
    id: 'integrated_space_cell', name: '太空竞赛', type: 'wildcard', civicReq: 'ideology',
    desc: '建造宇航中心及太空竞赛项目时 +30% 生产力！', effect: { spaceProdPct: 0.30 },
  },
};

export const POLICY_LIST = Object.values(POLICIES);
export const GOV_LIST = Object.values(GOVERNMENTS);
