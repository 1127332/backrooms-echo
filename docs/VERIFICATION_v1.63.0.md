# v1.63.0 验证记录（按实机流程纠错：梯子 / 平衡房间 / 直管道 / 红室塌落）

日期：2027-01-02（Asia/Shanghai）

本版是针对用户反馈的纠正版，不再扩展自定义内容。此前未提交的 v1.63 Hub 公路饰面已撤回，不包含在本版中。修正四项：

1. Level 0 梯子一开始就是完整梯子；
2. 平衡陷阱是弹窗谜题终端，不是房间穿越；
3. Level 2 管道梦不是单条直走廊，而是被加了入口竖井/侧支路/死路/自造蒸汽喷口；
4. 红室通过 Level 0 的红色传送门进入，而不是从塌落地板掉下去。

## 1. 改动

### 1.1 Level 0 梯子（视觉与完成状态）
- `src/voxel3d.js` `buildTaskModel(type, done = false)`：`ladder` 未完成时只生成散落的梯子零件/半成品（轨道、横档、底板），不再显示完整梯子；`done=true` 才生成完整梯子。
- `_syncTasks`：梯子任务完成后不再移除模型，而是保留完整梯子（`keepDoneLadder`）；当完成状态变化时重建模型并隐藏发光点。其他任务仍按原逻辑在完成后移除。
- 4 块梯子零件的锁定条件没有改变。

### 1.2 Level 0 平衡陷阱改为真实房间
- `shared/mapgen.js` `carveLobby0Extras`：
  - 起点柱廊南侧新增 x=7,z=11..19 的入口走廊；
  - 新建 9×9 平衡房间 `x=3..11,z=20..28`，真实地面全部可走，但服务端只允许站在 `x=7` 的梁上；
  - `balanceRoom = { x0:3,z0:20,x1:11,z1:28,beamX:7,entryZ:19,goalZ:28,startCell:{x:7,z:19} }`。
  - pitfalls 任务从旧走廊 `(22,1)` 移动到平衡梁终点 `(7,28)`；`TASK_INFO.pitfalls.puzzle = null`，不再有平衡弹窗。
- `shared/room.js`：
  - 新增 `balance` 网络消息与 `_balanceInput`：Q 向左（tilt-0.55），E 向右（tilt+0.55）。
  - 新增 `_updateBalanceRoom(dt)`：梯子完成且站在房间内时激活；站到 `x≠7` 的坑位立即送回入口 `(7,19)`；倾斜值按方向每 2.2 秒翻转漂移，|tilt|>1 送回入口；到达 z=28 的终点自动完成 pitfalls 任务。
  - `you` 快照新增 `balanceActive`/`balanceTilt`；`_sendSnapshots` 会在跌落/重置时发回服务端位置，客户端 `applyYou` 的大跳变吸附会把人拉回入口。
- `src/game.js`：`applyYou` 读取 balance 状态；`_onKeyDown` 在 `balanceActive` 时把 Q/E 发送为 `balance` 输入（不再按普通 E 交互处理）。
- `src/main.js`：HUD 在平衡时显示“平衡梁 · 按 Q 向左 / E 向右校正 · 当前倾斜 N%”，替代旧弹出式平衡终端提示。
- `src/voxel3d.js` `_addBalanceRoom`：WebGL 覆盖暗色坑面、单条窄梁和两侧护栏；只是视觉，权威判定仍在 Room。
- 说明：`shared/puzzles.js` 仍保留可复用的 balance 谜题生成器（旧测试覆盖），但 Level 0 pitfalls 不再使用它。

### 1.3 Level 2 Pipe Dreams 改回单条直走廊
- `makePipeDreamsMeta`/`carvePipeDreams`：删除入口竖井、左侧支路、东端死路、`steamVents`/`specialProps`；仅保留 `corridor {x0:1,x1:53,z0:27,z1:28}`、西端出生 `(4,27)`、东端出口 `(53,27)`、身后 Smiler `(1,27)`；spawn yaw 朝东（π/2）。
- 为保持“直走廊而不产生额外支路”，该布局禁用 generic seam 生成；pipeDreams 的 BFS/可达性起点和 `map.start` 使用真实出生点 `(4,27)`，而不是 `(1,1)`。
- 更新 Level 2 描述、HUD/目标/HUD 任务文案：只沿笔直管道向东跑，出口在东端；不再声称左侧砖墙开口或蒸汽喷口。
- 旧 v1.55 蒸汽喷口测试替换为“Level 2 不再生成自造蒸汽喷口”的断言；旧 v1.32 侧支路/死路测试替换为直走廊断言。

### 1.4 红室改为塌落地板入口
- `shared/mapgen.js`：删除 Level 0 `red-door` portal，保留旧红门角落的 3×3 地板作为 `redFall` 陷阱，`redDoors: 0`；Level 0 红室目标抵达点 `red-arrival` 仍在。
- `shared/room.js`：新增 `_checkRedFall()`，每帧检查玩家是否踩到 `redFall` 格；踩上后广播 `floorFall` 并调用 `_enterSpecialLevel(RED_ROOM_INDEX,'redfloor', player)`，进入 Level 14；死亡返回原 Level 0 的逻辑沿用。
- `src/voxel3d.js` `_addLobbyRedFall`：在该格加暗红色洞口/红边，提示是一处塌落地板而不是门。
- 更新旧红室单测为“无红门、踩塌落地板进入红室”。

## 2. 验证

- 单元测试 **128/128** 通过（`docs/verification/unit-v1.63.0.log`）。
  - 新增 `tests/balance-room.test.js`：房间元数据、Q/E 倾斜校准、沿梁走到终点自动完成、踩出梁/失衡回到入口；并确认 pitfalls 无 `puzzle`。
  - 新增 `tests/redfall.test.js`：无 red-door portal、红室由踩塌落地板进入、返回主层记录。
  - 更新 `tests/pipedreams.test.js`、`tests/mapgen.test.js`、`tests/room.test.js`、`tests/server.test.js` 以适配直走廊/物理平衡房间/塌落地板红室。
- `e2e-single` 通过（`E2E_SINGLE_OK`）；日志含 `game-task-prompt-ladder`（未搭梯子截图）、`v164-l0-ladder-built`、`v164-l0-balance-room`、`ladder built; exit key taken`、`captured physical Level 0 balance room`、`completed direct task pitfalls`、`管道梦 cleared`。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`）；日志含 `host balance room crossing synced to guest`、`host revived in poolrooms level`。联机脚本已改为将 host 放到平衡梁终点格，由 Room 自动完成平衡任务（不再使用旧 puzzle 弹窗）。
- 截图：
  - `docs/screenshots/166-l0-ladder-unbuilt-v163.png`：未搭梯子的散件堆；
  - `docs/screenshots/167-l0-ladder-built-v163.png`：搭好后的完整梯子；
  - `docs/screenshots/168-l0-balance-room-v163.png`：真实暗坑+单条平衡梁+护栏；
  - `docs/screenshots/169-level2-straight-v163.png`：Level 2 单条向东直管道。
- 构建：`dist/index.html` **1,380,264 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,077,295 B**；外部 JS/CSS 引用 0。
- 部署：旧 pid 22228 → 新 pid **26472**；`/api/health` 为 `rooms:1, players:0`；公网 HTTP 200，页面长度 **1,323,141** 字符，含 `v1.63.0`、`v1.63 流程纠错（按实机视频）`。

## 3. 诚实边界

- 平衡房间是本版按“房间走过去的”反馈重建的近似：只有一条梁、Q/E 倾斜校准和踩空/失衡回入口；不是官方六段序列的逐帧还原，Room 的平衡漂移是简化物理。梁的视觉护栏/坑面为 WebGL 覆层，2D fallback 仍使用基础地板贴图。
- 梯子修复的是 3D 装置显示状态：未完成显示散件、完成后保留完整梯子；没有独立的搭梯动画/敲击音效，交互仍是 Press E。
- Level 2 是 2 格宽的直管道（不是 1 格宽），保留了身后 Smiler 和尽头出口；没有官方更复杂的管道/支路/黑暗段/手电拾取。没有新增蒸汽喷口或支路。
- 红室塌落点是 Level 0 旧红门角落的一格/3×3 口袋，并非全局随机地板塌落；仍无红门、无红室出口，死亡返回原主层。
- Level 0 完整实机大厅/主走廊仍不是逐帧复刻；Manila/阈限支线保留为工程化近似。其他层、阶段 C–E 与全流程仍未完成。
- 本轮修正随后提交并推送到 GitHub 的 main 分支。
