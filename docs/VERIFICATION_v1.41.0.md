# v1.41.0 验证记录（阶段 B6 · Level 94 Motion）

日期：2027-01-02（Asia/Shanghai）

本轮完成的是 **阶段 B6 的 Level 94 Motion 主线段**：在 The End（26）与 Level 6（6）之间新增 index 27、显示 LEVEL 94 的 Motion 露天庭院；4 个立方机关全部启动后触发 Animated King 100 秒生存锁定，计时归零才给城堡大门通电。主线因此从 24 章扩为 **25 章**。仍不是完整官方 Level 94：没有独立 Animated King 模型/AI、四个立方谜题、昼夜切换与完整城堡内部。

## 1. 实现

- `shared/config.js` 末尾新增 `LEVELS[27]`：
  - `displayIndex='94'`、`name='Motion'`、`subtitle='LEVEL 94 · MOTION'`、`theme='courtyard'`、`openYard=true`、`mapSize=45`。
  - `tasks=[{type:'motioncube',count:4}]`、`puzzle=null`、`kingSurvival=100`、`exitKind='door'`、`exitName='城堡大门'`。
  - 实体 Hound ×1、Smiler ×1；补给 2 杏仁水、3 电池、1 绷带。
- `MAIN_LEVEL_INDICES` 改为 `[0,1,22,2,3,4,24,5,25,7,26,27,6,8,9,10,11,12,13,15,16,17,18,19,20]`（25 章）；`nextMainLevelIndex(26)=27`、`27→6`。
- 新增 `TASK_INFO.motioncube`：`name='Motion 立方机关'`、`action='启动立方机关'`、`verb='拍下立方机关'`、`mount='floor'`、`puzzle=null`。
- 地图复用 `openYard` 分支的 45×45 庭院（草地、围墙、建筑、泳池等 courtyard 场景）；4 个任务由通用 `pickCell` 放置，无固定坐标；所有任务可步行到达、出口寻路 > 45。
- `shared/room.js` King 计时：
  - objectives 新增 `kingNeed=config.kingSurvival`、`kingRemaining`、`kingStarted=false`。
  - `_checkPower()` 在所有任务/资源 ready 且尚未 powered 时，若 `kingNeed>0`：第一次调用置 `kingStarted=true`、`kingRemaining=kingNeed`、广播“Animated King 苏醒 · 撑过 100 秒”，然后返回 false（不打开出口）；计时未归零前重复调用都返回 false；归零后才置 `powered=true` 并广播 doorOpen。
  - `update(dt)` 中当 `kingStarted && !powered && kingRemaining>0` 时按 dt 递减；降到 0 调 `_checkPower(true)` 并发送快照。
  - 这意味着第 4 个立方机关完成时只启动计时，不会立刻通电；HUD 目标显示剩余秒数。
- `src/main.js`：
  - dossier 目标部分追加“撑过 Animated King 100 秒”；
  - HUD 新增 `info.kingSurvival && objectives.kingStarted && !powered` 分支，实时显示“Animated King 苏醒 · 撑过剩余 N 秒，城堡大门才会解锁”。
- 预览/帮助：
  - 新增 `data-level="27"` 的 `L94 Motion` 预览标签（位于 END 与 L6 之间）；
  - 帮助总览改为主线 25 层级 / 官方重做前十三段，并新增 v1.41 B6 段；版本 `PROTOTYPE v1.41.0`。

## 2. 验证

- 新增 `tests/motion.test.js` 2 项：
  - 配置/地图：`LEVELS[27]` display94/courtyard/openYard/45×45、4 个 motioncube（puzzle null）、Hound×1 + Smiler×1、出口寻路与任务可达、`26→27→6`；
  - Room：初始 powered=false；前 3 个机关后 `kingStarted=false`；第 4 个后 `kingStarted=true`、`kingRemaining=100`、`powered=false`；将 `kingRemaining` 设为 0.05 并 `update(0.1)` 后归零、`powered=true`。
- 更新 `tests/theend.test.js`：`nextMainLevelIndex(26)` 期望由 6 改为 27，并断言 `27→6`。
- 更新 `tests/puzzles.test.js`：LEVELS 27→28、MAIN 24→25、puzzle 列表末尾追加 null、`slice(15)` 追加“Motion”/`courtyard`。
- 更新 `tests/room.test.js` 的 co-op 循环：在完成所有任务后若 `config.kingSurvival`，把 `kingRemaining=0` 并 `_checkPower(true)`，模拟计时结束。
- `e2e-single`：主线索引插入 27、levelNames[27]='Motion'；4 个 motioncube 由真实 E 交互完成，随后等待 `kingStarted=true`，把 `kingRemaining=0` 并 `_checkPower(true)` 跳过 100 秒等待，再断言 powered/进入 Level 6。

## 3. 验证结果

本轮实际运行（最终 `dist`）：

- `node --test tests/*.test.js`：**107/107 pass**。
- `e2e-single.mjs`：PASS，日志包含 4 次 `completed direct task motioncube`、`skipped Animated King 100s timer for e2e`、`Motion cleared`、随后 Level 6 → … → 第 25 章胜利、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`：PASS，`E2E_MULTIPLAYER_OK`（终止于 Level 2，不进入 Motion）。
- 本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其 v1.31–v1.40 记录仍有效，改动集中在新增 Level 94、King 计时、主线顺序与帮助页。

构建尺寸：

- `dist/index.html`：**1,327,937 B**
- `play.html` / `后室回声_双击即玩.html`：**12,024,968 B** 各一个

日志：`docs/verification/*-v1.41.0.log`。

## 4. 部署

- 旧 pid 2384 停止，新 pid **21708**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,279,719 字符，包含 `v1.41.0`、`v1.41 阶段 B6`、`data-level="27"`。
- 截图：`docs/screenshots/140-motion-yard-v141.png`（庭院/机关）、`141-motion-arrival-v141.png`（到达界面）。
- 未执行 git commit / push。

## 5. 诚实边界

- 这是 **B6 的 Motion 主线段**，不是完整官方 Level 94：
  - 4 个“立方机关”是直接 E 交互任务，没有官方四类立方谜题（没有旋转/立方组合/独立 UI）；
  - Animated King 不是独立实体/Boss：没有模型、AI、攻击或 100 秒生存演出，玩家只是等已有 Hound/Smiler 的 100 秒计时；计时期间不额外生成 King；
  - 没有昼夜循环、过山丘、夜里躲屋、进入城堡的完整场景，也没有独立城堡内部；
  - 庭院复用 `courtyard` 开放场地，不是 Motion 的手工户外关卡；
  - 计时器只锁出口，不会在计时期强制锁玩家/刷新敌人；
  - `e2e-single` 在确认 `kingStarted` 后直接把 `kingRemaining=0` 跳过等待，没有实际撑满 100 秒。
- 阶段 B 剩余项（Afterparty、37 真实游泳、! 完整官方对齐、The End 的 24/32/48 缩放与 90 秒熄灯等）与阶段 C–E 仍未做；总目标 active。
