# v1.34.0 验证记录（阶段 A6 · Level 4 废弃办公室主线）

日期：2027-01-02（Asia/Shanghai）

本轮完成的是 **阶段 A6 的 Level 4 主线结构**：Level 4 由原创“余晖乐园”翻牌机改为 Abandoned Office 的计数房门码。这不是全流程完成；官方办公室的完整房间/走廊、监控摄像头段和四个独立售货机没有全部复刻。

## 1. 实现

### 1.1 配置与主线

- `shared/config.js` LEVEL 4：
  - `name='废弃办公室'`、`subtitle='LEVEL 4 · ABANDONED OFFICE'`、`theme='office'`、`layout='officecount'`、`mapSize=41`、`noThemeProps=true`、`exitKind='door'`。
  - `tasks=[{type:'officecode',count:1}]`、`puzzle='keypad'`。
  - 实体：`hounds=2`、`smilers=1`、`partygoers/facelings/jesters/watchers/skinstealers/bacterias=0`；同步修改 `EXTRA_ENTITY_SQUADS[4]`，避免旧 carnival 的队伍覆盖。
  - 补给：`almonds=2`、`batteries=3`、`bandages=1`。
- 新增 `TASK_INFO.officecode`：`name='办公室门禁'`、`action='输入办公室门码'`、`verb='输入门码'`、`mount='wall'`、`puzzle='keypad'`，并带计数规则 `puzzleCopy`。
- 主线仍为 20 章；`LEVELS[4].puzzle` 由 `pairs` 改为 `keypad`，`pairs` 机制仍保留在共享谜题库，玩具屋等其它层仍使用。

### 1.2 计数房与 25 件家具

`shared/mapgen.js` 新增 `makeOfficeCountMeta()` / `carveOfficeCount()`：

- 在 41×41 office open hall 内建一间计数房：内部 `x=4..15, z=14..25`（12×12 格，约 48×48 米）；墙环 `x=3/16, z=13/26`；北墙 `x=8..10, z=13` 为唯一入口。
- 房内固定 25 件可数家具，按 5×5 网格间距 2 格（8 米）摆放：
  - `officeChair` ×6（5 把第一排 + 1 把第二排左端）；
  - `desk` ×7（桌子，复用现有 desk 模型）；
  - `waterCooler` ×3；
  - `bookStack` ×9。
- 门码由四类数量派生：`chairs=6, tables=7, waterCoolers=3, books=9` → **`6739`**。四位数顺序为 椅子 → 桌子 → 饮水机 → 书堆。
- 门禁任务固定在计数房外东墙 `(17,20)`，墙面法线 `wallX=-1`；9 个家具格全部加入 `used` 保留集合，补给/怪物不会占用。出口由默认最远格选出 `(39,39)`，出生点到出口寻路 76 格。
- `map.officeCount` 返回 `room/outer/door/taskCell/counts/code/cells/specialProps/reserved` 供验收；`map.specialProps` 包含全部 25 件计数家具。

### 1.3 客户端模型与主题家具隔离

- `src/game.js`：`_prepareWorldExtras()` 仅在 `this.levelInfo?.noThemeProps` 为 true 时跳过 `THEME_PROPS[theme]` 随机家具。Level 4 因此只有计数房内固定家具，走廊不会随机刷桌子/箱子导致误数。
- `src/voxel3d.js`：新增 `buildOfficeChairModel()`、`buildWaterCoolerModel()`、`buildBookStackModel()`，并注册 `officeChair/waterCooler/bookStack`；桌子复用 `buildDeskModel()`。
- `src/textures.js`：新增 `buildOfficeChairSprite()`、`buildWaterCoolerSprite()`、`buildBookStackSprite()` 及 Canvas `PROP_BUILDERS` 注册，WebGL 与 Canvas 后备都能看到计数家具。
- keypad 的旧 `puzzle.prompt` 由 `createKeypad()` 随机生成，会显示“千位与个位都是 7…”之类与计数无关的提示；`mapgen` 对 `officecode` 覆盖为“只数计数房里面：椅子、桌子、饮水机、书堆各有多少件，按这个顺序连写。”，`puzzle.answer` 覆盖为 `6739`、`digits=4`。

### 1.4 测试

- 新增 `tests/office.test.js` 2 项：
  - 配置/地图：`officeCount` 存在、`counts={6,7,3,9}`、`code=6739`、specialProps 数量 6/7/3/9、任务在 `(17,20)` 且墙法线 `(-1,0)`、计数房墙环/门洞、全部家具可达、出口寻路 76 格；
  - Room：错误门码 `6738` 被拒绝且 `powered=false`；正确 `6739` 后任务完成、`powered=true`。
- 更新 `tests/puzzles.test.js` Level 4 puzzle 期望为 `keypad`；`e2e-single` Level 4 名称改为“废弃办公室”、截图名更新，并增加进入计数房拍摄 `level4-count-room` 的步骤。
- 为验证计数房视觉，`e2e-single` 在 Level 4 将玩家传到计数房中央朝北截图；该传送只用于截图，不影响随后真实 keypad UI 的解谜流程。

## 2. 验证

最终构建尺寸：

- `dist/index.html`：**1,308,832 B**
- `play.html` / `后室回声_双击即玩.html`：**12,005,863 B** 各一个
- 单元测试：**95/95 pass**

本轮实际运行（最终 `dist`）：

- `node --test tests/*.test.js`：95/95 通过。
- `e2e-single.mjs`：PASS。日志包含 `entered 废弃办公室 level`、`captured Level 4 counting room`、`opening puzzle terminal: officecode · keypad`、`solved puzzle keypad`、`废弃办公室 cleared`、后续 Level 5 → … → 20 章胜利、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`：PASS，`E2E_MULTIPLAYER_OK`（该脚本终止于 Level 2，未进入 Level 4）。

本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其 v1.31–v1.33 通过记录仍有效，本轮改动集中在 Level 4 的配置/地图/客户端家具/门禁提示与帮助页。`e2e-single` 已覆盖全部 20 个主线层级的换层与出口。

日志：`docs/verification/*-v1.34.0.log`（本轮 unit/build/single/multiplayer）。

## 3. 部署

- 旧 pid 15740 停止，新 pid **12196**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,265,154 字符，包含 `v1.34.0`、`v1.34 阶段 A6`、`废弃办公室`。
- 产物：`dist/index.html` 1,308,832 B；`play.html`/`后室回声_双击即玩.html` 各 12,005,863 B。
- 截图：`docs/screenshots/127-office-count-room-v134.png`（计数房与家具）、`128-office-keypad-v134.png`（门禁 UI）。
- 未执行 git commit / push。

## 4. 诚实边界与未完成项

- 这是 **A6 的主线结构**，不是完整官方 Abandoned Office：
  - 官方每 run 的家具数量会变化、用四台售货机分别输入；本版用固定计数（6/7/3/9）和一个四位 keypad，便于确定性测试；
  - 只做了计数房 + 外围大厅，不是官方完整办公室迷宫/多房间布局；
  - 官方后续的摄像头/监控段（红色摄像头重置路线）没有实现；
  - 没有把家具做成可互动/可移动件，只是固定可数装饰；
  - Hound/Smiler 是复用现有 AI，没有针对办公室的新行为。
- 阶段 A（L0–L4 官方主线）现在做到 L4；Level 5 及其后的官方层级、阶段 B–E（秘密层、多结局、Ending 等）仍未做；总目标继续保持 active。
- `e2e-single` 的门禁由测试把玩家传送到 `officecode` 终端前再真实点击 keypad；计数房截图由测试传送到房内中央，不是从出生点实时步行穿过办公室。
