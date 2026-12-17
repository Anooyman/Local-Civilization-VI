# Civilization VI Offline

[简体中文](README.md)　|　**English**　·　[Download ZIP](https://github.com/Anooyman/Local-Civilization-VI/archive/refs/heads/main.zip)　·　[Play](#play)　·　[Architecture](#architecture)

**Two offline browser games, one brief.** I used natural language to ask Dot and Gemini Neon to build separate, simplified games inspired by Civilization VI. Both went through several iterations. The prompts differed and the Neon project was built independently of the Dot code. This is a comparison of the two playable projects, with no claim about model rankings.

## Choose a game

[Download the ZIP](https://github.com/Anooyman/Local-Civilization-VI/archive/refs/heads/main.zip), extract the whole folder, then double-click one of these files. GitHub file links display source code. Neither game needs a live AI service.

| | [Dot](index.html) | [Gemini Neon](gemini-neon/index.html) |
| --- | --- | --- |
| Local file | `index.html` at the root | `gemini-neon/index.html` |
| Interface | Chinese and English, 3D and 2D | Chinese, WebGL 3D |
| Setup | 12 civilizations, small map 23 × 17 | 6 civilizations, small map 40 × 26 |
| Science victory | Continue past Mars to an exoplanet | Complete the Mars colony |
| Standard speed | 500 turns | 300 turns |

| Dot · Rome | Gemini Neon · Rome |
| --- | --- |
| ![Dot opening map](docs/screenshots/dot-opening.png) | ![Gemini Neon opening map](docs/screenshots/neon-opening.png) |

These are first-turn screenshots. Each map generator interprets size and seed differently. The comparison covers setup, interface and rule definitions, not full campaigns.

### Gemini Neon quick start

Open the second file in a WebGL-capable desktop browser. Choose **创建游戏** (create game), a leader, map and speed. Click **开始游戏**, then **开启文明征程**. Drag to pan, scroll to zoom, press **Q/E** to rotate, **V** for resource labels and **Y** for yields. Look at the trophy panel to see how each civilization is progressing. The score text always says 300 turns. The [rules](gemini-neon/src/js/engine/gameState.js) use 200, 250, 300 or 400 for online, quick, standard or epic speed.

The [original instructions](gemini-neon/README.txt) are in Chinese. [Source modules](gemini-neon/src/js/) include the map, renderer, rules and UI. The page loads [the bundled JavaScript](gemini-neon/src/dist/civ6_bundle.js) directly. Editing a module alone does not update the bundle. The optional [Python launcher](gemini-neon/start_server.py) runs on localhost for folder-based saves.

**The guide, architecture notes and tests below apply to Dot.**

![Exploring a map in English with the Ink style enabled](docs/screenshots/exploration-en.png)

> This independent browser game takes inspiration from Civilization VI and simplifies its rules. It has no affiliation with or endorsement from the original developers or publishers. It requires no commercial game files and does not connect to the original game.

<a id="play"></a>

## Dot · Play your first turns

1. [Download the ZIP](https://github.com/Anooyman/Local-Civilization-VI/archive/refs/heads/main.zip) and extract the **whole folder**, or clone the repository with the commands below.
2. Open **[index.html](index.html)** locally in desktop Chrome or Edge. Keep the neighboring folders in place. You do not need Node.js, Python, a server, or an account.
3. Click **English** beside the globe in the top right. Switching languages reloads the page, so confirm pending selections first.
4. Try **Rome / Heartland / Small / Capital founded / two opponents**. Leave the seed blank for a random world or enter a number to share a starting map with friends. Online sets the pace of a single-player match.
5. Click the city name to choose production. Use **T** for technology and **V** for civics. **Enter** steps through pending tasks and **Shift + Enter** ends the turn. Choose Settler at setup if you want to place the capital yourself.

```sh
git clone https://github.com/Anooyman/Local-Civilization-VI.git
cd Local-Civilization-VI
```

![Language and world setup in the English lobby](docs/screenshots/lobby-en.png)

### Your first expedition

Starting with a Settler? Founding a city costs **2 movement points**. Look for a gold tent on the map. The first unit to enter or pass through an unclaimed Tribal Village receives Gold, a Eureka, an Inspiration or a Relic if eligible. Previewing the route leaves the village untouched. The gift appears separately on the map and in the Journal (**J**).

### Three decisions to try

| Goal | Try this | Watch for |
| --- | --- | --- |
| Complete a project sooner | Finish Code of Laws, equip Urban Planning, then swap it for God King | Changes to Production, Gold, Faith and the estimated completion turn |
| Pick a Harbor site | Press A for adjacency rules and preview a coastal site from the city menu | The Harbor's own yield, the neighboring Commercial Hub and the city's net change can all differ |
| Share a Factory | Put an Industrial Zone between cities and open the building ledger | A city six tiles from a Factory can benefit while one seven tiles away misses out. Overlapping bonuses do not simply add up |

## Explore the Dot edition

| System | Playable scope | Limits |
| --- | --- | --- |
| World | 12 civilizations, 5 map types, 4 sizes, 4 WebGL styles and a flat view | Maps range from 23 × 17 to 57 × 39. The seed and setup both affect the world |
| Development | 77 technologies, 61 civics, 49 policy cards and 13 governments | Some entries describe reference rules only. Check the availability and yield previews in the game |
| Resources | 7 strategic, 28 luxury and 11 bonus resources | Each world has a subset. Revealing a strategic resource takes exploration and the right technology |
| End conditions | Domination, Science and Score victories, plus elimination | Culture, Religion and Diplomacy are reference-only. Standard speed caps at 500 turns and Online at 250 |

[English play guide](START%20HERE.txt) · [Technical notes, primarily in Chinese](docs/)

### Controls

| Input | Action |
| --- | --- |
| Left / right click · drag / wheel | Select / order · pan / zoom |
| Q, E / R · M | Rotate / tilt · cycle 3D styles |
| L / Y · I | Terrain labels / yields · map legend |
| T / V / P | Technology / civics / policies |
| H / A / J | Guide / districts / journal |
| Enter / Shift + Enter · Esc | Next task / end turn · skip movement animation |

<a id="architecture"></a>

## How the game runs

The browser loads plain HTML, CSS and JavaScript. No bundler, backend database or hosted model is involved. Dot helped build the game. The opponents use local, rule-based decisions.

| Start here | Responsibility |
| --- | --- |
| [index.html](index.html) · [lang/start.js](lang/start.js) | Page structure, script order and language selection. Localized scripts live under [lang/en](lang/en/) |
| [game/world.js](game/world.js) · [data/maps.js](data/maps.js) · [data/civs.js](data/civs.js) | Seeded world generation, hex neighbors, starting positions and civilization data |
| [game/engine.js](game/engine.js) | Game state, city yields, production, computer decisions and turn resolution. Start with `tick()` |
| [game/progression.js](game/progression.js) · [game/policy.js](game/policy.js) · [game/resources.js](game/resources.js) · [game/space.js](game/space.js) | Research, policy effects, resources, space projects and victory conditions |
| [game/town.js](game/town.js) · [game/controls.js](game/controls.js) · [assets](assets/) | City panels, input, layout and styling |
| [renderer/terrain3d.js](renderer/terrain3d.js) · [renderer/motion.js](renderer/motion.js) · [game/ART.js](game/ART.js) | WebGL terrain, unit movement and Canvas artwork. A flat view is available without WebGL |

**What happens when a turn ends?** `tick()` runs the opposing planners and unit actions, processes trade, then settles each civilization's economy and checks for a winner. The turn limit triggers a score decision. Otherwise, the game advances the turn and updates politics, movement points and visibility.

## Development and testing

Run from the repository root. Players can skip these steps.

```sh
# Node.js, no npm install needed
node tests/run.cjs

# Python + Playwright for isolated offline browser checks
python -m pip install playwright
python -m playwright install chromium
python tests/language-switch.py
python tests/release.py
```

Set `CHROMIUM` to an installed Chromium executable if desired. See [tests](tests/) for additional checks.

When [reporting a problem](https://github.com/Anooyman/Local-Civilization-VI/issues), include your browser, language, civilization, map type, size, seed, turn number, expected result and actual result. Leave out personal information.
