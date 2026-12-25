# 四个 AI 做的离线回合制游戏

**简体中文**　|　[English](README.en.md)　·　[下载全部游戏 ZIP](https://github.com/Anooyman/Local-Civilization-VI/archive/refs/heads/main.zip)　·　[代码目录](#code)

我用自然语言分别让四个 AI 做一款能在本地玩的《文明 VI》式策略游戏。Dot 和 Gemini Neon 做了各自的简化版，DeepSeek 则做出了有独立派系、科技和胜利路线的《万境纪元》。Claude Code（Sonnet 5.6）做了《寰宇纪元》，修改时我给它看过 Astra 和 DeepSeek 版的截图。四份作品均经过多轮迭代。提示词和工具环境有所不同，欢迎下载后自己比较。

## 下载后从哪儿开始

**先完整解压 ZIP。Windows 用户双击根目录的 [Play.cmd](Play.cmd)，按 1、2、3 或 4。** 也可以按下表单独启动。GitHub 上的文件链接供查看源码，请在本地打开游戏。推荐用桌面版 Chrome 或 Edge。

| 按键 | 作品与位置 | 单独启动 | 先读哪份说明 |
| --- | --- | --- | --- |
| **1** | Dot · 指定 6.3 Astra · [dot-astra/](dot-astra/) | 双击 [dot-astra/index.html](dot-astra/index.html)，中英文界面 | [Dot 玩法与开发指南](dot-astra/README.md) |
| **2** | Gemini Neon · [gemini-neon/](gemini-neon/) | 双击 [gemini-neon/index.html](gemini-neon/index.html)，中文界面，需 WebGL | [操作说明](gemini-neon/README.txt) |
| **3** | DeepSeek · [deepseek/](deepseek/) | 安装 Node.js 20+ 后双击 [deepseek/启动游戏.bat](deepseek/启动游戏.bat)，中文界面 | [万境纪元完整手册](deepseek/README.md) |
| **4** | Claude Code · Sonnet 5.6 · [claude-sonnet/](claude-sonnet/) | 安装 Node.js 20+ 后运行 `node claude-sonnet/server.mjs --open`，中文界面，需 WebGL 2 | [寰宇纪元操作说明](claude-sonnet/README.md) |

四款游戏都在本地运行，游玩不需要 AI 账号、API 密钥或原版游戏。请保留各自的文件与子目录。四个版本的存档请分别使用。

| 1 · Dot | 2 · Gemini Neon | 3 · DeepSeek | 4 · Claude |
| --- | --- | --- | --- |
| [![Dot 罗马开局](docs/screenshots/dot-opening.png)](docs/screenshots/dot-opening.png) | [![Gemini Neon 罗马开局](docs/screenshots/neon-opening.png)](docs/screenshots/neon-opening.png) | [![万境纪元曜川开局](docs/screenshots/deepseek-opening.png)](docs/screenshots/deepseek-opening.png) | [![寰宇纪元第一回合建城后](docs/screenshots/sonnet-opening.png)](docs/screenshots/sonnet-opening.png) |
| 12 个文明，支持 3D 和 2D | 6 个文明，3D 地图与单位特写 | 8 个原创派系，3D 与俯视切换 | 2 个阵营，3D 地图与单位模型 |
| 科技路线需飞抵系外行星 | 科技路线在火星殖民后获胜 | 研究星穹航行，再建星穹方舟 | 研究星航，再建星舟 |
| 标准速度 500 回合 | 标准速度 300 回合 | 纪年结算 140 回合 | 无固定回合上限 |

上面四张图均为第一回合，可点开查看原图。两版罗马开局选了小图，分别为 23 × 17、40 × 26。《万境纪元》使用 40 × 26 地图，《寰宇纪元》使用 26 × 18 地图。它们的地图生成方式不同。

<a id="play"></a>

## 怎样开始第一局

### 1 · Dot / 6.3 Astra

选择「罗马 → 丰饶大陆 → 小图 → 已有首都」，进入地图后点城市名安排生产。**T** 选科技，**V** 选市政，**Enter** 查看下一项待办，**Shift + Enter** 结束回合。想自己选址就改选「远古开拓」。右上角可切换中英文。

### 2 · Gemini Neon

点「创建游戏」，选择领袖、地图和速度，再点「开始游戏 → 开启文明征程」。选中开拓者按 **B** 建城。拖动平移，滚轮缩放，**Q / E** 旋转，**V** 切换资源标牌，**Y** 切换产出，**空格 / Enter** 切换待命单位或推进回合。点奖杯查看各文明进度。

可选功能是把存档写到游戏目录。从仓库根目录运行 `python gemini-neon/start_server.py`，浏览器会打开本机服务。直接打开 HTML 不需要 Python。胜利面板固定写着 300 回合，实际联机、快速、标准、史诗速度的上限依次为 200、250、300、400。

### 3 · DeepSeek / 万境纪元

先确认已安装 [Node.js](https://nodejs.org/) 20 或更新版本。Windows 可用上述菜单或批处理。macOS、Linux 和 Windows 也可以在解压后的**仓库根目录**运行以下命令。

```sh
node deepseek/server.mjs --open
```

无需 `npm install`。不要直接双击 `deepseek/index.html`，它依赖本地模块服务。浏览器未自动打开时，访问终端显示的地址，默认是 [127.0.0.1:8791](http://127.0.0.1:8791/)。端口占用时改用 `node deepseek/server.mjs --open --port 8800`。游戏期间保留终端，结束后按 **Ctrl+C** 关闭。

点「开始新纪元」，选「曜川联邦」和「均衡」，点「启程」。选中开拓者，按 **B** 建城，点击高亮地块移动。**Y** 切换产出，**Esc** 取消选择后看「胜利之路」，**Enter / 空格** 结束回合。想走文化路线，可推行「文明共鸣」并完成「万邦庆典」。

### 4 · Claude Code / Sonnet 5.6 · 寰宇纪元

从仓库根目录运行 `node claude-sonnet/server.mjs --open`，默认地址为 [127.0.0.1:8792](http://127.0.0.1:8792/)。关闭帮助，点「建立城市」，选生产，按 **T** 选科技。按 **空格** 切换待办。查看城市时先取消部队选择，再点城堡。选中部队点城名有可能让部队移动。

<a id="architecture"></a>
<a id="code"></a>

## 代码目录

| 作品 | 页面与逻辑 | 渲染及验证 |
| --- | --- | --- |
| Dot | [dot-astra/index.html](dot-astra/index.html)、[game/](dot-astra/game/)、[data/](dot-astra/data/)、[lang/](dot-astra/lang/) | [renderer/](dot-astra/renderer/) · [tests/](dot-astra/tests/) · [规则手册](dot-astra/README.md#architecture) |
| Gemini Neon | [源码模块](gemini-neon/src/js/) · [页面加载的打包文件](gemini-neon/src/dist/civ6_bundle.js) | [WebGL 渲染](gemini-neon/src/js/renderer/) · 修改模块后须同步打包文件 |
| DeepSeek | [本地服务](deepseek/server.mjs) · [规则](deepseek/src/game.js) · [数据](deepseek/src/data.js) | [3D 渲染](deepseek/src/render3d.js) · [测试](deepseek/tests/) · [原包验收记录](deepseek/docs/VERIFICATION.md) · [Three.js 许可](deepseek/vendor/THREE-LICENSE.txt) |
| Claude | [页面与规则](claude-sonnet/index.html) · [地图和寻路](claude-sonnet/core.js) | [模型](claude-sonnet/assets/) · [本地服务](claude-sonnet/server.mjs) · [Three.js 许可](claude-sonnet/THREE-LICENSE.txt) |

根目录的 [index.html](index.html) 会自动跳转到 Dot。浏览器存档可能随文件路径变化，升级前请在旧版导出 JSON，再到新版导入。项目为非官方个人实验，与《文明 VI》的开发商或发行商无隶属关系。反馈问题时请注明版本、浏览器、启动方式和复现步骤。
