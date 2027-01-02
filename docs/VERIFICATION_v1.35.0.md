# v1.35.0 验证记录（阶段 B1 · Level 5 恐怖旅馆主线）

日期：2027-01-02（Asia/Shanghai）

本轮完成的是 **阶段 B1 的 Level 5 恐怖旅馆主线结构**：新增内部索引 24、显示 LEVEL 5 的主线层，插在 Level 4 与现有 Level Fun（index 5）之间。主线因此从 20 章扩为 **21 章**。这不是全流程完成；官方旅馆的画像排序、完整客房/走廊迷宫和锅炉房细节尚未实现。

## 1. 实现

### 1.1 新层级与主线顺序

- `shared/config.js` 末尾新增 `LEVELS[24]`：
  - `displayIndex='5'`、`name='恐怖旅馆'`、`subtitle='LEVEL 5 · TERROR HOTEL'`、`theme='hotel188'`、`layout='towerhotel'`、`mapSize=43`、`exitKind='door'`。
  - `tasks=[{type:'hoteltrade',count:1},{type:'hotelcode',count:3}]`、`puzzle=null`、`mothJellies=3`。
  - 实体：`hounds=1`、`smilers=1`，其它怪物 0；补给 2 杏仁水、3 电池、2 绷带。
- `MAIN_LEVEL_INDICES` 改为 `[0,1,22,2,3,4,24,5,6,8,9,10,11,12,13,15,16,17,18,19,20]`，共 21 章；`MAIN_LEVELS` 同步。`nextMainLevelIndex(4)=24`、`nextMainLevelIndex(24)=5`、`nextMainLevelIndex(20)=null`。
- 现有 Level Fun（index 5）保留，不再充当 Level 5；预览标签由“L5 派对”改为“FUN 享乐层”，并新增 `data-level="24"` 的“L5 旅馆”标签。

### 1.2 旅馆地图、飞蛾果冻与三段门码

`shared/mapgen.js` 新增 `makeTowerHotelMeta()` / `carveTowerHotel()`：

- 43×43 开放旅馆大厅，复用现有 `hotel188` 主题的米白墙、花纹地毯、木门与暖光；没有新增贴图主题。
- 3 份 `moth_jelly` 放在木柜容器中：`(1,10)`、`(1,30)`、`(20,41)`；`addSafeRoomItem('moth_jelly', ...)` 生成柜子、避免随机补给覆盖。
- 任务固定单元格：
  - `hoteltrade` 旅馆柜台：`(7,1)`，北墙 `wall (0,-1)`；
  - 三道 `hotelcode` 门锁：`(41,7)`、`(41,16)`、`(41,25)`，东墙 `wall (1,0)`。
- 门码由 `hotelMeta.codes` 固定为 **`17564`、`05938`、`89472`**；mapgen 对每个 hotelcode 的 keypad 覆盖 `answer/digits/prompt`，`prompt` 显示“第 N 道锅炉房门码是 …”，`TASK_INFO.hotelcode.puzzleCopy` 说明三段顺序。
- `map.hotel` 返回 `codes/jellyCells/tradeCell/codeCells`；出口由最远格选出 `(41,41)`，出生点到出口寻路 80 格。

### 1.3 任务锁、物品与提示

- `shared/config.js`：
  - 新增 `ITEM_INFO.moth_jelly`（飞蛾果冻，objective item，不进入普通库存）。
  - 新增 `TASK_INFO.hoteltrade`（旅馆柜台，墙上直接交互，puzzle=null）和 `TASK_INFO.hotelcode`（旅馆门锁，puzzle='keypad'，三段门码文案）。
- `shared/room.js`：
  - objectives 新增 `mothJellies/needMothJellies/hasHotelKey`。
  - `_tryPickup` 对 `moth_jelly` 累计 `mothJellies`，拾取提示带 `（飞蛾果冻 n/3）`；`_objectiveLabel` 与 `_missingObjectives` 加入果冻计数。
  - `_taskLockReason`：hoteltrade 需要 3 份果冻；hotelcode 需要柜台已换钥匙，且前一道 hotelcode 已完成。
  - `_completeTask`：hoteltrade 完成时置 `hasHotelKey=true` 并广播“三份飞蛾果冻换到了锅炉房钥匙”。
- `src/main.js`：dossier 目标与 HUD 缺项加入飞蛾果冻；`src/game.js` 的 `_nextObjective` 会把未拾取的 moth_jelly 作为目标候选。
- `index.html` 帮助总览改为“主线二十一个层级 / 已完成官方流程重做前七段”，加入 v1.35 B1 说明；版本印章 `PROTOTYPE v1.35.0`。

### 1.4 测试

- 新增 `tests/hotel.test.js` 2 项：
  - 配置/地图：`LEVELS[24]` 名称/主题/布局/显示索引、4 个任务、3 个 5 位门码、3 个飞蛾果冻柜位置、任务墙法线、全部可达、出口寻路；
  - Room：初始 hoteltrade/hotelcode 锁定、拾取 3 份果冻解锁柜台、柜台交互置 `hasHotelKey`、hotelcode 顺序锁、错误 `00000` 拒绝、依次 `17564/05938/89472` 通过并使出口通电。
- 更新 `tests/puzzles.test.js`：LEVELS 数量 24→25、MAIN_LEVELS 20→21、puzzle 列表末尾追加 null、`slice(15)` 名称/主题列表追加“恐怖旅馆”/`hotel188`。
- 更新 `tests/room.test.js` 的 `completeObjectives()`，使其收集 moth_jelly；`e2e-single` 主线索引插入 24、增加 3 份果冻预收集与 `puzzle-keypad-hotel` 截图，Level Fun 的开发起始按钮期望由 `/L6/` 改为 `/L7/`。

## 2. 验证

最终构建尺寸：

- `dist/index.html`：**1,313,529 B**
- `play.html` / `后室回声_双击即玩.html`：**12,010,560 B** 各一个
- 单元测试：**97/97 pass**

本轮实际运行（最终 `dist`）：

- `node --test tests/*.test.js`：97/97 通过。
- `e2e-single.mjs`：PASS。日志包含 `entered 恐怖旅馆 level`、`collected three moth jellies; hotel trade desk unlocked`、`completed direct task hoteltrade`、三次 `opening puzzle terminal: hotelcode · keypad` / `solved puzzle keypad`、`恐怖旅馆 cleared`、随后 Level Fun → … → 第 21 章主线末尾胜利、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`：PASS，`E2E_MULTIPLAYER_OK`（脚本终止于 Level 2，不进入旅馆）。

本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其 v1.31–v1.34 通过记录仍有效，本轮改动集中在新增 Level 5、主线顺序/章节数、旅馆相关 Room/UI 与帮助页。`e2e-single` 已覆盖 21 个主线层级的换层与出口。

日志：`docs/verification/*-v1.35.0.log`（本轮 unit/build/single/multiplayer）。

## 3. 部署

- 旧 pid 12196 停止，新 pid **7136**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,268,721 字符，包含 `v1.35.0`、`v1.35 阶段 B1`、`data-level="24"`。
- 产物：`dist/index.html` 1,313,529 B；`play.html`/`后室回声_双击即玩.html` 各 12,010,560 B。
- 截图：`docs/screenshots/129-terror-hotel-hall-v135.png`（旅馆大厅）、`130-hotel-keypad-v135.png`（旅馆门码 UI）。
- 未执行 git commit / push。

## 4. 诚实边界与未完成项

- 这是 **B1 的恐怖旅馆主线结构**，不是完整官方 Level 5：
  - 官方旅馆的**画像从年轻到老排序**未实现；
  - 官方多客房/走廊的完整旅馆迷宫、锅炉房内部与出口细节未实现；本版是 `hotel188` 主题的 43×43 开放大厅；
  - 飞蛾果冻只用于柜台换锅炉房钥匙；没有更多 Moth Jelly 交易/库存或 NPC 对话；
  - 三段门码是固定官方号码 17564/05938/89472，keypad 便签直接写出当前号码，难度低于官方寻找线索；
  - 没有新增 Hound/Smiler 的旅馆专属行为，两者复用现有 AI。
- 阶段 B 剩余的 Level Fun（official 对齐）、The Afterparty、Level 37、Level ! 官方对齐、The End、Level 94、Level 6 LiDAR 等未做；阶段 C–E 也未做。总目标继续 active。
- `e2e-single` 的 3 份飞蛾果冻由测试通过 Room 的 open/pickup 消息预置（同 Level 1 电梯钥匙模式）；柜台与三段 keypad 均为真实 UI 交互。
