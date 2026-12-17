// 《文明6》万神殿、城邦(使者/宗主国)、伟人招募池、航天竞赛项目

export const PANTHEONS = {
  religious_settlements: {
    id: 'religious_settlements', name: '宗教移民', icon: '🚩',
    desc: '立即在首都免费获得 1 名开拓者，所有城市边界扩张速度 +15%！',
  },
  fertility_rites: {
    id: 'fertility_rites', name: '丰产仪式', icon: '🌾',
    desc: '立即在首都获得 1 名建造者，所有城市人口成长速度 +15%！',
  },
  god_of_the_forge: {
    id: 'god_of_the_forge', name: '锻造之神', icon: '⚒️',
    desc: '生产远古和古典军事单位 +25% 生产力！',
  },
  dance_of_the_aurora: {
    id: 'dance_of_the_aurora', name: '极光之舞', icon: '❄️',
    desc: '圣地从每个相邻冻土地块获得 +1 信仰相邻加成；全国每回合 +2 信仰。',
  },
  desert_folklore: {
    id: 'desert_folklore', name: '沙漠民俗', icon: '🏜️',
    desc: '圣地从每个相邻沙漠地块获得 +1 信仰相邻加成；沙漠地块 +1 信仰。',
  },
  god_of_the_sea: {
    id: 'god_of_the_sea', name: '大海之神', icon: '⚓',
    desc: '所有渔船改良设施额外 +1 生产力、+1 食物！',
  },
};

export const CITY_STATES = [
  {
    id: 'geneva', name: '日内瓦', type: 'scientific', icon: '🔬', color: '#0284c7',
    envoy1: '首都 +2 科技值',
    envoy3: '每座学院 +2 科技值',
    envoy6: '每座学院再 +2 科技值',
    suzerainDesc: '【宗主国特权】未处于与主要文明交战状态时，全国科技值 +15%！',
  },
  {
    id: 'zanzibar', name: '桑给巴尔', type: 'trade', icon: '💰', color: '#ca8a04',
    envoy1: '首都 +4 金币',
    envoy3: '每座商业中心 +4 金币',
    envoy6: '每座商业中心再 +4 金币',
    suzerainDesc: '【宗主国特权】独享肉桂与丁香奢侈品，全国所有城市永久 +2 宜居度！',
  },
  {
    id: 'hongkong', name: '香港', type: 'industrial', icon: '⚙️', color: '#ea580c',
    envoy1: '首都 +2 生产力',
    envoy3: '每座工业区 +2 生产力',
    envoy6: '每座工业区再 +2 生产力',
    suzerainDesc: '【宗主国特权】全国建造城市项目与太空竞赛项目 +20% 生产力！',
  },
  {
    id: 'carthage', name: '迦太基', type: 'militaristic', icon: '⚔️', color: '#dc2626',
    envoy1: '首都训练单位 +2 生产力',
    envoy3: '每座军营训练单位 +2 生产力',
    envoy6: '全国所有城市 +1 生产力',
    suzerainDesc: '【宗主国特权】每建成 1 座军营额外提供 +1 商路容量，军事单位 +3 战斗力！',
  },
  {
    id: 'bologna', name: '博洛尼亚', type: 'scientific', icon: '🎓', color: '#38bdf8',
    envoy1: '首都 +2 科技值',
    envoy3: '每座学院 +2 科技值',
    envoy6: '每座剧院广场 +2 文化值',
    suzerainDesc: '【宗主国特权】所有已建成建筑的区域额外 +2 对应伟人点数！',
  },
  {
    id: 'auckland', name: '奥克兰', type: 'industrial', icon: '⚓', color: '#14b8a6',
    envoy1: '首都 +2 生产力',
    envoy3: '每座工业区/港口 +2 生产力',
    envoy6: '每座工业区/港口再 +2 生产力',
    suzerainDesc: '【宗主国特权】全国所有浅海地块额外 +1 生产力（工业时代后再 +1）！',
  },
];

export const GREAT_PEOPLE_POOL = [
  // 大科学家
  {
    id: 'hypatia', type: 'scientist', name: '希帕提娅', era: 'classical', cost: 60, icon: '🔭',
    desc: '立即为首都免费建成图书馆，且全国所有图书馆额外 +1 科技！',
    effect: { freeBuilding: 'library', globalLibSci: 1 },
  },
  {
    id: 'newton', type: 'scientist', name: '艾萨克·牛顿', era: 'renaissance', cost: 130, icon: '🍎',
    desc: '立即免费建造图书馆与大学，全国所有大学额外 +2 科技值！',
    effect: { freeBuilding: 'university', globalUniSci: 2 },
  },
  {
    id: 'einstein', type: 'scientist', name: '阿尔伯特·爱因斯坦', era: 'modern', cost: 240, icon: '⚛️',
    desc: '触发 2 项随机现代科技尤里卡，全国研究实验室额外 +4 科技！',
    effect: { randomEurekas: 2, globalLabSci: 4 },
  },
  // 大工程师
  {
    id: 'imhotep', type: 'engineer', name: '伊姆霍特普', era: 'classical', cost: 60, icon: '📐',
    desc: '立即为当前城市在建项目（含奇观）注入 +220 生产力！',
    effect: { instantProd: 220 },
  },
  {
    id: 'davinci', type: 'engineer', name: '列奥纳多·达·芬奇', era: 'renaissance', cost: 130, icon: '⚙️',
    desc: '立即触发 1 项现代科技尤里卡，且全国所有工作坊额外 +3 文化！',
    effect: { randomEurekas: 1, globalWorkshopCulture: 3 },
  },
  {
    id: 'sagan', type: 'engineer', name: '卡尔·萨根', era: 'modern', cost: 240, icon: '🚀',
    desc: '立即为太空竞赛项目注入 +600 生产力！',
    effect: { instantProd: 600 },
  },
  // 大商业家
  {
    id: 'marco_polo', type: 'merchant', name: '马可·波罗', era: 'medieval', cost: 80, icon: '🧭',
    desc: '立即获得 250 金币、+1 商路容量并赠送 1 名免费商人！',
    effect: { gold: 250, extraTradeCap: 1, freeUnit: 'trader' },
  },
  {
    id: 'adam_smith', type: 'merchant', name: '亚当·斯密', era: 'industrial', cost: 180, icon: '🏦',
    desc: '立即获得 500 金币，且永久为帝国增加 +1 个经济政策槽位！',
    effect: { gold: 500, extraEconSlot: 1 },
  },
  // 大将军
  {
    id: 'sun_tzu', type: 'general', name: '孙子', era: 'classical', cost: 60, icon: '📜',
    desc: '《孙子兵法》：全国所有战斗单位永久 +4 战斗力，并立即获得 100 文化！',
    effect: { permanentCS: 4, instantCulture: 100 },
  },
  {
    id: 'napoleon', type: 'general', name: '拿破仑', era: 'industrial', cost: 180, icon: '🎖️',
    desc: '全国所有战斗单位永久 +5 战斗力、+1 移动力！',
    effect: { permanentCS: 5, extraUnitMp: 1 },
  },
];

export const SPACE_PROJECTS = [
  {
    id: 'earth_satellite', name: '发射地球卫星', icon: '🛰️', cost: 360, prereq: null,
    desc: '科技胜利第 1 阶段：揭开全地图所有迷雾！',
  },
  {
    id: 'moon_landing', name: '实施载人登月', icon: '🌕', cost: 480, prereq: 'earth_satellite',
    desc: '科技胜利第 2 阶段：立即获得等同于 5 倍每回合科技值的巨额文化！',
  },
  {
    id: 'mars_colony', name: '建立火星殖民地', icon: '🚀', cost: 620, prereq: 'moon_landing',
    desc: '科技胜利最终阶段：完成后立即赢得【科技胜利】！',
  },
];
