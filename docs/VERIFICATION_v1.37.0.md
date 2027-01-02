# v1.37.0 验证记录（阶段 B2 · Level Fun 桌下躲藏与滑梯出口）

日期：2027-01-02（Asia/Shanghai）

本轮完成的是 **阶段 B2 的 Level Fun 主线段**：把 current index 5 的原创“享乐层蛋糕滑块”改为官方风格的 stealth 派对大厅——4 名派对客、16 张可躲藏的蛋糕桌、自动通电的彩色滑梯出口。仍不是完整官方 Level Fun：派对房选门/气球等玩法未做，Canvas 退路的滑梯仍用门的像素贴图，出口固定一个。

## 1. 实现

### 1.1 配置与实体

- `shared/config.js` LEVEL 5（index 5，显示仍为 `LEVEL FUN`）：
  - `theme='fun'`、`layout='levelfun'`、`mapSize=37`、`noThemeProps=true`。
  - `tasks=[]`、`puzzle=null`、`autoPowered=true`、`exitKind='slide'`、`exitName='彩色滑梯'`。
  - 实体只保留 `partygoers=4`；`hounds/smilers/facelings/party_hosts/watchers/skinstealers/bacterias/jesters/kitties=0`，并同步修改 `EXTRA_ENTITY_SQUADS[5]`。
  - 补给：3 杏仁水、2 电池、2 绷带、1 镇静剂、2 能量饮料。
- `shared/room.js`：
  - `objectives.powered` 增加 `config.autoPowered`，所以无任务层开局即通电。
  - 新增 `_inTableHide(player)`：按 `map.tableHides`（世界坐标 x/z + 半径 1.75）判定玩家是否在桌下。
  - `_updateHound()`：若 partygoer 当前目标在桌下且 `crouching`，清空 target/mode 回 patrol；检测循环对 `hound.type==='partygoer' && player.crouching && _inTableHide(player)` 直接跳过。站起来离开桌下会重新被发现。
  - `_objectiveLabel()` 增加 levelfun 提示：“蹲到蛋糕桌下躲派对客 · 找到白瓷砖房的彩色滑梯”。
- `src/main.js`：dossier 与 HUD 目标增加 levelfun 文案（桌下躲藏、彩色滑梯去 Poolrooms）。
- `src/game.js`：出口文案支持 `exitKind='slide'`：动作“滑入彩色滑梯”，名词“滑梯”，下一层提示指向 Poolrooms 的水声。
- `src/voxel3d.js`：`_buildExitProp('slide')` 新增橙黄色滑梯管、青黄相间环、黑色内洞、EXIT 牌与动态光晕；更新循环对 `slide` 控制光晕/内洞颜色。Canvas 2D 出口仍使用原 door 像素贴图（见边界）。

### 1.2 地图、固定桌与出口

`shared/mapgen.js` 新增 `makeLevelFunMeta()` / `carveLevelFun()`：

- `carveLevelFun` 使用 `carveOpenHall`（37×37 开放派对大厅），但客户端 `noThemeProps` 关闭随机 fun 家具，避免出现不可躲藏的随机桌子。
- 固定 16 张蛋糕桌：`x/z` 均按 7,14,21,28 的 4×4 网格；每张桌在 `map.tableHides` 里有 `{x,z,r:1.75}`，`map.specialProps` 里有对应 `cakeTable`。
- 另有 5 个气球（四角 + 北墙中）与 3 个礼物盒（西/东/南中）固定装饰，共 24 个 specialProps；随机补给会避开全部桌格。
- 出口强制在 `(34,34)`（东南角），`exitKind='slide'`；从 `(1,1)` 到出口寻路 66 格，大于地图边长 37。
- HUD/目标显示 `LEVEL 08 / 21`（level Fun 在主线的第 8 个位置），不再有蛋糕滑块任务。

### 1.3 测试

- 新增 `tests/levelfun.test.js` 2 项：
  - 配置/地图：`layout='levelfun'`、`autoPowered=true`、`exitKind='slide'`、4 名 Partygoer、无 Hound/Smiler、16 张桌、`tableHides=16`、5 气球 + 3 礼物、出口 `(34,34)`、寻路 > 37；
  - Room：开局 `powered=true`、tasks=0；玩家蹲在桌下时 Partygoer 不检测；站起来后 targetId='p1'/chase；再蹲下时清空 target/mode 回 patrol。
- `tests/puzzles.test.js` 中 Level Fun 的 puzzle 期望由 `sliding` 改为 `null`（sliding 机制与 toyroom/partyhall 等其它层仍保留）。
- `tests/room.test.js` 的开发者模式 Level Fun 期望由 cake/sliding 改为 `LEVELS[5].layout==='levelfun'`、`autoPowered`、4 名 Partygoer、无任务；`tests/room.test.js` 的 completeObjectives 仍覆盖主线。
- `e2e-single` 的 Level 5 开发者断言改为 `layout=levelfun`、`exitKind=slide`、tasks=0、powered=true；主线循环直接 `useExit`，仍覆盖到后续 21 章。

## 2. 验证

最终构建（最终 `dist`）：

- 单元测试：**99/99 pass**
- `e2e-single.mjs`：PASS，日志包含 `entered 享乐层 level`、`享乐层 cleared`、后续 Level 6 → … → 第 21 章胜利、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`：PASS，`E2E_MULTIPLAYER_OK`（脚本终止于 Level 2）。
- 本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其 v1.31–v1.36 通过记录仍有效，改动集中在 Level Fun 配置/地图/Room 躲藏与滑梯出口、帮助页。

构建尺寸：

- `dist/index.html`：**1,318,801 B**
- `play.html` / `后室回声_双击即玩.html`：**12,015,832 B** 各一个

日志：`docs/verification/*-v1.37.0.log`。

## 3. 部署

- 旧 pid 19064 停止，新 pid **18592**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,272,808 字符，包含 `v1.37.0`、`v1.37 阶段 B2`、`彩色滑梯`。
- 截图：`docs/screenshots/131-levelfun-arena-v137.png`（派对大厅与固定桌）/ `132-levelfun-arrival-v137.png`（到达界面）。
- 未执行 git commit / push。

## 4. 诚实边界

- 这是 **B2 的 Level Fun 主线段**，不是完整官方 Level Fun：
  - 没有“派对房选门/气球房/更多门后分支”；出口固定为东南角一个滑梯；
  - 桌子是固定可躲藏点，16 张桌在 37×37 大厅中较稀疏；官方多房间/走廊布局未复刻；
  - 蹲桌下只实现“派对客丢失目标/停止追逐”的简化；没有官方“看见你钻进去仍会抓”的细节、没有桌子移动/物理阻挡；
  - 4 名 Partygoer 复用现有巡逻/追逐 AI，没有新增派对客动画或声音；
  - WebGL 滑梯有新模型；Canvas 2D 的出口仍使用 door 像素贴图，不是独立滑梯像素画。
- `e2e-single` 仅通过 `useExit()` 到达并触发滑梯；桌下躲藏由 Room 单测验证，没有在整局 e2e 中做真实派对客追逐/蹲藏操作。
- 阶段 B 其余项（Afterparty、37、! 官方对齐、The End、94、6 LiDAR 等）与阶段 C–E 仍未做；总目标 active。
