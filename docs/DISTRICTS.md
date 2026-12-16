# 区域选址 · 先看邻格，再看城市

按 **A** 查规则；在「生产 → 区划」选择「地图选址」。格上数字是新区域自身的相邻收益。点一格还能看到已建区域如何变化，以及市民换岗后的本城净变化。标为「另计」的是己方其他城市受益，不计入本城。预览按当前人口和政策，排队、在建的工程不提前提供加成。

## 可以实地试的三角形

选英国，曲折海岸、小图、种子 **3**、两位对手。在初始位置建都，预留紧靠市中心且相连的一格临河陆地、一格浅海。研究货币、天文导航，人口至少达到 4，确保两个专业区名额都可用。

1. 先在临河陆地建商业中心。只有市中心一个相邻区域，尚未凑成一对，只有临河 **+2 金币**。
2. 再看紧靠两者的皇家海军船坞：船坞自身是市中心 +2、两个区域 +1，合计 **+3**。商业中心也同时得到邻港 +2、两个区域 +1，原来的 **+2 变成 +5**。两个区域相邻金币合计 +8，并不代表城市净收入增加 8，原地块收益也会改变。
3. [市场](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_market/)是商业中心的建筑，不另占格。它固定 +2 金币，不跟着相邻收益翻倍。它与同城[灯塔](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_lighthouse/)不论先后，一共增加 1 条商路容量。不同城市可分别增加；易手后容量归新城主。

## 六种直接产出

以下是《风云变幻》公开百科镜像的规则对照，链接可联网核对。表格列出本版实际结算的来源。游戏运行不联网。

- **共通**：下列六类区域每相邻两个已建区域 +1 对应产出，市中心、水利设施、非专业区都算，奇观不算。每座相邻[市政广场](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_government/)另 +1，广场本身也参加区域计数。国家劳动力解锁，每国一座，包括在建和留地；城市易手时移除。
- **分别凑对**：一座矿山和一座伐木场不能凑成一对；一个雨林和一个区域也不能。相邻的市中心可同时贡献港口专属加成与区域计数。政策乘数只作用于相邻部分，建筑固定收益不翻倍。

|区域及解锁|共通规则以外，每个相邻来源的收益|相邻翻倍政策|
|---|---|---|
|[学院](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_campus/) · 写作|科技值：山脉 +1，礁石、地热裂缝各 +2，每两格雨林 +1。|自然哲学、五年计划|
|[商业中心](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_commercial_hub/) · 货币|金币：所在格临河 +2，仅一次；每座港口 +2。两者叠加。|城镇特许状、经济同盟|
|[港口](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_harbor/) · 天文导航|金币：市中心 +2，海洋资源 +1。港口须建在邻陆浅海。商业中心不会反过来给港口专属的 +2。|海军基础设施、经济同盟|
|[工业区](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_industrial_zone/) · 学徒|生产力：水渠或浴场、堤坝、运河各 +2；采石场、战略资源各 +1；每两座矿山 +1，每两座伐木场 +1。盐矿算矿山。铁资源与其矿山可分别计数。|工匠、五年计划|
|[剧院广场](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_theater/) · 戏剧和诗歌|文化：已建世界奇观、娱乐中心、水上乐园各 +2。|美学、体育传媒|
|[圣地](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_holy_site/) · 占星术|信仰值：山脉 +1，每两格树林 +1。雨林不是树林。信仰值只累计，不含宗教或信仰购买系统。|[经文](https://www.civilopedia.net/zh-CN/gathering-storm/governments/policy_scripture/)|

商业中心的临河说明在不同文本中容易误读。公开的[相邻数据表](https://civilization.fandom.com/wiki/Module%3AData/Civ6/Base/Adjacency_Values)把临河记录为是或否。本版也只检查商业中心所在格，不按六个邻格上有几处河流求和。

## 相邻配套和建筑

- [水渠](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_aqueduct/)须贴市中心，地块临河或邻山。有淡水时水源住房 5 → 7；无淡水时水源住房补到 6，其他建筑再加。相邻地热裂缝额外 +1 宜居度，多条不叠加。罗马[浴场](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_bath/)再 +2 住房、+1 宜居度。
- [堤坝](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_dam/) +3 住房、+1 宜居度。[运河](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_canal/)可供海军通行。水利设施都能帮工业区，自己不按邻格直接增加生产力。选址及限制见[水利说明](WATER.md)。
- [娱乐中心](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_entertainment_complex/)和[水上乐园](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_water_entertainment_complex/)各 +1 宜居度，同城互斥，含已留地。前者由游戏和娱乐解锁，后者由自然历史解锁，须在邻陆浅海，不能压礁石。
- 灯塔让市民工作的浅海每格 +1 食物，并提供 1 住房，沿海市中心再 +2 住房。[造船厂](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_shipyard/)固定 +1 食物，按港口实际相邻金币等额增加生产力（含翻倍），每格工作的未改良浅海另 +1 生产力。
- [石材](https://www.civilopedia.net/zh-CN/gathering-storm/resources/resource_stone/)本身 +1 生产力。采矿业解锁[采石场](https://www.civilopedia.net/zh-CN/gathering-storm/improvements/improvement_quarry/)，另 +1 生产力，火药、火箭研究、预报系统各再 +1。这些地块收益与给邻接工业区的 +1 分开计算。第一座采石场可触发砌砖的尤里卡。
- [军营](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_encampment/)须与本城市中心隔开，兵营和[兵工厂](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_armory/)另供固定生产力。[宇航中心](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_spaceport/)限平坦陆地，供太空项目使用。二者和[市中心](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_city_center/)都参加其他区域的计数，自己不靠凑对增加产出。

## 文明差异与范围

- 日本将「每两个区域 +1」替换成「每一个区域 +1」，不改变矿山和树林等来源。希腊[卫城](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_acropolis/)只建在丘陵，每个区域 +1 文化，每个市中心再 +1。
- 玛雅[天文台](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_observatory/)保留共通规则，每座种植园 +2、每两个农场 +1，替代普通学院的山、雨林、礁石、地热来源。马里[曼丁哥市场](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_suguba/)保留临河，改为每座圣地 +2，取消邻港专属加成。英国[皇家海军船坞](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_royal_navy_dockyard/)沿用港口的相邻计算。
- 本作使用三圈领地和 1、4、7、10、13 人口的专业区名额。已建、在建、排队均计入；市中心、水渠、堤坝、运河、社区、宇航中心和奇观不占名额。费用、产出底数、地形和建造限制为本地平衡，不能直接套用商业游戏的所有规则。
- 战略资源有铁，以及工业化后部分丘陵显露的煤；海洋资源有鱼。已加入保护区、社区、航空港、魅力与有限供电。暂不模拟完整资源集、自然奇观、地脉、独立湖泊与绿洲水源、忠诚度、总督及完整宗教。建筑联动、供电半径和例外见[建筑账本](BUILDINGS.md)。

开发验证：项目根目录运行 `node tests/adjacency.cjs` 与 `node tests/districts.cjs`。可用 Playwright 和 Chromium 执行 `python tests/adjacency-entry.py`；设置 `VIEW_2D=1` 测备用地图。脚本加速研究、人口和生产，分别验证真实地图上的预览和完工、市场与灯塔的先后顺序，以及隔离单项来源的人工邻域。
