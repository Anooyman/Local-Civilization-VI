# 六角文明 · Hex Civilizations

**v1.0**　·　离线单人 4X 策略游戏　·　Offline, single-player 4X strategy

[中文](#zh) · [English](#en) · [下载游戏 / Download ZIP](https://github.com/Anooyman/Local-Civilization-VI/archive/refs/heads/main.zip) · [操作速查 / Controls](#controls)

![罗马沿海开局，3D 写实地貌视图。Rome on the coast in the Natural map style.](docs/screenshots/rome-zh.png)

<a id="zh"></a>

## 中文

在六角地图上建立城市，探索资源，规划区域，和电脑对手竞争。给罗马选一处港口时，你既要看海里的资源，也要看看岸上已经建了什么。一块地的选择，可能改变两座区域的收益。

### 开始游戏

1. 下载上方 ZIP，**完整解压**，或克隆仓库。
2. 用桌面版 Chrome 或 Edge 打开根目录的 **`index.html`**。请保留旁边的文件夹。无需安装依赖、登录账号、启动服务器或联网。
3. 右上角的地球按钮可切换中文和 English。切换时页面会重新加载，请先确认当前操作。
4. 选文明和地图，留空种子即可随机开局。想直接经营城市可选「已有首都」。若从开拓者起步，先选开拓者建城，再点城市名安排生产。

### 两回合看懂港口选址

先导出自己的进度。回到前厅，选择「导入存档」，打开 [罗马港口示例](examples/罗马-港口选址-T39.json)。第 39 回合，点罗马，进入区划，给港口选择第一圈的 **13/12** 地块。

| 收益来源 | 每回合金币变化 |
| --- | ---: |
| 港口紧邻市中心、海洋资源和区域 | +4 |
| 相邻商业中心的加成从 +2 变为 +5 | +3 |
| 罗马全城从 5 变为 12 | **+7** |

点「在此开工」，按两次 Shift + Enter，每次按提示确认。第 40 回合城市仍产出 5 金币，第 41 回合港口完工，产出变为 12。可对照[选址预览](docs/screenshots/harbor-preview.png)和[完工画面](docs/screenshots/harbor-complete.png)。

另外两份存档让你直接查看[三城之间的工厂覆盖](examples/中国-三城覆盖-加速演示.json)和[电厂改建对燃料与供电的影响](examples/中后期供电演示.json)。这两份演示预设了发展条件。

### 游戏范围

- 12 个文明、5 种地图类型、4 种地图尺寸。3D 地图有四种画风，WebGL 不可用时可用平面地图。
- 77 项科技、61 项市政、49 张政策卡、13 种政体。科技和市政可同时推进，部分条件和效果只作参考。
- 地图资源池有 7 种战略资源、28 种奢侈资源和 11 种加成资源。每局的分布随种子、地形和地图尺寸变化。
- 支持征服、科技和分数胜利。文化、宗教和外交胜利只有条件说明。标准速度最多 500 回合，「联机速度」最多 250 回合，两者均为单机。
- 本项目受《文明 VI》启发，是独立制作的非官方规则实验。部分机制经过简化，图鉴中有仅供参考的条目。与官方开发商和发行商无隶属或授权关系。

**存档**　浏览器自动存档可能因清理数据、移动目录或更换设备而失效。导入示例、重开或迁移前，请从「存档」导出 JSON。导入会替换当前进度。

[中文完整说明](开始游戏.txt) · [区域](docs/DISTRICTS.md) · [建筑](docs/BUILDINGS.md) · [资源](docs/RESOURCES.md) · [胜利条件](docs/胜利条件与验证.md)

<a id="en"></a>

## English

Build a capital, explore a hex map, and compete against computer-controlled rivals. Where you place a district matters. A new Harbor can boost the Commercial Hub next door as well as earn Gold of its own.

![English interface showing exploration, tile yields and a tribal village in the Ink map style](docs/screenshots/exploration-en.png)

### Start playing

1. [Download the ZIP](https://github.com/Anooyman/Local-Civilization-VI/archive/refs/heads/main.zip) and **extract the entire folder**, or clone this repository.
2. Open **`index.html`** in a recent desktop version of Chrome or Edge. Keep all folders alongside it. No build, account, local server or internet connection is required.
3. Click **English** next to the globe in the upper right. Switching languages reloads the page. Confirm pending choices first.
4. Choose a civilization and map. Leave the seed blank for a random start. Start with a capital or select your Settler and found a city. Click the city name to choose production.

### Try the two-turn Harbor tutorial

Export your progress first. Import [Rome, turn 39](examples/罗马-港口选址-T39.json) from the lobby. Open Rome's district choices and preview a Harbor on tile **13/12** in the first ring.

The Harbor earns **+4 Gold** from adjacency. The Commercial Hub goes from +2 to +5, adding another **+3**. Start construction and confirm Shift + Enter twice. Rome still earns 5 Gold on turn 40. When the Harbor opens on turn 41, the city earns **12 Gold per turn**.

The other two saves demonstrate [regional Factory coverage](examples/中国-三城覆盖-加速演示.json) and [power plant conversion](examples/中后期供电演示.json) with staged city development.

### Scope and saves

- 12 civilizations, 5 map types, 4 sizes, 4 WebGL styles and a flat map fallback.
- 77 technologies, 61 civics, 49 policy cards and 13 governments. Research technology and civics in parallel. Some guide entries and bonuses are reference-only.
- The map generator draws from 7 strategic, 28 luxury and 11 bonus resources. Their distribution varies by terrain, seed and map size.
- Domination, Science and Score victories are playable. Culture, Religion and Diplomacy are listed for reference. Standard speed runs up to 500 turns. Online speed is a 250-turn pace for single-player games.
- This independent, unofficial project takes inspiration from Civilization VI and simplifies many of its systems. It is not affiliated with or endorsed by the game's developers or publishers.

**Back up your saves.** Use Saves to export JSON before importing a demo, starting over, moving folders or clearing browser data. Importing replaces the current game. See the [English play guide](START%20HERE.txt) for details.

<a id="controls"></a>

## 操作速查 · Controls

| 操作 / Input | 中文 | English |
| --- | --- | --- |
| Left / Right click | 选择 / 下令 | Select / issue an order |
| Drag / Wheel | 平移 / 缩放 | Pan / zoom |
| Q, E / R | 旋转 / 调整视角 | Rotate / tilt |
| M / L / Y | 3D 画风 / 地貌 / 产出 | 3D style / terrain labels / tile yields |
| T / V / P | 科技 / 市政 / 政策 | Technology / civics / policies |
| H / A / I / J | 图鉴 / 区域 / 图例 / 日志 | Guide / districts / map key / journal |
| Enter / Shift + Enter | 下一项待办 / 结束回合 | Next task / end turn |
| Esc | 跳过移动动画 | Skip movement animation |

## 开发与测试 · Development and tests

`game/` 和 `data/` 存放游戏逻辑与地图数据，`renderer/`、`art/` 和 `assets/` 负责显示。英文脚本在 `lang/en/`，修改规则时请核对两种语言。玩家无需安装以下工具。

Game logic and map data live in `game/` and `data/`. Rendering and UI assets live in `renderer/`, `art/` and `assets/`. Keep the English scripts under `lang/en/` in sync with shared rule changes. The following tools are for development only.

**Node.js · 规则测试 / Rule checks**

```sh
node tests/run.cjs
node tests/victory.cjs --autoplay
```

**Python + Playwright · 离线界面测试 / Offline UI checks**

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/language-switch.py
python tests/release.py
```

可设置 `CHROMIUM` 指向本机 Chromium 可执行文件。测试使用隔离的浏览器环境，包含示例存档往返和港口教程。更多说明见 [docs/](docs/)。

Set `CHROMIUM` to use an existing Chromium executable. The tests use fresh browser contexts and cover language switching, demo save round trips and the Harbor tutorial. [Technical notes](docs/) are primarily in Chinese.
