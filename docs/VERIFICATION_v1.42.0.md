# v1.42.0 验证记录（阶段 B7 · Level 3999 街机厅 + Level 6.1 零食间）

日期：2027-01-02（Asia/Shanghai）

本轮新增两个无怪物 keypad 停靠点：**Level 3999 街机厅**（内部 index 28，电梯码 931）与 **Level 6.1 零食间**（内部 index 29，打字机顺序 3→7→5→2 = 3752），都插在 Level 10 与 Level 11 之间。主线因此从 25 章扩为 **27 章**。仍不是完整官方：没有可玩的街机小游戏、没有真正打字机交互、没有独立美术；Level 0.2 未插入，所以目前 3999 → 6.1 直接相连，且 Level 7/8/0.11 等中间站仍缺。

## 1. 实现

- `shared/config.js` 末尾新增：
  - `LEVELS[28]`：`displayIndex='3999'`、`name='街机厅'`、`theme='mall'`、`layout='maze'`、`mapSize=37`、`tasks=[{arcadepad×1}]`、`puzzle=null`、`exitKind='elevator'`、`exitName='街机厅电梯'`、所有怪物为 0。
  - `LEVELS[29]`：`displayIndex='6.1'`、`name='零食间'`、`theme='office'`、`layout='maze'`、`mapSize=33`、`tasks=[{typewriter×1}]`、`puzzle=null`、`exitKind='door'`、`exitName='休息室出口'`、所有怪物为 0。
- `MAIN_LEVEL_INDICES` 在 10 与 11 之间插入 28、29：`[…,10,28,29,11,…]`（27 章）；`nextMainLevelIndex(10)=28`、`28→29`、`29→11`。
- 新增 `TASK_INFO`：
  - `arcadepad`：名称“街机厅电梯”、action“输入街机厅电梯号码”、verb“输入电梯码”、mount wall、puzzle=`keypad`，文案写票根号码 931；
  - `typewriter`：名称“打字机”、action“按顺序敲打字机”、verb“敲下四位数字”（不含终端名，符合 prompt 测试）、mount wall、puzzle=`keypad`，文案写顺序 3→7→5→2。
- `shared/mapgen.js` 对任务 puzzle 覆盖固定答案：
  - `arcadepad.answer='931'`、`digits=3`、`prompt='票根上印着电梯号码 931。'`；
  - `typewriter.answer='3752'`、`digits=4`、`prompt='便签上的顺序：3 → 7 → 5 → 2。'`。
- 两关复用默认 maze 生成器与 mall/office 主题（随机主题道具），无固定地图结构；任务由通用 `pickCell` 放置；出口由最远可达格选出，寻路均 > map.size。
- `index.html` 预览标签在 L10 之后插入 `L3999 街机厅`、`L6.1 零食间`；帮助总览改为主线 27 层级 / 官方重做前十五段，新增 v1.42 B7 段；版本 `PROTOTYPE v1.42.0`。

## 2. 验证

- 新增 `tests/stops.test.js` 2 项：
  - 配置/地图：两关名称/display/exitKind/无怪物/1 任务；`10→28→29→11`；地图 tasks 各1，puzzle=keypad，答案分别为 931/3752；`map.monsters=0`、出口寻路 > size；
  - Room：两关 keypad 任务初始解锁；错误 `0000` 被拒且 powered=false；正确 931/3752 后 done/powered=true。
- 更新 `tests/puzzles.test.js`：LEVELS 28→30、MAIN 25→27、puzzle 列表末尾追加 null×2、`slice(15)` 追加“街机厅/零食间”与 `mall/office`。
- 更新 `e2e-single`：主线索引在 10 与 11 之间插入 28、29；levelNames 加街机厅/零食间；puzzleShots 加 `puzzle-keypad-arcade`、`puzzle-keypad-snack`。

本轮实际运行（最终 `dist`）：

- `node --test tests/*.test.js`：**109/109 pass**。
- `e2e-single.mjs`：PASS，日志包含 `entered 街机厅 level` / `街机厅 cleared`、`entered 零食间 level` / `零食间 cleared`，随后 Level 11 → … → 第 27 章胜利、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`：PASS，`E2E_MULTIPLAYER_OK`（终止于 Level 2，不进入新层）。
- 本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其 v1.31–v1.41 记录仍有效，改动集中在新增两关、keypad 固定答案、主线顺序/预览/帮助。

构建尺寸：

- `dist/index.html`：**1,331,341 B**
- `play.html` / `后室回声_双击即玩.html`：**12,028,372 B** 各一个

日志：`docs/verification/*-v1.42.0.log`。

## 3. 部署

- 旧 pid 21708 停止，新 pid **26188**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,282,144 字符，包含 `v1.42.0`、`v1.42 阶段 B7`、`data-level="28"`。
- 截图：`docs/screenshots/142-arcade-v142.png`（街机厅）、`143-snackrooms-v142.png`（零食间）。
- 未执行 git commit / push。

## 4. 诚实边界

- **Level 3999**：只有一个 keypad 任务（931）+ mall 迷宫；没有可玩的街机小游戏、街机机台互动、票根道具或官方街机厅美术。
- **Level 6.1 Snackrooms**：只有一个 keypad 任务（3752）+ office 迷宫；没有真正的打字机交互/动画、零食拾取/NPC 对话/安全区恢复机制；虽然设定为安全区，复用普通 office 主题。
- **顺序近似**：两者都插在 Level 10 与 11 之间；官方是 `…10→3999→0.2→6.1→…`，本版缺 Level 0.2，所以目前 `3999→6.1` 直接相连；Level 7/8/0.11/188 两访等中间站也仍缺。
- 阶段 C–E 未做；总目标 active。两个新关的出口交互由 e2e-single 的真实 keypad UI 完成，但到达由测试传送到任务/出口旁。
