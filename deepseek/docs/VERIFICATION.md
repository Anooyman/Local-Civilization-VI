# 验收记录 · 万境纪元 v1.3.0（第四轮：产出、叠队、人口、资源与古村）

- 验收日期：2026-12-17（Asia/Shanghai）
- 项目路径：`deepseek/`
- 原始验收产物：`docs/qa/unit-tests.txt`、`docs/qa/simulation.txt`、`docs/qa/browser-selftest.json`、`docs/qa/faith-report.txt`
- 本报告只记录实际执行过的检查与结果；未执行的事项不写成“已验证”。

环境：Windows + 真实 Google Chrome 窗口（非无头），视口 **1344×908 CSS px**，DPR 1；Node v24.24。截图来自真实窗口的页面区域。

---

## 0. 本轮（v1.3）验证要点

- **3D 地面产出恢复**：每块可见地块有紧凑的产出小圆徽记；自检确认 `.tile3d-yields` 实际存在，并用 `Y`/「产」开关验证它们随 `settings.showYields` 一起隐藏、再显示。
- **信息降噪**：资源默认只显示彩色圆形字徽，悬停才展开完整名字与「奢」标记；产出去掉底框；缩放低于 0.78 时自动收起产出徽记。对比截图见 [screenshots/gameplay.png](screenshots/gameplay.png) 与 [screenshots/stack.png](screenshots/stack.png)。
- **同格单位可选中**：新游戏初始格同时有开拓者与卫士；自检点击「⇄ 2 队」徽记后确认选中单位改变，再次点击切回；同时右侧「同格队伍」列表仍可点选。
- **人口更明确**：世界面板新增「人口与成长」卡片，显示总人口、栖梧 1 人口、+3 食物、4 回合后 +1；3D 城市名牌显示「1 人口 · 4 回合后 +1 人口」；自检确认 `.pop-card` 内容。
- **资源/奢侈品**：新增丝绸、瑶玉两种奢侈品；地图共 7 类资源，自检截图与实际状态中都可见（丝绸/瑶玉/香料徽记）；单元测试检查每一类都会生成。
- **古村**：每局 16 处；3D 有茅屋/篝火模型与「村 古村」徽记；单位踏足得奖励。单元测试覆盖摆放、金币奖励与 `moveUnit` 自动触发；自检确认古村徽记可见。AI 斥候会优先前往同一陆块上的古村。

---

## 1. Node 规则测试 — 24 / 24 通过

执行：

```powershell
node --test --test-isolation=none tests/hex-map.test.mjs tests/engine.test.mjs tests/ai.test.mjs tests/faith.test.mjs tests/map-features.test.mjs
```

| 文件 | 项数 | 覆盖内容 |
|---|---:|---|
| `tests/hex-map.test.mjs` | 4 | 六边形坐标/距离/像素往返；40×26 确定性世界；八个出生点；24 个开局单位与首都建立 |
| `tests/engine.test.mjs` | 10 | 城市产出/成长/生产/研究；区域与建筑前置；金币购买；改良；移动/战斗/城防/占领；国策与灵感；外交；胜利；JSON 存档往返；四个新文明天赋 |
| `tests/ai.test.mjs` | 4 | 七个 AI 开局建都；两局八文明全 AI 对局均完赛；难度差异；出生合法 |
| `tests/faith.test.mjs` | 3 | 24 科技/13 市政/23 建筑/9 奇观/11 单位/5 区域/6 宗教的规模；圣所区、信仰产出、立教、抢占、布道与国策加成；新科技/市政解锁 |
| `tests/map-features.test.mjs` | 3 | **7 类资源与三种奢侈品、丝绸/瑶玉地图生成与林场产出；16 处古村合法摆放；古村金币奖励不可重复；`moveUnit` 自动触发古村奖励；人口成长与六类产出** |

结果：

```text
ℹ tests 24
ℹ pass 24
ℹ fail 0
ℹ duration_ms 17889.2164
```

完整输出见 [qa/unit-tests.txt](qa/unit-tests.txt)。

---

## 2. 真实 Chrome 自检 — 51 / 51 通过，0 未捕获异常

页面：`http://127.0.0.1:8791/?selftest=smoke`。结果副本：[qa/browser-selftest.json](qa/browser-selftest.json)。自检在真实浏览器内以 DOM `.click()` 驱动；3D 拾取通过 Three.js 相机屏幕投影 + 页面真实 `resolveAtClient` 路径验证。

本轮**新增/更新的关键检查**（其余开局、生产过滤、24 节点科技树、13 节点市政树、国策页、万邦、六宗教面板、存档继续等 44 项基础检查全部保留）：

- 3D 地图地面产出徽记已恢复显示
- 3D 地图资源与奢侈品标签可见
- 3D 地图古村徽记可见
- 3D 同格队伍切换徽记可见
- 同格重叠队伍可循环切换选中
- 再次点击同格徽记可切回原队伍
- 世界面板显示总人口与逐城成长回合
- 地块产出显示可切换，3D 产出徽记同步隐藏/显示
- 3D 屏幕拾取可到达地块成功
- 3D 中点击可达地块后单位移动成功

报告摘要：

```json
{
  "ok": true,
  "checks": 51,
  "errors": [],
  "viewport": { "w": 1344, "h": 908, "dpr": 1 },
  "final": { "turn": 2, "cities": 8, "units": 16, "humanFaction": "qiwu", "gold": 22, "selectedUnit": 5 }
}
```

未自动化：真实系统级鼠标的逐帧拖动/悬停手感；手机/平板与 Firefox/Safari 未实测。详见第 5 节。

---

## 3. AI 自动对局与信仰实测

### 8 局八文明全 AI 自动对局 — 8 / 8 完赛，平均 91.5 回合

执行：`node tools/simulate.mjs --seeds 8`；均衡难度。

| 种子 | 胜者 | 类型 | 结束回合 |
|---|---|---|---:|
| SIM-01 | 曜川 | 星穹 | 96 |
| SIM-02 | 栖梧 | 共鸣 | 92 |
| SIM-03 | 曜川 | 星穹 | 99 |
| SIM-04 | 栖梧 | 共鸣 | 86 |
| SIM-05 | 栖梧 | 共鸣 | 77 |
| SIM-06 | 曜川 | 星穹 | 100 |
| SIM-07 | 曜川 | 星穹 | 95 |
| SIM-08 | 栖梧 | 共鸣 | 87 |

汇总：**8/8 完赛，0 次脚本异常；平均 91.5 回合；星穹 4 局、共鸣 4 局。** 完整日志见 [qa/simulation.txt](qa/simulation.txt)。（v1.2 为平均 95.4 回合/星穹 2，此轮新资源与古村奖励让节奏略有变化。）

### 单局 AI 信仰报告（种子 `FAITH-FULL-1`）

`node tools/faith-report.mjs`：

```text
turn=92 over=culture winner=qiwu
religions={"starfire":"canglan","forge":"shahai","verse":"qiwu","grove":"yunxiu","tide":"jingchao","still":"feiqi"}
cities_following=21/30
faith_buildings=祭坛:6 圣殿:7 修道院:0
```

六种信仰全部被六个不同 AI 立下，21/30 座城市有宗教。完整日志见 [qa/faith-report.txt](qa/faith-report.txt)。

### 平衡观察

- 栖梧（林海文化）在 8 局中胜 4 局、曜川（科研）胜 4 局；其它文明本轮没有拿到胜利，仍需继续平衡。
- 平均 91.5 回合，距 140 回合纪年上限有约 48 回合余量；没有超时未结束的样本。
- 统御胜利仍未出现在自动样本中；规则测试覆盖城市占领与统御条件。

---

## 4. 视觉验收 — 15 张 1344×908 截图

| 界面 | 文件 |
|---|---|
| 精简后的 3D 游戏画面（产出/资源/古村/古村模型） | [screenshots/gameplay.png](screenshots/gameplay.png) |
| 同格队伍「⇄ 2 队」徽记 | [screenshots/stack.png](screenshots/stack.png) |
| 世界面板「人口与成长」 | [screenshots/population.png](screenshots/population.png) |
| 3D 单位模型陈列（11 类） | [screenshots/models.png](screenshots/models.png) |
| 标题画面 | [screenshots/title.png](screenshots/title.png) |
| 八文明设置 | [screenshots/setup.png](screenshots/setup.png) |
| 开局引导 | [screenshots/welcome.png](screenshots/welcome.png) |
| 城市全览（六类产出 + 生产过滤） | [screenshots/city.png](screenshots/city.png) |
| 六阶科技树（24 节点） | [screenshots/tech.png](screenshots/tech.png) |
| 六阶市政树（13 节点） | [screenshots/civic.png](screenshots/civic.png) |
| 国策（仅已解锁） | [screenshots/policy.png](screenshots/policy.png) |
| 宗教与信仰面板（六种信仰） | [screenshots/religion.png](screenshots/religion.png) |
| 万邦（七个对手） | [screenshots/diplomacy.png](screenshots/diplomacy.png) |
| 图鉴 | [screenshots/help.png](screenshots/help.png) |
| 终局 | [screenshots/victory.png](screenshots/victory.png) |

本轮视觉检查中实际做的调整：

- 第一版 3D 产出层（给每格加深色底框 + 资源长条名字）被判定“太花”；改为**无底框产出小圆徽记 + 资源只显示圆形字徽**，悬停/放大时才展开名字。
- 产出徽记在缩放低于 0.78 时隐藏，避免缩小后全屏铺满。
- 资源与产出合并为同一 `.tile3d-info` 列，消除原先上下两排标签互相压叠；截图 `gameplay.png`/`stack.png` 为调整后版本。
- 资源/奢侈品/古村徽记均保留：`gameplay.png` 可看到麦、金、石、香、丝、玉字徽与「村 古村」；`stack.png` 可看到「⇄ 2 队」与右侧同格队伍列表、开拓者/卫士模型。
- `population.png` 显示总人口 1、栖梧 1 人口、+3 食物、4 回合后 +1；城市全览与 3D 城市名牌也同步显示人口/成长。
- 宗教面板换行塌缩、八文明设置卡布局等 v1.1/v1.2 修复保持不变；旧截图在信息未变化的界面继续沿用（科技/市政/国策/宗教/设置等），涉及新版本的内容已重拍。

---

## 5. 测试盲区与限制

1. **体量仍不是文明 VI**：24 科技 / 13 市政，仍远小于《文明 VI》的完整科技、市政、政体、总督、伟人、城邦、贸易、间谍、海军、世界议会与领袖体系。
2. **3D 是程序化低多边形**：真实 WebGL/Three.js 场景，但用基础几何体 + 纯色材质搭建；不是 Civ VI 的 3D 模型/材质/动画资产。
3. 浏览器自检用页面内 DOM `.click()` 与 Three.js 射线拾取；没有真实系统鼠标的逐帧 3D 拖拽/悬停 E2E 重放（当前 CUA 坐标点击受环境限制）。请在浏览器里亲手感受拖拽、滚轮与点击手感。
4. 只在 1344×908 视口检查；未测移动端/Firefox/Safari/低端集成 GPU。
5. 新加入的 7 类资源、奢侈品、古村、人口面板和同格切换已由单元测试与浏览器自检覆盖；但长期手动游玩与全部组合的平衡尚未验证。
6. 自动对局中，栖梧/曜川胜率偏高，其它文明未获胜；AI 军事扩张仍偏保守，统御胜利未出现在样本中。
7. 2D 平面俯视是备用视图，不含本轮 3D 的 HTML 标签叠加（文字产出、资源字徽、古村徽记、同格徽记只在 3D 主视图显示；悬停提示在两者都可用）。
8. 无头 Edge 在宿主环境受限；验收使用真实 Chrome 窗口，非产品运行依赖。

---

## 6. 复现命令

```powershell
# 从解压后的仓库根目录进入游戏目录
cd deepseek
node --test --test-isolation=none tests/hex-map.test.mjs tests/engine.test.mjs tests/ai.test.mjs tests/faith.test.mjs tests/map-features.test.mjs
node tools/simulate.mjs --seeds 8
node tools/faith-report.mjs
node server.mjs --port 8791

# 浏览器自检：
$env:WJ_TEST_BRIDGE='1'; node server.mjs --port 8791
# 打开 http://127.0.0.1:8791/?selftest=smoke
# 结果写入 tools/browser-selftest.json（需要 WJ_TEST_BRIDGE=1）
```

正常游玩不需要 `WJ_TEST_BRIDGE`；直接双击 `启动游戏.bat`。
