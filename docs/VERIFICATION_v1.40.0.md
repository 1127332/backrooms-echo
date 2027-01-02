# v1.40.0 验证记录（阶段 B5 · 血红回廊主线化 + The End 图书馆）

日期：2027-01-02（Asia/Shanghai）

本轮完成：**把已有 Level ! 血红回廊从特殊层升为主线**，并在其后新增 **The End 图书馆**（内部 index 26、显示 END）。主线顺序变为 `… → Level 37 → Level ! → The End → Level 6 → …`，共 **24 章**。仍不是全流程完成：Level 94 尚未插入（官方顺序是 The End → Level 94 → Level 6），The End 的按人数缩放录像带（24/32/48）与约 90 秒熄灯计时未实现。

## 1. 实现

### 1.1 Level ! 主线化

- `shared/config.js`：
  - 删除 `LEVELS[7].special = true`（保留 `displayIndex='!'` 与原有 `escapeRun`、音乐、1.16km 走廊、8 侧门、红叉 Smiler 房、11 只追击者）。
  - `MAIN_LEVEL_INDICES` 改为 `[0,1,22,2,3,4,24,5,25,7,26,6,8,9,10,11,12,13,15,16,17,18,19,20]`（24 章）；`nextMainLevelIndex(25)=7`、`7→26`、`26→6`。
- 影响与兼容：
  - floor-fall 现在只落 Red Room（Level ! 不再是特殊危险层）；旧“Level ! 最多两次 fall”测试改写为“fall 只选 Red Room”。
  - Level ! 出口不再回 `returnMainLevel`，而是按 `nextMainLevelIndex` 前进到 The End；旧返回主线测试改写。
  - `LEVELS[7].special` 期望更新为 false；`MAIN_LEVELS` 包含7、不包含14；`tests/room` 的 co-op 主线循环现在会实际经过 Level !。

### 1.2 The End 图书馆

- 新增 `LEVELS[26]`：
  - `displayIndex='END'`、`name='终章'`、`subtitle='THE END · THE LIBRARY'`、`theme='manila'`、`layout='theend'`、`mapSize=39`。
  - `tasks=[{type:'enddesk',count:1}]`、`puzzle=null`、`vhsTapes=8`、`exitKind='door'`、`exitName='图书馆正门'`。
  - 所有怪物为 0；补给 1 杏仁水、2 电池、1 绷带。
- `shared/config.js`：
  - 新增 `ITEM_INFO.vhs`（录像带，objective item，不进入普通库存）。
  - 新增 `TASK_INFO.enddesk`（前台电脑，mount=wall，puzzle=null，verb='归档录像带'）。
- `shared/room.js`：
  - objectives 新增 `vhsTapes/needVhsTapes`；`_tryPickup` 对 `vhs` 累计；提示带 `（录像带 n/8）`；`_objectiveLabel` 与 `_missingObjectives` 加入录像带计数。
  - `_taskLockReason`：enddesk 需要 8 盒录像带，否则“前台还缺 N 盒录像带”。
- `src/main.js`：dossier/HUD 目标加入“录像带 ×8”缺项；`src/game.js` 的 `_nextObjective` 将未拾取的 `vhs` 作为目标候选。
- `shared/mapgen.js`：新增 `makeTheEndMeta()` / `carveTheEnd()`：
  - 39×39 manila 主题 open hall；
  - 8 个 `vhs` 木柜固定在西/东墙：`(1,6)/(37,6)/(1,12)/(37,12)/(1,18)/(37,18)/(1,24)/(37,24)`；
  - 前台电脑 task 固定 `(19,1)`，wall (0,-1)；
  - 默认最远格出口，寻路 > 39；`map.theEnd` 返回 `vhsCells/taskCell`。

### 1.3 UI / 预览 / 测试

- `index.html`：
  - 帮助总览改为主线 24 层级 / 官方重做前十二段，完成列表加入“血红回廊”与“终章”，并新增 v1.40 B5 段；
  - 预览标签顺序改为 L37 → L! → END → L6，新增 `data-level="26"` 的 END 终章；
  - 版本印章 `PROTOTYPE v1.40.0`。
- 新增 `tests/theend.test.js` 2 项：
  - Level 26 配置/地图：manila/theend/39×39、8 VHS 格、前台任务 `(19,1)`、wall (0,-1)、无怪物、出口寻路 > 39、`7→26→6`；
  - Room：初始锁定“前台还缺 8 盒录像带”；逐盒 open/pickup 后计数 1→8；8 盒后解锁前台；interact 后 `powered=true`。
- 更新 `tests/puzzles.test.js`：LEVELS 26→27、MAIN 22→24、Level7 special false、puzzle 列表末尾追加 null、`slice(15)` 追加“终章”/`manila`。
- 更新 `tests/poolrooms.test.js`：37 的下一层由 6 改为7；Room 出口跳转改为 Level !。
- 重写 `tests/room.test.js` 的 floor-fall/返回主线测试为 Level ! 主线化后的行为；co-op `completeObjectives` 加入 VHS；`e2e-single` 主线索引加入7与26、levelNames 加“血红回廊/终章”，并新增 8 盒 VHS 的 Room 预收集步骤与 `theend-eight-tapes` 截图。

## 2. 验证

本轮实际运行（最终 `dist`）：

- `node --test tests/*.test.js`：**105/105 pass**。
- `e2e-single.mjs`：PASS，日志包含 `entered 血红回廊 level` / `血红回廊 cleared`、`entered 终章 level`、`screenshot theend-eight-tapes`、`终章 cleared`，随后 Level 6 → … → 第 24 章胜利、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`：PASS，`E2E_MULTIPLAYER_OK`（终止于 Level 2，不进入新层）。
- 本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其 v1.31–v1.39 记录仍有效，改动集中在主线顺序/Level ! 特殊标记/The End/新 VHS 系统与帮助页。

构建尺寸：

- `dist/index.html`：**1,325,447 B**
- `play.html` / `后室回声_双击即玩.html`：**12,022,478 B** 各一个

日志：`docs/verification/*-v1.40.0.log`。

## 3. 部署

- 旧 pid 18492 停止，新 pid **2384**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,277,766 字符，包含 `v1.40.0`、`v1.40 阶段 B5`、`data-level="26"`。
- 截图：`docs/screenshots/137-theend-library-v140.png`（图书馆）、`138-theend-arrival-v140.png`（到达界面）。
- 未执行 git commit / push。

## 4. 诚实边界

- **The End 不是完整官方**：
  - 只做单人固定 **8 盒**录像带，不是官方 24/32/48 按人数缩放；
  - 没有约 90 秒的熄灯/倒计时阶段，也没有停电阻断或氛围变化；
  - 图书馆是 39×39 manila open hall，不是官方完整书架迷宫/前台房间；
  - 录像带只是 objective item，没有 VHS 播放/录像内容；
  - 前台电脑是直接 E 交互的 task，没有独立电脑 UI/输入；
  - 没有实体/怪物。
- **Level ! 只是升为主线**：没有重做它的官方细节；仍沿用原 1.16km 医院走廊、8 扇侧门、红叉 Smiler 巢与 11 只追击者；fall 机制不再把它当特殊落点。
- **Level 94 尚未实现**：官方顺序是 The End → Level 94 → Level 6，本版目前是 The End → Level 6；Afterparty、37 的真实游泳、! 的完整官方流程等阶段 B 剩余项与阶段 C–E 仍未做。
- `e2e-single` 的 8 盒 VHS 由测试通过 Room 的 open/pickup 预置；前台 E 交互是真实的。Level ! / The End 到达由测试传送到出口后按 E，不是实时跑完整 1.16km 走廊/图书馆摸完 8 柜。
