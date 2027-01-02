# v1.43.0 验证记录（阶段 B8 · Level 0.2 重塑混乱）

日期：2027-01-02（Asia/Shanghai）

本轮新增 **Level 0.2 Remodeled Mess**（内部 index 30、显示 LEVEL 0.2），插在 Level 3999（28）与 Level 6.1 零食间（29）之间，使主线的 3999 → 0.2 → 6.1 顺序闭合；主线从 27 章扩为 **28 章**。仍不是完整官方 0.2：只做 5 个翻新配电箱 + 1 只 Bone Thief + 翻新电梯，官方 5 扇门、5 电箱回上电、Bone Thief 拉杆与冲刺电梯未全部复刻。

## 1. 实现

- `shared/config.js` 末尾新增 `LEVELS[30]`：
  - `displayIndex='0.2'`、`name='重塑混乱'`、`subtitle='LEVEL 0.2 · REMODELED MESS'`。
  - `theme='lobby'`、`layout='maze'`、`mapSize=35`。
  - `tasks=[{type:'remodel',count:5}]`、`puzzle=null`、`exitKind='elevator'`、`exitName='翻新电梯'`。
  - `bone_thieves=1`；`hounds/smilers/facelings/partygoers/skinstealers/bacterias/watchers=0`。
  - 补给 2 杏仁水、2 电池、1 绷带。
- `MAIN_LEVEL_INDICES` 改为 `[0,1,22,2,3,4,24,5,25,7,26,27,6,8,9,10,28,30,29,11,12,13,15,16,17,18,19,20]`（28 章）；`nextMainLevelIndex(28)=30`、`30→29`、`29→11`。
- 新增 `TASK_INFO.remodel`：`name='翻新配电箱'`、`action='合上翻新配电箱'`、`verb='扳下翻新闸刀'`、`mount='wall'`、`puzzle=null`。5 个任务由通用 `pickCell` 放置；全部直接 E 交互，无谜题。
- 地图复用 lobby 主题默认 maze（35×35）；Bone Thief 由 `bone_thieves=1` 生成，复用现有偷补给/逃跑 AI；电梯出口由最远可达格选出，寻路 > 35。
- `index.html`：预览在 `L3999 街机厅` 与 `L6.1 零食间` 之间插入 `L0.2 重塑混乱`；帮助总览改为主线 28 层级 / 官方重做前十六段，完成列表加入重塑混乱，并新增 v1.43 B8 段；版本印章 `PROTOTYPE v1.43.0`。

## 2. 验证

- 新增 `tests/remodel.test.js` 2 项：
  - 配置/地图：Level 30 名称/display0.2/theme lobby/layout maze/35×35/elevator 出口“翻新电梯”/5 个 remodel 任务/无 hounds/smilers/1 只 Bone Thief；`28→30→29→11`；所有任务与出口可达；
  - Room：start 30 后 powered=false；5 个配电箱逐个 E 交互后 powered=true；把玩家放到出口 interact 后 `room.level=29`（零食间）。
- 更新 `tests/stops.test.js`：3999 下一层由 29 改为30、`30→29`、`29→11`。
- 更新 `tests/puzzles.test.js`：LEVELS 30→31、MAIN 27→28、puzzle 列表末尾追加 null、`slice(15)` 追加“重塑混乱”/lobby。
- 更新 `e2e-single`：主线索引在 28 与29 之间插入30、levelNames[30]='重塑混乱'。

本轮实际运行（最终 `dist`）：

- `node --test tests/*.test.js`：**111/111 pass**。
- `e2e-single.mjs`：PASS，日志包含 `entered 重塑混乱 level`、`重塑混乱 cleared`，随后零食间 → Level11 → … → 第 28 章胜利、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`：PASS，`E2E_MULTIPLAYER_OK`（终止于 Level 2，不进入新层）。
- 本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其 v1.31–v1.42 记录仍有效，改动集中在新增 Level 0.2、5 配电箱、主线顺序/预览/帮助。

构建尺寸：

- `dist/index.html`：**1,333,061 B**
- `play.html` / `后室回声_双击即玩.html`：**12,030,092 B** 各一个

日志：`docs/verification/*-v1.43.0.log`。

## 3. 部署

- 旧 pid 26188 停止，新 pid **19812**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,283,315 字符，包含 `v1.43.0`、`v1.43 阶段 B8`、`data-level="30"`。
- 截图：`docs/screenshots/144-remodel-v143.png`（重塑混乱）、`145-remodel-arrival-v143.png`（到达界面）。
- 未执行 git commit / push。

## 4. 诚实边界

- **Level 0.2 不是完整官方**：
  - 只做 5 个直接交互的翻新配电箱；官方 5 扇门、5 电箱“回上电”、Bone Thief 拉杆、冲刺电梯等流程未全部复刻；
  - 没有 0.2 的专属绿色应急灯/翻新场景美术，只是 lobby 主题 35×35 默认迷宫；
  - Bone Thief 复用旧 AI（偷补给逃跑），没有专门拉杆/卡关卡行为；
  - 出口是普通 elevator 模型，未做冲刺电梯动画/终点门。
- 顺序现在闭合为 `…10 → 3999 → 0.2 → 6.1 → 11…`，但 Level 7/8/0.11/188 两访、Afterparty、The End 人数缩放/90 秒熄灯、37 游泳、Motion 的 King 模型/立方谜题等仍未做；阶段 C–E 未做。
- 总目标**未完成**，继续保持 active；本版本仍不能称全流程覆盖。
- e2e 的 5 个配电箱真实 E 交互；到达/出口由测试传送到附近后触发。
