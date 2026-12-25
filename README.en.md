# Four offline strategy games built with AI

[简体中文](README.md)　|　**English**　·　[Download all four games](https://github.com/Anooyman/Local-Civilization-VI/archive/refs/heads/main.zip)　·　[Source map](#code)

I asked four AI tools, in plain language, to make an offline strategy game inspired by Civilization VI. Dot and Gemini Neon produced two simplified takes on the game. DeepSeek created Myriad Epoch, with its own factions, technology tree and victory projects. Claude Code (Sonnet 5.6) made 寰宇纪元. I shared screenshots from Astra and DeepSeek during revisions. Each went through several iterations with different prompts and tools.

## Pick a game

**Extract the entire ZIP. On Windows, double-click [Play.cmd](Play.cmd) in the root folder and press 1, 2, 3 or 4.** You can also launch each project directly as shown below. GitHub displays the source when you click an HTML link. Open the extracted files locally in desktop Chrome or Edge.

| Key | Project and location | Direct launch | Guide |
| --- | --- | --- | --- |
| **1** | Dot, with 6.3 Astra requested · [dot-astra/](dot-astra/) | Open [dot-astra/index.html](dot-astra/index.html). Chinese and English. | [Dot player and developer guide](dot-astra/README.en.md) |
| **2** | [Gemini Neon](gemini-neon/) | Open [gemini-neon/index.html](gemini-neon/index.html). Chinese, WebGL required. | [Controls in Chinese](gemini-neon/README.txt) |
| **3** | [DeepSeek · Myriad Epoch](deepseek/) | Install Node.js 20+ and double-click [deepseek/启动游戏.bat](deepseek/启动游戏.bat) on Windows. Chinese. | [Full manual in Chinese](deepseek/README.md) |
| **4** | [Claude Code · Sonnet 5.6 · 寰宇纪元](claude-sonnet/) | Node.js 20+ and WebGL 2. Run `node claude-sonnet/server.mjs --open`. Chinese. | [Controls and caveats](claude-sonnet/README.md#english) |

All four run locally without an AI account, API key or commercial game files. Keep each folder intact and use separate saves.

| 1 · Dot | 2 · Gemini Neon | 3 · DeepSeek | 4 · Claude |
| --- | --- | --- | --- |
| [![Dot Rome](docs/screenshots/dot-opening.png)](docs/screenshots/dot-opening.png) | [![Gemini Neon Rome](docs/screenshots/neon-opening.png)](docs/screenshots/neon-opening.png) | [![Myriad Epoch opening](docs/screenshots/deepseek-opening.png)](docs/screenshots/deepseek-opening.png) | [![First turn after settling](docs/screenshots/sonnet-opening.png)](docs/screenshots/sonnet-opening.png) |
| 12 civilizations, 3D and 2D | 6 civilizations, 3D with unit close-ups | 8 original factions, 3D and overhead views | 2 factions, 3D map and unit models |
| Reach an exoplanet after Mars | Establish a Mars colony | Research star navigation and build the ark | Research 星航 and build 星舟 |
| 500 turns at standard speed | 300 turns at standard speed | 140 turns until scoring | No fixed turn limit |

Click a first-turn screenshot to enlarge it. The two Rome starts use small maps of 23 × 17 and 40 × 26 respectively. Myriad Epoch uses 40 × 26 and Huanyu Epoch uses 26 × 18. Map generators differ across projects.

<a id="play"></a>

## Your first turn

### 1 · Dot / 6.3 Astra

Choose **English** at the upper right. Try **Rome → Heartland → Small → Capital founded**. Click the city name to choose production. **T** opens research, **V** opens civics, **Enter** cycles through pending actions and **Shift + Enter** ends the turn. Choose the settler start to place your own capital.

### 2 · Gemini Neon

Select **创建游戏** (create), pick a leader, map and speed, then **开始游戏 → 开启文明征程** (start). Select the settler and press **B** to found a city. Drag to pan, scroll to zoom and press **Q/E** to rotate. **V** toggles resource labels, **Y** toggles yields and **Space/Enter** cycles idle units or advances the turn. The trophy opens the standings.

To write saves into the game folder, optionally run `python gemini-neon/start_server.py` from the repository root. Direct HTML play needs no Python. The score panel always says 300 turns. The rules use 200, 250, 300 and 400 for online, quick, standard and epic speeds respectively.

### 3 · DeepSeek / Myriad Epoch

Install [Node.js](https://nodejs.org/) 20 or newer. On Windows, use the menu or batch file above. On macOS, Linux or Windows run this command **from the repository root**.

```sh
node deepseek/server.mjs --open
```

No `npm install` is needed. ES modules require the local server, so opening `deepseek/index.html` directly will not work. If no browser appears, visit the printed URL, normally [127.0.0.1:8791](http://127.0.0.1:8791/). If the port is busy, run `node deepseek/server.mjs --open --port 8800`. Keep the terminal open and press **Ctrl+C** to stop.

Select **开始新纪元** (new game), **曜川联邦** (science faction), **均衡** (balanced), then **启程** (begin). Select a settler and press **B** to found a city. Click a highlighted tile to move. **Y** toggles yields, **Esc** clears selection to show victory routes, and **Enter/Space** ends the turn. For a cultural win, unlock 文明共鸣 and complete 万邦庆典.

### 4 · Claude Code / Sonnet 5.6

Run `node claude-sonnet/server.mjs --open` from the root. The default address is [127.0.0.1:8792](http://127.0.0.1:8792/). Close help, click **建立城市**, choose production and press **T** for research. Use **Space** for the next task. Deselect units before clicking the castle.

<a id="architecture"></a>
<a id="code"></a>

## Source map

| Project | Entry and logic | Rendering and checks |
| --- | --- | --- |
| Dot | [dot-astra/index.html](dot-astra/index.html), [game/](dot-astra/game/), [data/](dot-astra/data/), [lang/](dot-astra/lang/) | [renderer/](dot-astra/renderer/) · [tests/](dot-astra/tests/) · [architecture](dot-astra/README.en.md#architecture) |
| Gemini Neon | [Source modules](gemini-neon/src/js/) · [bundle loaded by the page](gemini-neon/src/dist/civ6_bundle.js) | [WebGL](gemini-neon/src/js/renderer/) · Keep the bundle in sync when changing modules. |
| DeepSeek | [Local server](deepseek/server.mjs) · [rules](deepseek/src/game.js) · [data](deepseek/src/data.js) | [3D renderer](deepseek/src/render3d.js) · [tests](deepseek/tests/) · [original verification notes](deepseek/docs/VERIFICATION.md) · [Three.js license](deepseek/vendor/THREE-LICENSE.txt) |
| Claude | [Game](claude-sonnet/index.html) · [Map and paths](claude-sonnet/core.js) | [Models](claude-sonnet/assets/) · [Local server](claude-sonnet/server.mjs) · [Three.js license](claude-sonnet/THREE-LICENSE.txt) |

The original [index.html](index.html) redirects to Dot. If you use browser saves, export them to JSON from the old version before upgrading, then import them in Dot. These unofficial projects have no affiliation with the developers or publishers of Civilization VI. When reporting issues, include the edition, browser, launch method and steps to reproduce.
