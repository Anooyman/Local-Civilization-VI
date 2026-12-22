# 寰宇纪元 · Claude Code / Sonnet 5.6

作者提供的 Windows 版中，游戏位于 `寰宇纪元/resources/app/`。保留原始游戏、模型和 Electron 入口，另加本地浏览器启动脚本。原包没有提供内嵌 WebAssembly 的 C++ 源文件。模型名称和迭代过程由作者提供。作者多轮修改期间参考过 Astra 与 DeepSeek 版截图。

## 本地试玩

需要 Node.js 20+ 和支持 WebGL 2 的桌面浏览器。从仓库根目录运行 `node claude-sonnet/server.mjs --open`，或在 Windows 上双击 [Play.cmd](../Play.cmd) 后按 **4**。无需安装 npm 包。模型通过本地服务加载，直接双击 HTML 会遇到浏览器的文件访问限制。

- 浏览器未打开时访问 [127.0.0.1:8792](http://127.0.0.1:8792/)。端口占用可加 `--port 8793`。保留终端，按 Ctrl+C 退出服务。
- 关闭帮助后，点右侧「建立城市」，选择生产，再按 **T** 选科技。左侧「市政推行」可以选市政。右下角金色按钮或空格切换待办，选中部队可点「本回合待命」。
- 想看城市时，先关掉弹窗、按 **Esc** 取消部队选择，再点城堡底部。选中部队点城名可能向后方地块下达移动指令。查看帮助时也要留意 **Enter**，满足条件后它会直接推进回合。
- 「保存」与「读档」配对。「续玩」读取过回合时的自动存档。浏览器数据与原 Windows 程序分开，换端口或浏览器也会影响存档可见性。

## 文件与素材

[index.html](index.html) 包含界面、规则和渲染。[core.js](core.js) 内嵌地图和寻路模块。[main.js](main.js) 与 [package.json](package.json) 是原 Electron 入口，仓库不附运行时。

- [Three.js 许可](THREE-LICENSE.txt) · [KayKit Medieval Hexagon Pack 原包说明](assets/素材授权_CC0.txt)
- 角色模型随原包提供，可对照 Kay Lousberg 的 [KayKit Adventurers](https://kaylousberg.itch.io/kaykit-adventurers)。

## English

Launch from the repository root with `node claude-sonnet/server.mjs --open` (Node.js 20+, WebGL 2). Open the printed address and keep the terminal running. This Chinese-language edition preserves the original app files without the Electron runtime. The game uses browser storage. Close help, click **建立城市** to found a city, choose production, then press **T** to pick research. Press **Esc** to deselect troops before clicking the castle. Clicking the nameplate with a unit selected may issue a move. **Enter** can advance the turn even while help is open.
