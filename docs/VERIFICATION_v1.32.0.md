# v1.32.0 验证记录（阶段 A4 · Level 2 管道梦主线）

日期：2027-01-02（Asia/Shanghai）

本轮完成的是 **阶段 A4 的 Level 2 主线结构**：Level 2 由原创泳池水泵解谜改为 Pipe Dreams 式长管道转移走廊，并接入 `Hub → Level 2 → Level 3`。这不是全流程完成；蒸汽喷口的周期伤害、独立黑暗段与手电拾取尚未实现，A5–A6 与阶段 B–E 仍未完成。

## 1. 实现

### 1.1 配置与主线

- `shared/config.js` LEVEL 2：
  - `name='管道梦'`、`subtitle='LEVEL 2 · PIPE DREAMS'`、`theme='power'`、`layout='pipedreams'`、`mapSize=55`、`exitKind='door'`。
  - `tasks=[]`、`puzzle=null`、`chaseRun=true`，配置无终端、无钥匙、无保险丝/门禁。
  - 实体只保留 `smilers:1`；`hounds/facelings/partygoers/skinstealers/bacterias/watchers` 全为 0，并同步修改 `EXTRA_ENTITY_SQUADS[2]`，避免旧池子队的 5 只实体覆盖。
  - 补给：`almonds:2`、`batteries:4`、`bandages:1`。
- 主线顺序不变：`MAIN_LEVEL_INDICES = [0,1,22,2,3,4,5,6,8,9,10,11,12,13,15,16,17,18,19,20]`；`LEVELS[2].puzzle` 由 `pipes` 改为 `null`，`pipes` 机制仍保留在 `shared/puzzles.js` 与测试中。
- `e2e-single` 的主线循环在 Level 2 没有 pending task，直接等待 `objectives.powered` 后按 E 进入 Level 3。

### 1.2 管道梦地图

`shared/mapgen.js` 新增 `makePipeDreamsMeta()` / `carvePipeDreams()`：

- 从规范出生点 `(1,1)` 向下开一条单格宽入口竖井（x=1，z=1..27），保证 BFS 仍然从 `(1,1)` 可达全图。
- 主走廊：x=1..53、z=27..28，双格宽，55 格地图实际 53 格长；x=53 尽头是死路（x=54 是边墙）。
- 左侧/北侧支路：x=40..41、z=22..27，出口固定在 `(40,22)`（Level 3 入口）；主廊继续向东到 `(53,28)` 才结束。
- 正常出生点 `(1,1)` 到侧出口寻路 70 格，大于 55 的地图边长；到主廊死路 79 格，确保“继续跑会错过出口”的结构存在。
- 返回 `map.pipeDreams` 验收字段：`entry/corridor/side/deadEnd/exitCell/spawn/spawnCell/smilerCell`。

### 1.3 开局通电、追逐与 HUD

- `shared/room.js`：
  - `this.chaseRun = Boolean(config.chaseRun)`；`objectives.powered` 初始为 `escapeRun || chaseRun`，因此无任务层 `_checkPower` 之前出口就可用。
  - `_loadLevel()` 在 `config.chaseRun` 时把单人/队伍出生放到入口竖井 `(1,17)`，面朝 +z（yaw 0），横向最多 ±0.55 米站位；不再使用 `(1,1)` 的默认起点。
  - 把地图中的 Smiler 移到 `(1,11)`，设置 `mode='chase'`、`targetId=第一个玩家`、`alert=999`、`runChaser=true`、`horde=false`，复用已有的 relentless Smiler 追击和 `_runChaserSpeed`，不改变 Level ! 的 `escapeRun`/`LEVEL_BANG_INDEX`。
  - `_objectiveLabel()` 新增 chaseRun 文案“沿管道向东跑 · 左侧砖墙开口去 Level 3 · 别停步”。
- `src/main.js`：dossier 目标与 HUD 目标新增 `chaseRun` 分支，提示“左侧砖墙开口去 LEVEL 3”，不再只显示通用‘门已解锁’。
- `index.html`：帮助总览改为官方重做前四段，加入 v1.32 A4 段；预览 L2 标签由“泳池”变“管道梦”；版本印章 `PROTOTYPE v1.32.0`。
- 复用 `power` 主题的工业棕墙体、警示条、管线/电缆壁纸与地面，整体偏暗；没有新增主题或美术体系。

### 1.4 测试

- 新增 `tests/pipedreams.test.js` 2 项：
  - Level 2 配置是 `power`/`pipedreams`、55×55、无任务无谜题、出口在侧支路，出生到出口 70 格，主廊死路更长；
  - Room 启动后 `powered=true`、玩家在 `(1,17)`、Smiler 在 `(1,11)` 且 `mode='chase'`/`runChaser=true`/target 指向玩家。
- 更新 `tests/puzzles.test.js` Level 2 puzzle 期望为 `null`；`tests/room.test.js` 移除 Level 2 的 Watcher 期望，并把 Watcher 埋伏测试改到仍含 Watcher 的 Level 12。

## 2. 验证

最终构建尺寸：

- `dist/index.html`：**1,301,782 B**
- `play.html` / `后室回声_双击即玩.html`：**11,998,813 B** 各一个
- 单元测试：**91/91 pass**

本轮实际运行：

- `node --test tests/*.test.js`：91/91 通过。
- `e2e-single.mjs`（最终 `dist`）：PASS。路径为 L0 → L1 → Hub → Level 2（无任务/无谜题，直接通关）→ Level 3 → … → L188 → 胜利；日志包含 `entered 管道梦 level`、`管道梦 cleared`、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`（最终 `dist`）：PASS，双人经 Hub 进入 Level 2 后复活/继续流程正常，`E2E_MULTIPLAYER_OK`。

本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；它们上一版本（v1.31.0）通过，且本轮改动集中在 Level 2 的配置/地图/Room 出生与 Smiler 初始化、HUD 分支与帮助页，不涉及这些测试的层级路径。`e2e-single` 已覆盖全部 20 个主线层级的换层与出口。

日志：`docs/verification/*-v1.32.0.log`（本轮只有 unit/build/single/multiplayer；其他回归日志仍见 v1.31.0 归档）。

## 3. 部署

- 旧 pid 25040 停止，新 pid **20848**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,259,157 字符，包含 `v1.32.0`、`v1.32 阶段 A4`、`管道梦`。
- 构建/测试产物日志：`unit-v1.32.0.log`、`build-v1.32.0.log`、`e2e-single-v1.32.0.log`、`e2e-multiplayer-v1.32.0.log`。
- 截图：`docs/screenshots/123-pipedreams-arrival-v132.png`、`124-pipedreams-corridor-v132.png`。
- 未执行 git commit / push。

## 4. 诚实边界与未完成项

- 这是 **A4 的主线结构**，不是完整官方 Pipe Dreams：
  - **蒸汽喷口周期伤害未做**：官方走廊中的蒸汽爆发/等待节奏尚未实现；
  - **独立黑暗段与手电拾取未做**：`power` 主题整体偏暗，有 4 个备用电池补给，但没有强制黑暗区、独立手电道具或照亮前后的段落切换；
  - 官方第二遍返回 Level Fun 的彩色梯子分支未做，目前只有去 Level 3 的主线出口；
  - Smiler 使用现有 `runChaser` 追击；手电仍可钉住/逼退 Smiler，和官方“不要回头、不要照它”的压迫感不完全一致。
- Level 2 现在没有 `pipes` 管道连接谜题，这是按官方“转移层”定位改的；`pipes` 机制仍保留在共享谜题库和测试中，但主线中暂时没有层级使用它。
- A5 Level 3 Electrical Station、A6 Level 4 Abandoned Office 与阶段 B–E 仍未做；总目标继续保持 active。
- `e2e-single` 的出口交互仍由测试先把玩家传送到出口旁再按 E，不是从出生点一路实时跑到侧出口；玩家出生与 Smiler 初始追击由单独的 Room 单测验证。
