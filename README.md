# 离线版《文明 VI》

**简体中文**　|　[English](README.en.md)　·　[下载 ZIP](https://github.com/Anooyman/Local-Civilization-VI/archive/refs/heads/main.zip)　·　[上手](#play)　·　[技术架构](#architecture)　·　[60 局实测](#benchmark)

首版 v1.0 · 单人回合制 4X 策略游戏 · 非官方项目

如果你只能用自然语言提需求，不亲手改游戏代码，能做出一款值得点「下一回合」的策略游戏吗？这个项目记录了我和 Dot 的一次尝试。建都、探图、安排研究、给城市排生产，再和电脑对手竞争。解压后用桌面浏览器打开，全程离线。

![罗马沿海开局，写实地貌视图](docs/screenshots/rome-zh.png)

> 这是受《文明 VI》启发、独立实现的浏览器游戏。玩法有取舍，与官方开发商和发行商无隶属或授权关系。无需原版客户端，不能与原版联机。

<a id="play"></a>

## 五分钟开一局

1. [下载完整项目](https://github.com/Anooyman/Local-Civilization-VI/archive/refs/heads/main.zip)，解压到本地，也可以用下方命令克隆。
2. 在根目录双击 **[index.html](index.html)**，用桌面版 Chrome 或 Edge 打开。保留同目录下的文件夹。无需安装 Node.js、Python 或启动服务器。
3. 初次体验建议选 **罗马 / 丰饶大陆 / 小图 / 已有首都 / 两位对手**。想复现本文测试的地形，可填种子 1，难度选简单，速度选「联机速度」。这只是节奏选项，游戏仍然是单人模式。
4. 点城市名选择生产，按 **T** 安排科技，按 **V** 安排市政。按 **Enter** 逐项处理待办，再用 **Shift + Enter** 结束回合。想自己选首都位置，开局改选「远古开拓」。
5. 右上角地球按钮可以切换中英文。语言切换会重载页面，请先确认正在编辑的选择。

```sh
git clone https://github.com/Anooyman/Local-Civilization-VI.git
cd Local-Civilization-VI
```

### 三个值得试的决定

| 你想做什么 | 试一试 | 观察什么 |
| --- | --- | --- |
| 尽快完成第一项生产 | 完成「法典」，在经济槽装上「城市规划」，再换成「君主崇拜」 | 看产能、金币、信仰和完工时间如何变化 |
| 选一块有用的海岸 | 按 A 查相邻规则，在城市区划里预览港口 | 对照新港口收益、相邻商业中心变化和全城净增量 |
| 让多座城市共享工业区 | 把工厂放在两座友方城市之间，查看建筑账本 | 距工厂 6 格和 7 格的城市可能有完全不同的产能，重复覆盖也不会简单相加 |

![港口选址界面，同时显示相邻加成和全城收益](docs/screenshots/harbor-preview.png)

## 首版能玩到哪里

| 系统 | 已实现 | 边界 |
| --- | --- | --- |
| 地图 | 12 个文明，5 类地图，4 种尺寸，4 种 3D 画风和 2D 视图 | 小图 23 × 17，巨图 57 × 39。地图种子与开局设置共同影响布局 |
| 发展 | 77 项科技、61 项市政、49 张政策卡、13 种政体 | 部分条目只提供说明。以游戏内可用条件和实际结算为准 |
| 资源 | 7 种战略资源、28 种奢侈资源、11 种加成资源 | 每局只会出现其中一部分。战略资源还需要探索和对应科技 |
| 胜负 | 征服、科技、分数胜利，可被淘汰 | 文化、宗教、外交胜利仅供查阅。标准速度上限 500 回合，联机速度上限 250 回合 |

[玩家手册](开始游戏.txt) · [区域选址](docs/DISTRICTS.md) · [建筑与供电](docs/BUILDINGS.md) · [资源与勘探](docs/RESOURCES.md) · [政策与政体](docs/政策与政体.md) · [胜利条件](docs/胜利条件与验证.md)

### 快捷键

| 按键 | 功能 |
| --- | --- |
| 左键 / 右键 · 拖动 / 滚轮 | 选择 / 下令 · 平移 / 缩放 |
| Q、E / R · M | 旋转 / 调整视角 · 切换 3D 画风 |
| L / Y · I | 地貌 / 地块产出 · 图例 |
| T / V / P | 科技 / 市政 / 政策 |
| H / A / J | 图鉴 / 区域速查 / 日志 |
| Enter / Shift + Enter · Esc | 下一项待办 / 结束回合 · 跳过移动动画 |

<a id="architecture"></a>

## 游戏怎样跑起来

浏览器直接加载 HTML、CSS 和原生 JavaScript。无需打包、后端数据库或在线模型。Dot 参与开发，游戏里的电脑对手由本地规则控制。

| 从哪里读 | 负责什么 |
| --- | --- |
| [index.html](index.html) · [lang/start.js](lang/start.js) | 页面骨架、脚本顺序、语言选择。英文脚本放在 [lang/en](lang/en/) |
| [game/world.js](game/world.js) · [data/maps.js](data/maps.js) · [data/civs.js](data/civs.js) | 根据种子和尺寸生成六边形地图，维护相邻关系，初始化文明与起点 |
| [game/engine.js](game/engine.js) | 局面状态、城市收益、生产、电脑决策与回合结算。建议从 `tick()` 开始读 |
| [game/progression.js](game/progression.js) · [game/policy.js](game/policy.js) · [game/resources.js](game/resources.js) · [game/space.js](game/space.js) | 科技与市政、政策修正、资源规则、太空工程与胜利条件 |
| [game/town.js](game/town.js) · [game/controls.js](game/controls.js) · [assets](assets/) | 城市面板、输入、布局和样式 |
| [renderer/terrain3d.js](renderer/terrain3d.js) · [renderer/motion.js](renderer/motion.js) · [game/ART.js](game/ART.js) | WebGL 地形、移动表现和 Canvas 绘图。无法启用 WebGL 时可以用平面地图 |

**点一次「下一回合」会发生什么？** `tick()` 先安排电脑对手的城市计划与单位行动，再推进交易，逐个文明结算经济并检查胜负。到达回合上限时按分数判定。否则进入下一回合，更新政治状态、行动力与视野。

**为什么改规则要检查两种语言？** 部分英文脚本包含独立的规则实现。两边可能出现不同的计算结果。后续值得把规则合并为一份，只让界面查翻译表。

<a id="benchmark"></a>

## 60 局自动对战

用内置决策接管罗马，固定小图、已有首都、联机速度和两位对手。简单、标准两档难度分别在每类地图跑种子 1–6。每回合检查局面能否通过校验，不跳回合，也不赠送科技。下表列出简单难度，按**全局结束原因**统计，任一方赢得科技胜利都计入科技列。

| 地图 | 科技 | 征服 | 罗马提前出局 | 结束回合 |
| --- | ---: | ---: | ---: | ---: |
| 丰饶大陆 | 5 | 1 | 0 | 115–138 |
| 曲折海岸 | 6 | 0 | 0 | 130–170 |
| 裂谷高地 | 6 | 0 | 0 | 126–133 |
| 四海大陆 | 6 | 0 | 0 | 131–165 |
| 远海群岛 | 5 | 0 | 1 | 104–181 |
| 合计 | **28** | **1** | **1** | **104–181** |

科技胜利的 28 局中，罗马赢了 25 局，对手赢了 3 局。简单难度下，对手的产能和科研系数为 0.78，罗马为 1。

**换到标准难度**，各方系数都为 1。相同地图和种子下，30 局全部以科技胜利结束，罗马赢 19 局，对手赢 11 局，结束回合在 114–184 之间。合计 60 局有 58 局科技胜利。样本只覆盖罗马、小图和内置决策，无法据此推断真人胜率。

[简单难度 CSV](tests/benchmarks/results.csv) · [标准难度 CSV](tests/benchmarks/standard.csv) · [复现实验的脚本](tests/benchmarks/maps.cjs) · [电脑如何安排太空工程](game/space.js)

## 开发和验证

在仓库根目录执行。只玩游戏可以跳过本节。

```sh
# Node.js，无需 npm install
node tests/run.cjs
node tests/benchmarks/maps.cjs
node tests/benchmarks/maps.cjs standard

# Python + Playwright，在独立浏览器环境中验证界面
python -m pip install playwright
python -m playwright install chromium
python tests/language-switch.py
python tests/release.py
```

第一条脚本执行 14 组规则测试。后两条 Node.js 命令分别输出简单和标准难度的 CSV，`winner_index` 为 0 表示罗马，正数表示对手，−1 表示罗马提前出局。界面测试可以通过环境变量 `CHROMIUM` 指定现有浏览器。更多专项测试见 [tests](tests/)。

遇到问题时，请在 [Issues](https://github.com/Anooyman/Local-Civilization-VI/issues) 附上浏览器、语言、文明、地图类型、尺寸、种子、回合数，以及预期和实际结果。请勿上传个人信息。
