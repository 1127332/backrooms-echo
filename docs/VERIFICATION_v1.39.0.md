# v1.39.0 验证记录（阶段 B4 · Level 6 熄灯层）

日期：2027-01-02（Asia/Shanghai）

本轮完成的是 **阶段 B4 的 Level 6 熄灯层主线段**：把 current index 6 的原创“静默办公层/档案排序”改为官方 Lights Out 风格的极暗迷宫、LiDAR 雷达揭示与盲眼 Wretch 蹲藏。仍不是完整官方 Level 6：没有真正的 3D 点云 LiDAR、扫描器电量/拾取流程、闪烁灯房与完整工业设施。

## 1. 实现

### 1.1 配置、主线与实体

- `shared/config.js` LEVEL 6（index 6）：
  - `name='熄灯层'`、`subtitle='LEVEL 6 · LIGHTS OUT'`、`theme='lightsout'`、`layout='maze'`、`mapSize=47`。
  - `tasks=[]`、`puzzle=null`、`autoPowered=true`、`exitKind='door'`、`exitName='亮灯走廊'`。
  - `wretchBlind=true`、`lidarReveal=7`、`wretches=1`；`hounds/smilers/facelings/partygoers/skinstealers/bacterias/watchers` 全为 0；同步修改 `EXTRA_ENTITY_SQUADS[6]`。
  - 补给 2 杏仁水、4 电池、2 绷带。
- 主线仍为 22 章；Level 6 的位置不变（Level 37 → Level 6 → Level 8），既有 `nextMainLevelIndex` 不需改动。
- 旧 `files` 任务与 ordering 谜题从 Level 6 移除；ordering 机制仍被恐怖旅馆画像墙等使用。

### 1.2 `lightsout` 极暗主题

- `src/textures.js`：
  - 新增 `PALETTES.lightsout`：极低 ambient(0.22)、很暗 fog([4,5,6])、fogK 0.04、floorLum 0.28、ceilLum 0.16、低 lit/lamp 比例；
  - `surfaceBuilders.lightsout = surfaceBuilders.office`（复用办公室墙/地/天花板贴图，仅压暗）；
  - `THEME_PROPS.lightsout = THEME_PROPS.office`（随机办公道具在暗层仍可见）。
- `src/voxel3d.js`：
  - 新增 `LOOKS.lightsout`：fog 0x030405、fogDensity 0.055、hemiIntensity 0.22、lightIntensity 2、flashIntensity 30；
  - `litMod=1000`，只保留 `(1,1)` 出生格的顶部灯，不再每格亮荧光灯；
  - 手电仍可用（flashIntensity 30），否则几乎全黑。
- 初始截图确认：画面只有出生格顶部一盏灯与手电/UI，走廊与地面基本为全黑。

### 1.3 LiDAR（雷达）与盲眼 Wretch

- `src/game.js`：
  - `_revealAround()` 的探索半径从固定 3 改为 `this.levelInfo?.lidarReveal ?? 3`；Level 6 为 7，即 LiDAR 揭示范围扩大到 7 格。
  - 现有 `M` 小地图/雷达直接作为扫描器：已绘制 explored 区域的地板/墙线、出口、任务、道具和怪物红点；LiDAR 只扩大揭示半径，不新建第二套渲染。
- `shared/room.js`：
  - `_loadLevel()` 读取 `config.wretchBlind` 到 `this.wretchBlind`。
  - `_updateHound()`：Wretch 的 `sightRange=0`（盲眼）；`player.crouching` 时跳过 Wretch 检测；已有 Wretch 目标若蹲下，清空 target/mode 回 patrol；站立/走动仍会通过脚步声被听到并进入 chase（Wretch profile hears=true、noiseScale=1.5）。
  - `_objectiveLabel()` 返回“按 M 看 LiDAR 雷达 · 蹲行避开盲眼 Wretch · 找到亮灯走廊”。
- `src/main.js`：dossier 与 HUD 增加 wretchBlind 提示（按 M 看 LiDAR 雷达、蹲下避开、找亮灯走廊）；dossier 分支排在通用 autoPowered 之前。

### 1.4 测试

- 新增 `tests/lightsout.test.js` 2 项：
  - 配置/地图：theme/layout/mapSize=47、autoPowered、exitName='亮灯走廊'、wretchBlind、lidarReveal=7、tasks=0、puzzle=null、monsters 只有 1 只 wretch、出口寻路 > 47；
  - Room：开局 powered=true/tasks=0；玩家蹲下静止时 Wretch 不检测；站起并 moving 后 targetId='p1'/mode chase；再次蹲下清空 target/mode patrol。
- 更新 `tests/puzzles.test.js` Level 6 puzzle 期望 `ordering→null`；`tests/room.test.js` 开发者模式实体测试从 Level 6 取 skinstealer/bacteria 分别改到 Level 1/Level 8；`e2e-single` levelNames[6] 改为“熄灯层”，移除 `puzzle-ordering` 截图映射。
- 全量单元：**103/103 pass**。

## 2. 验证

本轮实际运行（最终 `dist`）：

- `node --test tests/*.test.js`：**103/103 pass**。
- `e2e-single.mjs`：PASS，日志包含 `entered 熄灯层 level`、`熄灯层 cleared`、随后 Level 8 → … → 22 章胜利、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`：PASS，`E2E_MULTIPLAYER_OK`（终止于 Level 2，不进入 Level 6）。
- 本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其 v1.31–v1.38 记录仍有效，改动集中在 Level 6 主题/配置/Room 盲眼 Wretch/雷达揭示与帮助页。

构建尺寸：

- `dist/index.html`：**1,322,302 B**
- `play.html` / `后室回声_双击即玩.html`：**12,019,333 B** 各一个

日志：`docs/verification/*-v1.39.0.log`。

## 3. 部署

- 旧 pid 6268 停止，新 pid **18492**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,275,357 字符，包含 `v1.39.0`、`v1.39 阶段 B4`、`熄灯层`。
- 截图：`docs/screenshots/135-lightsout-maze-v139.png`（全黑迷宫与出生格顶灯）、`136-lightsout-arrival-v139.png`（到达界面）。
- 未执行 git commit / push。

## 4. 诚实边界

- 这是 **B4 的 Level 6 主线段**，不是完整官方 Lights Out：
  - LiDAR 不是独立手持扫描器/3D 点云：它复用现有 M 键雷达，仅把 Level 6 的揭示半径从 3 格扩到 7 格，并绘制墙线/怪物红点；没有扫描器拾取、电量消耗、点云贴墙动画或蜂鸣频率；
  - Wretch 只是现有 Wretch AI 的 `wretchBlind` 简化：视线距离 0，蹲下跳过检测并清目标；没有独立盲眼巡逻寻路、近距离嗅探/碰撞或官方具体刷新；
  - 没有“闪烁灯房/设备房拿扫描器”的房间流程；Level 6 是 47×47 默认迷宫，随机办公道具；
  - 出口为普通 door 模型，只是 `exitName='亮灯走廊'` 与目标文案，没有单独亮灯走廊房间；
  - Canvas 2D 回退的 `lightsout` 主题复用 office 贴图与 palette，但像素光栅不一定达到 WebGL 的极暗效果；LiDAR 的雷达揭示规则在 Canvas/WebGL 一致。
- 阶段 B 其余项（Afterparty、Level ! 官方对齐、The End、Level 94 等）与阶段 C–E 仍未做；总目标 active。
- `e2e-single` 仅通过 `useExit()` 到达并触发出口；LiDAR 半径、Wretch 蹲藏由单测/源码检查，没有在整局 e2e 中做真实 Wretch 追逐操作。
