# v1.47.0 验证记录（铰链门动画 + 可关门躲实体）

日期：2027-01-02（Asia/Shanghai）

用户反馈 v1.46 的门“推开没动画还消失、不能关上躲实体”，并要求先看 B 站全流程教学再改。本轮把门从“开关即删墙格”升级成带铰链动画、可反复开关、关闭后封路/挡视线的真实门；同时抓取并查看了 B 站参考视频中 LEVEL 5 酒店段（P6）的部分实机画面，纠正了上一版对酒店布局的误判。

## 1. B 站参考视频核对

- 用户指定视频：`https://www.bilibili.com/video/BV1F2496RE2n/`
  - 标题：全网首发【逃离后室】新版本！全网最详细攻略、全结局、保姆级全关卡教学！新增Level 421塑料马里亚纳！Escape the Backrooms
  - 公开元数据：`aid=117167328599557`，总时长 9611s（约 160 分钟），共 **36 个分 P**。
  - 其中 LEVEL 5：P6「level5 酒店」170s、P7「level5旅馆」208s、P8「level5锅炉房」124s（cid 41321694312 / 41321694580 / 41321694809）。
  - 直接打开 B 站网页返回验证码页，但公开 API 元数据可用；用 `ffmpeg` 带 Referer/User-Agent 抓到了 P6 的一段低清视频（25 秒样本，2.7 MB）并抽帧。本地参考：`docs/reference/bili-level5-p6-contact.jpg`（每 2 秒一帧，共 13 帧拼接）。
- P6 开头画面实际内容：**豪华酒店大堂**——大理石/木饰面柱、红色花纹地毯、吊灯、皮沙发和扶手椅、墙上带金框的画像、柜台/吧台上的绿色瓶装物、多个房间入口；不是一条单纯的狭长走廊。P6 还出现画像排序（从年龄小到大）与柜台杀虫剂场景。
- 结论：上一版 v1.45–v1.46 按单张“窄走廊”实机图把 LEVEL 5 做成走廊+6 间客房，只覆盖了实机酒店的一部分，**不是完整 LEVEL 5**。完整版应包含大堂（柱、沙发、画像墙）、多间厅室、旅馆客房与锅炉房等；本轮先把门机制做对，完整大堂/多房间布局列入后续重做，不再用单一走廊冒充整层。
- 限制：我只抓取并查看了 P6 开头 25 秒的抽帧及 P6–P8 的标题/时长/分段信息，没有看完 160 分钟全片，也没有把 P7/P8 与全部 36 P 逐帧看完；不能声称“整片看完”。P6–P8 的完整画面核对仍是后续工作。

## 2. 门系统改造

### 2.1 服务端状态机（`shared/room.js`）

- 新增常量：`SIDE_DOOR_OPEN_SECONDS = 0.55`、`SIDE_DOOR_CLOSE_SECONDS = 0.55`。
- 每个 `sideDoor` 增加 `state`（`closed/opening/open/closing`）与 `progress`（0..1）。
- `_loadLevel()` 初始化：`opened ? open/progress1 : closed/progress0`。
- 打开：`_openSideDoor()` 置 `state='opening'`、`progress=0`、`opened=true`，并立即把门格 grid 改为 0（碰撞先开放，门扇继续摆动）。
- 关闭：`_closeSideDoor()` 检查 `_doorEntityInWay(door)`（玩家/怪物是否在门格世界范围内，带 margin），通过后置 `state='closing'`、`progress=1`，**grid 仍保持 0**；只有摆动结束才把 grid 改回 1 并 `opened=false`。
- `_updateSideDoors(dt)` 在 `Room.update()` 中每 tick 更新：
  - `opening`：progress += dt/0.55，到 1 → `open`；
  - `closing`：progress -= dt/0.55，到 0 时再次检查门口；若被挡住则 `state='open'`、再打开（不夹人），否则 `state='closed'`、`opened=false`、grid 改 1，并发出 `sideDoorClosed` 事件。
- `_toggleSideDoor()`：open 状态按 E → 关闭；closed 状态按 E → 打开；opening/closing 动画中忽略重复输入。
- `_tryInteract()` 现在对所有层生效：支持客户端传来的 `doorId`（服务器按到 `panelX/panelZ` 的距离 ≤ `PLAYER.INTERACT_RANGE + 0.8` 校验），也保留就近兜底；`_nearbySideDoor()` 跳过动画中的门，允许对打开的门再次交互。
- 事件：`sideDoorOpened` 保留（带 label），新增 `sideDoorClosing` / `sideDoorClosed`。快照中的 `sideDoors` 现在包含 `opened/state/progress`。
- 关门后的 grid 门格为 1：怪物寻路（findPath）和视线（hasLineOfSight）都使用这张网格，因此关门真的能阻断视线与追击，而不是只做视觉动画。

### 2.2 客户端渲染与输入

- `src/game.js`：
  - 加载地图时初始化 `state/progress`；每帧快照更新 `state/progress/opened`；`opened` 变化时把 grid 门格改成 0/1 并触发 voxel 世界重建（开门时移除墙、关门完成时恢复墙）。
  - 本地 `progress` 在 20Hz 快照间继续平滑推进；服务端状态切换或进度差 >0.25 时重新对齐。
  - `_nearbySideDoor()` 改为按视线点积选门，允许已打开的门（用于关门），跳过 opening/closing。
  - 交互提示：关闭状态显示“推开房门 201 号客房”；打开状态显示“关上门 201 号客房 · 门已打开，再按 E 可关上，挡住实体视线与追击”。
  - 按 E 时发送 `{ t:'interact', doorId }`。
- `src/voxel3d.js`：
  - `_buildSideDoors()` 不再跳过 `opened` 的门；门框固定，门扇挂在左侧铰链 `door-leaf-pivot` 上，关=0°，开≈100.8°（`π*0.56`）。门被打开后门扇仍在场景中并转入房间，绝不“消失”。
  - `_syncSideDoors(game, dt)` 在渲染循环中按 `state/progress` 平滑转动铰链；打开/关闭摆动 0.55s。
  - 门扇增加凸起嵌板、黄铜把手和门牌底板，摆动时方向清晰可读。
- `src/main.js`：`sideDoorOpened` 事件设置 `state='opening'/progress=0`；新增 `sideDoorClosed` 事件把门状态、grid 门格和 voxel 世界同步回来。
- 兼容：LEVEL ! 的 8 扇侧门使用同一状态机与铰链渲染（标记红叉的门也会转动并可关闭）；`panelX/panelZ` 继续兼容 z 法线与 x 法线两种门墙。

## 3. 验证

- 单元测试：**113/113** 通过（`docs/verification/unit-v1.47.0.log`）。
  - `tests/hotel.test.js` v1.46 用例扩展为 v1.47 门生命周期：
    - 6 扇客房门初始关闭且门格为墙、房间不可达；
    - 逐个按 E 打开 → `opened=true`、grid=0、房间可进入；
    - 等待 0.7s（3×0.2s）后全部 `state=open`；
    - 站在门前按 E → `state=closing`，`opened` 仍为 true、grid 仍为 0（摆动期间不封门）；
    - 再等待 0.7s → `state=closed`、`opened=false`、grid=1；`findPath` 从出生点到房间为空（封路）；`hasLineOfSight` 从走廊到房间为 false（怪物视线被挡，可躲藏）；
    - 再按 E 重新打开；玩家站在门格中心时按 E → 关门被拒绝，`state` 仍为 `open`、grid=0（不夹人）。
  - 其余 112 项单测（含 v1.24 744 张图循环覆盖、The Hub/Level Fun/运动层/翻新层等）全部通过。
- 浏览器 e2e（`scripts/e2e-single.mjs`）新增/更新：
  - 201 门前：确认关闭、门格为墙 → 截图；
  - 按 E → 等待服务器 `opened=true` 且 grid=0 → 截图（门扇开启仍可见）；
  - 进入房间拍家具；
  - 回到走廊再按 E → 等待 `state=closed`、`opened=false`、grid=1 → 截图关闭完成。
  - 日志：`opened real 201 号客房 with E; door cell is now walkable`、`entered furnished hotel room 201`、`closed 201 again; door cell restored to wall`、`恐怖旅馆 cleared`、`E2E_SINGLE_OK`。
- 构建：`npm run build` 成功；`dist/index.html` **1,350,147 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,047,178 B**。
- `e2e-single`、`e2e-multiplayer` 全部通过。未重复运行 `v128/v125/v126/v122/save/v127/lowspec`。

## 4. 部署与公网

- 旧 pid 25344 → 新 pid **9580**（`node server/index.js`，8787）。
- `/api/health`：`rooms:1, players:0`；`saves/` 1 个真实存档。
- 公网 <https://desktop-78mme3q.tail8be3c9.ts.net/>：HTTP 200，页面长度 **1,298,390** 字符；包含 `v1.47.0`、`v1.47 铰链门与关门掩护`、`data-level="24"`。
- 归档：`docs/verification/*-v1.47.0.log`、`docs/verification/public-page-v1.47.0.log`；
  - `docs/screenshots/152-hotel-door-closing-v147.png`（关门中途，门扇斜转）
  - `docs/screenshots/153-hotel-door-open-leaf-v147.png`（开门完成，门扇在房内可见）
  - `docs/screenshots/154-hotel-door-closed-again-v147.png`（再次关闭后门格恢复为墙）
  - `docs/screenshots/155-hotel-room-inside-v147.png`（3×3 客房家具）
  - `docs/reference/bili-level5-p6-contact.jpg`（B 站 P6 开头 25 秒抽帧参考）

## 5. 诚实边界（本轮仍未解决）

- 门现在能转开/转关、可被 E 反复切换、关门封路+挡视线；但：
  - 235 号房没有接入实机“Room 235 门码/挂锁”开门条件，仍是一扇可自由开关的房门；三段 keypad 仍是走廊机关。
  - 门扇没有铰链物理/门把交互动画/音效细节（音效仅沿用 doorUnlock），没有门缝透视/门边探头；碰撞为格子布尔值，不是逐三角门扇碰撞。
  - 玩家在摆门中途走进门口会让门在结束时不关闭（自动弹回），这是为不夹人做的折中；不是原版门扇把玩家推开的物理。
  - 低配 Canvas fallback 没有 3D 铰链门扇动画（门状态/碰撞逻辑仍生效）；铰链动画在默认 WebGL 渲染器验证。
  - LEVEL 5 的完整实机布局仍未复刻：B 站 P6 已证明原版是大堂+多厅室+走廊的酒店，而当前只有“北侧小大厅+单格走廊+6 间 3×3 客房+锅炉房房间”。P7/P8 与完整大堂、全部房间尚未逐帧核对/重做。
  - The Hub、The End、Level Fun、Level 1、Level 421 等其它层仍是旧简化地图，全流程/全地图复刻远未完成。
- 未执行 git commit/push。
