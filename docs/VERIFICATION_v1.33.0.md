# v1.33.0 验证记录（阶段 A5 · Level 3 电力站主线）

日期：2027-01-02（Asia/Shanghai）

本轮完成的是 **阶段 A5 的 Level 3 主线结构**：Level 3 由原创“青草方庭”改为 Electrical Station（电力站）三区九个断路器 + 两支 Hound + 手电压制。这不是全流程完成；官方站的完整爬行通道/通风口、更多实体与后续楼层仍未实现。

## 1. 实现

### 1.1 配置与主线

- `shared/config.js` LEVEL 3：
  - `name='电力站'`、`subtitle='LEVEL 3 · ELECTRICAL STATION'`、`theme='power'`、`layout='electrical'`、`mapSize=45`、`exitKind='door'`。
  - `tasks=[{type:'breaker',count:9}]`、`puzzle=null`、`houndLightRepel=true`。
  - 实体：`hounds=2`、`smilers=0`、`facelings/partygoers/skinstealers/bacterias/clumps/deathmoths/watchers/kitties=0`；同步修改 `EXTRA_ENTITY_SQUADS[3]`，避免旧方庭的 5 只实体覆盖。
  - 补给：`almonds=2`、`batteries=4`、`bandages=1`。
- 新增 `TASK_INFO.breaker`：`name='断路器'`、`action='合上断路器'`、`verb='拉下闸刀'`、`mount='wall'`、`puzzle=null`。任务不是谜题，靠近按 E 即可拉闸。
- 主线顺序不变（20 章）；`LEVELS[3].puzzle` 由 `simon` 改为 `null`，`simon` 机制仍保留在共享谜题库，并被圣堂等其它层级使用。
- 现有 `voxel3d.js` 的 `breaker` 模型和 Canvas `breaker` 像素贴图直接复用，没有新增美术系统。

### 1.2 三区地图

`shared/mapgen.js` 新增 `makeElectricalMeta()` / `carveElectrical()`：

- 45×45 的 open hall 内部，在 `x=floor(size/3)=15` 与 `x=floor(2*size/3)=30` 各建一条完整隔墙；每道墙在 `z=12..13` 与 `z=30..31` 各留两个门洞，共 4 个门洞，串起西、中、东三区。
- 每区 3 个固定断路器格：
  - 西区：`(1,7)`、`(14,7)`、`(7,43)`；
  - 中区：`(16,7)`、`(29,7)`、`(22,43)`；
  - 东区：`(31,7)`、`(43,20)`、`(37,43)`。
- 9 个格子都紧贴墙（外边界或隔墙），`TASK_INFO.breaker.mount='wall'` 的任务生成逻辑能正确得到墙面法线。
- `map.tasks` 按 西→中→东 的固定顺序生成 9 个 `breaker` 任务，每个 `puzzle=null`；`map.electrical` 返回 `wallA/wallB/zones/doors/breakerCells` 供验收。
- 默认出口由最远可达格选出为 `(43,43)`；从 `(1,1)` 到出口寻路 84 格，大于地图边长 45。

### 1.3 任务推进与 Hound 手电压制

- `shared/room.js`：
  - `this.houndLightRepel = Boolean(config.houndLightRepel)`。
  - `_updateHound()` 开头新增本层专属手电判定：遍历存活且非出生保护的玩家；玩家 `flash && battery>0`、距离 ≤14、有视线、`dot > 0.9` 时，`hound.lit=true` 并立即 return（不移动、不攻击）。光束移开后 `lit=false`，Hound 恢复追击。
  - 判定只在 `houndLightRepel` 为 true 的层级启用，不改变其它层的 Hound 行为。
- 9 个 `breaker` 任务全部是 direct interact；`_completeTask` 通用逻辑累计 `objectives.tasks.done`，第 9 个完成后 `_checkPower` 置 `powered=true`，出口可交互。
- HUD/目标：`TASK_INFO.breaker` 自动生成“合上断路器 ×9 / 0/9”；没有额外专属 HUD 分支。
- `index.html`：帮助总览改为官方流程重做前五段（加入电力站），新增 v1.33 A5 说明；预览 L3 标签由“方庭”改为“电力站”；版本印章 `PROTOTYPE v1.33.0`。

### 1.4 测试

- 新增 `tests/electrical.test.js` 2 项：
  - 配置、三区、9 个断路器位置/顺序、隔墙门洞、Hound=2/Smiler=0、出口寻路；
  - Room 启动 9 个任务全部解锁、逐个 E 交互完成后 `powered=true`；Hound 在正面手电照射下 `lit=true` 且位置不变，关灯后恢复移动。
- 更新 `tests/puzzles.test.js` Level 3 的 puzzle 期望为 `null`；`tests/room.test.js` 把 Level 3 实体期望由 deathmoth 改为 hound；`e2e-single` 主线名称和截图映射同步。

## 2. 验证

最终构建尺寸：

- `dist/index.html`：**1,303,915 B**
- `play.html` / `后室回声_双击即玩.html`：**12,000,946 B** 各一个
- 单元测试：**93/93 pass**

本轮实际运行（最终 `dist`）：

- `node --test tests/*.test.js`：93/93 通过。
- `e2e-single.mjs`：PASS。日志包含 9 次 `completed direct task breaker`、`电力站 cleared`、后续 Level 4 → … → Level 188 → 胜利、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`：PASS，`E2E_MULTIPLAYER_OK`（该脚本终止于 Level 2，未进入 Level 3）。

本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其 v1.31/v1.32 通过记录仍有效，本轮改动集中在 Level 3 的配置/地图/任务/手电判定与帮助页。`e2e-single` 已覆盖全部 20 个主线层级的换层与出口。

日志：`docs/verification/*-v1.33.0.log`（本轮 unit/build/single/multiplayer）。

## 3. 部署

- 旧 pid 20848 停止，新 pid **15740**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,260,948 字符，包含 `v1.33.0`、`v1.33 阶段 A5`、`电力站`。
- 产物：`dist/index.html` 1,303,915 B；`play.html`/`后室回声_双击即玩.html` 各 12,000,946 B。
- 截图：`docs/screenshots/125-electrical-station-arrival-v133.png`、`126-electrical-station-hall-v133.png`。
- 未执行 git commit / push。

## 4. 诚实边界与未完成项

- 这是 **A5 的主线结构**，不是完整官方 Electrical Station：
  - 没有可爬行的通风管/爬行空间、官方站的全部房间细节与实体编排；
  - Hound 手电是“正面照射时钉住，移开恢复追击”的简化判定，没有独立的恐惧值、耐力条或驱退后的撤退演出；
  - 9 个断路器复用既有 breaker 模型/贴图，未做独立合闸动画或区域供电视觉变化；
  - 三个区是两道带门隔墙分隔的 open hall，不是官方完整三层/多房间电气站。
- Level 3 不再使用 `simon` 谜题（机制仍保留，圣堂等其它层级仍使用）；主线目前没有使用 `pipes` 谜题。
- A6 Level 4 Abandoned Office（计数椅子/桌子/饮水机/书得门码）与阶段 B–E 仍未做；总目标继续保持 active。
- `e2e-single` 的 9 个断路器由测试按任务列表顺序传送到断路器前按 E；Hound 手电钉住由 Room 单测验证，未在整局 e2e 中做实际鼠标瞄准测试。
