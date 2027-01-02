# v1.38.0 验证记录（阶段 B3 · Level 37 泳池层）

日期：2027-01-02（Asia/Shanghai）

本轮完成的是 **阶段 B3 的 Level 37 泳池层主线段**：新增内部 index 25、显示 LEVEL 37 的 pool 主题泳池迷宫，插在 Level Fun（index 5）与 Level 6（index 6）之间。主线因此从 21 章扩为 **22 章**。不是完整官方 Poolrooms：没有游泳物理、黑瓷砖房与完整多房间水池结构。

## 1. 实现

- `shared/config.js` 末尾新增 `LEVELS[25]`：
  - `displayIndex='37'`、`name='泳池层'`、`subtitle='LEVEL 37 · THE POOLROOMS'`、`theme='pool'`、`layout='maze'`、`mapSize=41`。
  - `tasks=[]`、`puzzle=null`、`autoPowered=true`、`exitKind='door'`、`exitName='红色短廊'`。
  - 所有怪物计数为 0；补给 2 杏仁水、2 电池、1 绷带。
- `MAIN_LEVEL_INDICES` 改为 `[0,1,22,2,3,4,24,5,25,6,8,9,10,11,12,13,15,16,17,18,19,20]`，共 22 章；`nextMainLevelIndex(5)=25`、`nextMainLevelIndex(25)=6`。
- 地图复用默认 `carveMaze`，pool 主题的瓷砖/水面地板、墙面与 pool 道具（浮床/水桶/救生圈）由现有主题系统生成；`map.tasks=0`、`map.monsters=0`，默认最远可达格出口为 `(39,35)`，从 `(1,1)` 到出口寻路 84 格。
- `src/main.js`：dossier 目标新增通用 `autoPowered` 分支，显示“无需解谜 · 沿大厅前进，找到红色短廊前往下一层”；Level Fun 的 `layout='levelfun'` 分支排在它前面，仍显示桌下躲藏提示。
- 预览/帮助：新增 `data-level="25"` 的“L37 泳池层”预览标签；帮助总览改为主线 22 层级 / 官方重做前九段，并加入 v1.38 B3 段。
- `package.json` / `package-lock.json` 升至 `1.38.0`，版本印章 `PROTOTYPE v1.38.0`。

## 2. 验证

- 新增 `tests/poolrooms.test.js` 2 项：
  - 配置/地图：`LEVELS[25]` 名称/displayIndex/theme/layout/mapSize、`autoPowered=true`、`exitName='红色短廊'`、无任务无谜题无怪物、出口寻路 > 41、`nextMainLevelIndex(5)=25`、`25→6`；
  - Room：start 25 后 powered=true、tasks=0、monsters=0；把玩家放到出口并 interact 后 `room.level=6`。
- 更新 `tests/puzzles.test.js`：LEVELS 数量 25→26、MAIN_LEVELS 21→22、puzzle 列表末尾追加 null、`slice(15)` 名称/主题追加“泳池层”/`pool`。
- 更新 `e2e-single`：主线索引在 5 与 6 之间插入 25，levelNames[25]='泳池层'。

本轮实际运行（最终 `dist`）：

- `node --test tests/*.test.js`：**101/101 pass**。
- `e2e-single.mjs`：PASS，日志包含 `entered 泳池层 level`、`泳池层 cleared`、随后 Level 6 → … → 第 22 章胜利、`E2E_SINGLE_OK`。
- `e2e-multiplayer.mjs`：PASS，`E2E_MULTIPLAYER_OK`（脚本终止于 Level 2，不进入 Level 37）。
- 本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其 v1.31–v1.37 通过记录仍有效，改动集中在新增 Level 37 与主线顺序/帮助/文档。

构建尺寸：

- `dist/index.html`：**1,320,384 B**
- `play.html` / `后室回声_双击即玩.html`：**12,017,415 B** 各一个

日志：`docs/verification/*-v1.38.0.log`。

## 3. 部署

- 旧 pid 18592 停止，新 pid **6268**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,273,860 字符，包含 `v1.38.0`、`v1.38 阶段 B3`、`data-level="25"`。
- 截图：`docs/screenshots/133-poolrooms37-maze-v138.png`（pool 迷宫）、`134-poolrooms37-arrival-v138.png`（到达界面）。
- 未执行 git commit / push。

## 4. 诚实边界

- 这是 **B3 的 Level 37 主线段**，不是完整官方 Poolrooms：
  - 没有真正的游泳物理/水下浮力/换气，玩家只是沿 pool 主题的干地网格步行；水面是主题地板贴图；
  - 没有黑瓷砖房（黑瓷砖房会扣血/重置的官方机制）；
  - 没有官方 Poolrooms 的多房间水池结构、深水跳水与完整照明；本版是 41×41 的默认迷宫；
  - 出口使用普通 door 模型，只是 `exitName='红色短廊'` 与目标文案，没有单独的红色短廊房间美术；
  - 所有怪物为 0，没有 Wretch 等 Poolrooms 实体。
- 阶段 B 其余项（Afterparty、Level ! 官方对齐、The End、Level 94、Level 6 LiDAR 等）与阶段 C–E 仍未做；总目标 active。
- `e2e-single` 的 Level 37 由测试传送到出口后按 E，没有在整局 e2e 中实时走完 84 格迷宫。
