# 区域与建筑：怎样读选址和城市收入

开局后按 **A → 区域与建筑**。查「工业区」可看它从哪些格得产能；查「工厂」看效果能送到哪些城。选「我方可用」会排除未实现的项目和别国专属替代。未解锁不等于不可用，点建造条件查看当前还缺什么。

**对照范围**：以《风云变幻》规则集为基础，另标明附加包与秘密结社条目。按公开[区域索引](https://www.civilopedia.net/zh-CN/gathering-storm/districts/intro/)和[建筑索引](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/intro/)逐条整理。来源是游戏百科的公开镜像，不是官方授权或游戏文件。本作采用独立结算、制作成本与地图；参考数值不是本局承诺。

- **35 个区域条目**：19 个非特色区域（含市中心、外交区和保护区）与 16 个特色替代。17 种可自行选址，市中心随建城出现；外交区仅供对照。另有浴场、天文台、卫城、皇家海军船坞、曼丁哥市场五种特色替代有实际效果，不能与原区重复建设。
- **85 个建筑条目**中，45 条有部分本地效果，包括日本电子厂、挪威木板教堂、蒙古斡耳朵，合并替代后共 42 个建造键。尚未接入的项目只做资料对照。建筑数不含世界奇观、改良设施或项目。
- 索引位于 [game/rules.js](../game/rules.js)。对象 GS12 的 districts、buildings 每行有独立来源 source。参考字段：科技与市政 unlock、必需建筑 prerequisites（requireAny 表示任选其一）、互斥 excludes、替代 variantOf、专属 exclusiveTo、放置 placement、相邻 adjacency、对邻格魅力 appealRadius1、贸易与专家、辐射 regional、供电 supply / powerDemand / poweredExtra。实际关联看 key、status、notes。部分接入不代表整行属性全部生效。

## 一块地要看三笔账

1. **本区相邻**。连续六个邻格，同一格能同时满足专项和普通区域条件；每两格给 1 点的规则分别取整，不能拿一座矿山和一座伐木场凑一对。政策只翻倍相邻部分。市中心及市政广场都计作区域，广场对相邻产出型区域再加 1。日本的一般区域邻接改为每格 1；挪威木板教堂给本城圣地每个邻接树林额外 1 信仰，保留原来的每二格收益。
2. **本城净变化**。选址会占用原地格，改变市民分工、邻近区域收益和住房。保护区先预测收纳的相邻三环内中立格，再按扩张后的工作范围计算。预览按眼下版图和政策，施工期间对手扩张、产能和人口变化会影响完工结果。
3. **其他城市**。从已建成区域格到己方市中心量六角格距离，恰好等于半径仍计入。同一类选更高有效值，不能连收两份；不同组可以共存。地块收益、转化和本地特性不随辐射复制。

| 来源 | 本地联动 | 周边城市 |
|---|---|---|
| [市场](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_market/)与灯塔 | 每城共享一条商路额度，先后不限。造船厂另按港口相邻金币加产能 | 无 |
| [工厂](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_factory/)与电子厂 | 判断发出增益的城市是否有电。日本本地文化另计 | 6 格内同组一次：3 产能，供电时普通厂再加 3、电子厂再加 5 |
| [燃煤发电厂](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_coal_power_plant/) | 只给本城再加一次工业区实际相邻产能 | 电力可供 6 格，1 煤转 4 电；非产能辐射。水电站坝只给本城 6 电 |
| [动物园](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_zoo/)与体育场 | 雨林的科技留在动物园本城 | 各覆盖 6 格，各 +1 宜居度；体育场供电再 +2 |
| [水族馆](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_aquarium/)与水上运动中心 | 礁石及浅海资源的科技留在水族馆本城 | 各覆盖 9 格，各 +1 宜居度；水上运动中心供电再 +2 |

[燃油发电厂](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_fossil_fuel_power_plant/)和[核电站](https://www.civilopedia.net/zh-CN/gathering-storm/buildings/building_power_plant/)的产出覆盖 6 格、共享发电厂组。每城只取一份发电厂加成，燃煤厂只参与本城比较。详见[发电厂与燃料结算](BUILDINGS.md)。

## 新区域

[社区和魅力](https://www.civilopedia.net/zh-CN/gathering-storm/concepts/cities_11/)：本格沿河加 1。相邻树林、山、海岸、世界奇观、圣地、剧院、娱乐中心、水上乐园、堤坝、运河、保护区分别加 1；雨林、泛滥平原、矿山、采石场、工业区、军营、航空港、宇航中心分别减 1。按本地图存在的地貌结算。选址时查看「魅力」及具体来源。

| 魅力 | ≤−4 | −3 至 −2 | −1 至 1 | 2 至 3 | ≥4 |
|---|---:|---:|---:|---:|---:|
| 社区住房 | 2 | 3 | 4 | 5 | 6 |
| 保护区住房 | 0 | 0 | 1 | 2 | 3 |

- **社区**：城市化解锁，不占专业名额。本版每城限一座；食品市场、购物商场二选一。
- **[保护区](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_preserve/)**：越南与忽必烈包扩展。神秘主义解锁，占名额，不邻市中心。仅收纳本城三环内、尚未归属且没有村庄的相邻格。古树林与避难所奖励市民实际工作的相邻未改良陆地。迷人格各给 1 食物与信仰、1 科技与金币；惊艳格改为食物、信仰、文化各 2 和科技、金币、产能各 2。两栋全建且条件达标才有六项。本版先古树林再避难所，参考百科对避难所没有这一前置。
- **航空港**：飞行解锁，占名额，限平地。可建机库、机场获取生产力，没有空战、运输系统。
- **[外交区](https://www.civilopedia.net/zh-CN/gathering-storm/districts/district_diplomatic_quarter/)**：埃塞俄比亚包扩展。邻市中心使者、反间谍及影响力依赖未实现系统，因此不开放。

其他边界：未实现伟人点数、巨作槽、专家配置、区域逐项贸易收益、忠诚度、外交使者、完整宗教、旅游、气候灾害、全量政体建筑和全部特色文明。没有自然奇观与秘密结社地脉。部分资源、维护费、建造价格和城市人口规则经过简化。图鉴的数字供比较，不把它们当作隐藏加成。

开发复核：项目目录运行 `node tests/catalog.cjs`。Playwright 配合 Chromium 运行 `python tests/catalog-entry.py`，设 `VIEW_2D=1` 测备用地图。脚本从本地入口开启游戏，加速人口、研究、生产，检查选址、收地、住房、读档；不是对所有组合的完整对局实测。
