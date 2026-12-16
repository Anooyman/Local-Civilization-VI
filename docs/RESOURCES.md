# 离线版《文明 VI》 v1.0 · 资源与勘探 / Resources & exploration

**想体验全部资源，请开新地图。** 旧地图不会重抽矿藏、移动城市或替换旧有资源。中英文共用同一个资源表和同一套坐标。

## 从地图上能知道什么？

- **村庄**：单位进入后触发一次探索事件。只有这类地点是“走过去领取”。
- **加成资源**：让市民在这里工作就有额外地块收益。建造者改良还能进一步增产；不会进入库存。
- **奢侈资源**：改良后接入城市供应，相同种类不会重复叠加宜居度。每种同时惠及最多四座城市。多余的份额可以考虑用来交易。
- **战略资源**：地块已经探索过，且**自己**掌握对应科技，才会显示在地图上。研究完成后不用再走过去一次；尚未探索的地区依然看不到。地图坐标和种类在开局便已决定，并非研究时才随机出现。科技树或图例中列出的发现条件不是已找到的地点。
- **改良与工作是两件事**：已接入的战略资源会自动入库，不需要专门安排一位市民；地块上的食物、生产力等则随市民工作结算。旧设施不匹配时，建造者可在发现矿藏后改建。若发现时城市中心、城区或奇观已经建在上面，则自动接入。
- **为什么研究后还没有？** 科技只让你认出这种资源，不承诺在你的边界内出现。扩大探索和领土、与其他文明交换，都是可行方向。

## 7 种战略资源

每回合数量是单个接入地块的基础供给量，不等于城市净库存变化；供电消耗、库存上限等会影响结余。下列地块收益是资源本身贡献，不含地形、改良和建筑。

|资源|发现科技|设施|基础供给/回合|地块收益|
|---|---|---|---:|---|
|马 Horses|畜牧业 Animal Husbandry|牧场|2|食物 +1、生产力 +1|
|铁 Iron|铸铜术 Bronze Working|矿山|2|科技值 +1|
|硝石 Niter|军事工程学 Military Engineering|矿山|2|食物 +1、生产力 +1|
|煤 Coal|工业化 Industrialization|矿山|3|生产力 +2|
|石油 Oil|精炼 Refining|油井|3|生产力 +3|
|铝 Aluminum|无线电 Radio|矿山|2|科技值 +1|
|铀 Uranium|联合作战 Combined Arms|矿山|3|生产力 +2|

## 28 种奢侈资源与 11 种加成资源

|改良|改良前置|奢侈资源|加成资源|
|---|---|---|---|
|农场|无| |小麦、大米、玉米|
|矿山 / 盐矿|采矿业|琥珀、钻石、玉石、水银、白银、盐|铜|
|采石场|采矿业|石膏、大理石|石材|
|种植园|灌溉|柑橘、可可、咖啡、棉花、染料、熏香、橄榄、丝绸、香料、糖、茶叶、烟草、葡萄酒|香蕉|
|营地|畜牧业|毛皮、蜂蜜、象牙、松露|鹿|
|牧场|畜牧业| |牛、羊|
|渔船|航海术|珍珠、海龟、鲸鱼|鱼、螃蟹|

**分布不是每张图固定 46 种。** 例如香蕉需要雨林，海龟需要近岸礁石。小地图、特定地形或资源被其他地点占用时，某些资源可能缺席。首都附近保留扩张通道以及沿海城市的空港址。

## 本地适配与存档

本作使用自有六角地图、随机算法与简化地形。草原兼作平原，丘陵不再按基础土壤细分；此版只生成陆地石油和陆地琥珀。盐矿是本作的独立设施名称。改良加成、区域分布、奢侈品库存与四回合供应周期沿用本地经济节奏，并非对其他游戏全套规则或内容的复刻。这里列的是地图上自然生成的资源，不含商人礼物、城邦特产、剧情或特殊模式物品。

旧地图仍由旧种子推导煤层，并保留旧键的铁、盐、丝绸、石材和鱼，不会在导入时凭空重新分配。旧图的铁、煤也受科技门槛约束。新图有单独的资源随机数流，不改地形、河道、村庄、开拓路线和文明出生位置。

**English.** Start a new map to use the full 46-resource pool. Reveal requires both exploration and your own technology. Improved strategic and luxury sources supply your empire automatically; tile yields still require a working citizen. Only villages give a one-time reward on entry. Deposits are placed at game creation, not rolled at discovery. Older maps keep their original deposits. This local adaptation uses land oil and land amber only, simplified terrain, independent regional placement, and its own production and luxury accounting.

## 核对依据与自测

- [消耗性资源与科技揭示](https://www.civilopedia.net/en-US/gathering-storm/concepts/consumeable_resources/)、[资源类别](https://www.civilopedia.net/en-US/gathering-storm/concepts/world_2/)：规则参考。
- 分项核对：[马](https://www.civilopedia.net/en-US/gathering-storm/resources/resource_horses/)、[铁](https://www.civilopedia.net/en-US/gathering-storm/resources/resource_iron/)、[硝石](https://www.civilopedia.net/en-US/gathering-storm/resources/resource_niter/)、[煤](https://www.civilopedia.net/en-US/gathering-storm/resources/resource_coal/)、[石油](https://www.civilopedia.net/en-US/gathering-storm/resources/resource_oil/)、[铝](https://www.civilopedia.net/en-US/gathering-storm/resources/resource_aluminum/)、[铀](https://www.civilopedia.net/en-US/gathering-storm/resources/resource_uranium/)。
- 地块收益、设施与生境可交叉查阅[资源汇总](https://civilization.fandom.com/wiki/List_of_resources_in_Civ6)，包括扩展的蜂蜜与玉米。上述为外部参考资料，不是运行依赖。
- 在项目根目录运行 `node tests/resources.cjs`；加 `--full` 扩至 400 张地图。验证地图清单、种子复现、双语分布、出生点、揭示门槛、存档合法性和旧煤层兼容性。
