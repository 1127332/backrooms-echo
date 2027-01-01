# v1.18.0 验证报告：Level ! 追击压迫感、全实体追猎图、红叉房笑魇与重开缓存修复

日期：2027-01-01  
版本：`1.18.0`  
响应需求：

1. Level ! 后期实体在追但追不上，没有压迫感；
2. Level ! 的追击者不应再用单只幽灵贴图，而应使用“一张全是实体”的追击图片；
3. 红叉房 6 只笑魇在开门后跑一会就停止追击；
4. 重开同一层时，上一次打开过的侧门模型消失（并检查拿物资的容器是否同样受影响）；
5. 追加：同一局内踩空掉层最多进入 2 次 Level !；到 2 次后概率降到 0.1%，且再命中时必进 L0.1 红室。

## 1. 结果摘要

- **Level ! 追击**：十只初始尸潮改为“持续追猎者”（`runChaser`）：整段逃跑始终锁定最近存活玩家，不因距离、视线、理智或 4.2 s 警戒衰减放弃；速度按与目标的间距实时调整。模拟中 9–10 秒从 24 m 收紧到约 6 m 并整段保持；停步约 1 秒就会被压进攻击距离。最终构建真实键盘完整冲刺 **206.3 秒 / 100 HP / 全程 `chased=true`、体力 100**。
- **一张全是实体的追猎图**：删除 CC0 幽灵贴图 `fly.png` 及 `src/chase-sprite-data.js`、`assets/thirdparty/dark_ghost_fly.png`。Level ! 的十只尸潮在 WebGL 中由**一张 512×320、包含全部 11 类实体、三排共 33 个身影**的原创像素图代表，4.0 m × 2.5 m 单公告板跟随尸潮质心；Canvas 2D 后备绘制同一张图。红叉房笑魇仍显示各自的 3D 笑脸。
- **红叉房笑魇**：6 只笑魇标为 `runChaser`，不再在丢失目标 4.2 秒后退回 idle。冲刺时保持在身后约 4–5 m，停下后约 1 秒逼近 2 m 内。手电持续直照 1.55 秒的 18 秒逼退机制保留。
- **重开模型消失**：根因是 Voxel 世界缓存只按 `level:seed:theme` 复用；重开同一层时三人组都没变，于是沿用旧世界（门格已挖开、门模型被跳过）。现在每次 `Game.clearLevel()` 都强制使 `voxel.levelKey` 失效并重建。浏览器验证：打开红叉门后重开 Level !，8 扇侧门模型全部恢复、红叉门重新封闭、旧笑魇巢清空；Level 0 抽屉取空后重开，抽屉恢复关闭、物品回归、可再次打开拾取。
- **踩空掉层上限**：同一局内通过踩空进入 Level ! 最多 2 次；达到 2 次后每次 4 s 掉层尝试的概率从 1.8% 降为 0.1%，且成功时只进入 L0.1 红室。重开本层不重置次数；大厅重新开局或通关后再开一局会重置。
- **验证**：`npm test` **58 / 58**；全部 12 项 E2E 与公网双人复测通过（详见第 7 节）。

## 2. Level ! 为什么之前“追不上”

旧逻辑问题有三层：

1. Level ! 的十只初始追击者使用各自的基础追击速度：潜行者 4.55、派对客 3.95、剥皮者 5.08、肢丛 5.18 m/s，而玩家冲刺是 5.8 m/s。只要玩家一直跑，间距只会越来越大。
2. 普通猎手在看不到/听不到玩家后按 `alert` 计时（约 4.2–9 秒）放弃追击；即使玩家仍在前面，只要超出视距且失去视线就会退出 chase。
3. 旧的 v1.17 只修复了“被追时体力无限”，没有改变个体追击速度与放弃条件，因此画面上看到实体在追、但 3.5 分钟里始终追不上。

修复（`shared/room.js`）：

- `_createMonster()` 增加 `runChaser`（持续追猎）与 `horde`（Level ! 尸潮，统一用一张图表示）标记，并通过 `_publicMonster()` 与快照同步。
- `_loadLevel()` 的 `escapeRun` 分支把十只非笑魇追击者标为 `runChaser = true; horde = true`。
- `_updateHound()` 对 `runChaser` 直接选择最近的存活玩家为目标，不再应用视距、听距、视线或 `alert` 衰减；到达攻击距离后停在原地等攻击冷却，不会穿过玩家。
- 新增 `_runChaserSpeed()`：
  - 尸潮：`速度 = 5.8 + (间距 - 6.2) × 0.6`，上限 8.6 m/s；
  - 笑魇：`速度 = 5.8 + (间距 - 4.6) × 0.8`，下限 2.95、上限 8.0 m/s。
  落后时加速追赶，追近后贴着跑者，停下就会被追上。

验证：

- 服务端纯模拟（确定性种子，全 300 格 + 54 个障碍，按 5.8 m/s 跑完全程）：206.0 秒、100 HP、最终进入下一层；10 只尸潮全程 chase；10 秒时最近/最远间距约 5.80/5.87 m，20–200 秒保持在 5.5–5.9 m。
- 单元测试 `v1.18 Level ! horde is relentless and stays close behind a sprinting runner`：冲刺 40 秒，10 秒后全程 chase，最大间距 < 9 m，玩家 100 HP、无伤。
- 浏览器回归（最终构建）：驱动玩家冲刺 9 秒后最近/最远间距 **6.47 / 6.57 m**，10 只全部 chase，HP 100。
- 真实键盘 Shift+W 完整冲刺：v1.18 两次运行 **205.1 秒**（调整前构建）与 **206.3 秒**（含掉层上限调整的最终构建），均 **100 HP / 全程 `chased=true` / 体力 100**，仍然可以正常通关。
- 原有的“站着不动 20 秒内被追上”单元测试继续通过。

## 3. 一张全是实体的追猎图

### 3.1 旧方案及移除

旧方案使用 CC0 的“Animated Creepy Ghost Sprite”（ZaninDevelopers）单只像素幽灵四帧图，每只非笑魇追击者一个 1.55 m 公告板。用户要的是“一张全是实体”的图片，单只幽灵不符合。v1.18 删除了：

- `src/chase-sprite-data.js`（内嵌 base64 幽灵图）；
- `assets/thirdparty/dark_ghost_fly.png`；
- `voxel3d.js` 中的 `buildChaseBillboardModel / animateChaseBillboard / getChaseSpriteTexture` 与数据导入；
- `.dockerignore` 里的旧 ghost 目录规则。

`docs/THIRD_PARTY_ASSETS.md` 已改为记录 v1.18 的原创尸潮图，并注明旧 CC0 资产被移除。

### 3.2 新图

- 在 `src/textures.js` 新增 `buildHordeSprite()`，运行时由游戏自己的 11 类实体像素美术合成一张 **512×320** 图片；不含任何下载素材。
- 11 类实体全部至少出现一次：hound、smiler、faceling、partygoer、skinstealer、bacteria、clump、watcher、scratcher、deathmoth、wretch；分三排（后排 14、中排 12、前排 7，共 33 个身影），后排更小更暗，前排满尺寸并压住下边缘。
- 采用 3 档明暗 + 底部 24 行压暗；每种颜色量化到 16 级以把调色板控制在 109 色（≤256，适配 `Uint8Array` 索引）。
- 单元测试 `v1.18 Level ! horde picture is one dense sprite containing every entity family`：尺寸 512×320、数据长度 163,840、调色板 109 色、像素覆盖率 > 40%、11 类齐全、底边有 120+ 个不透明像素。`src/textures.js` 还会在构建时校验 11 类实体全部被排进三排，缺失则抛错。

### 3.3 渲染

- WebGL（`src/voxel3d.js`）：用打包像素数组生成 512×320 的 `CanvasTexture`（最近邻、sRGB、无 mipmap），放入名为 `level-bang-horde` 的组；组内是一块 4.0 m × 2.5 m 的公告板加红色背光，跟随 10 只 `horde` 怪物的质心、面向相机，并带跑动起伏和轻微摆动。十只尸潮**不再**创建各自的模型；Level ! 地图里那只普通埋伏笑魇仍显示单独的 3D 脸。
- Canvas 2D 后备（`src/game.js`）：跳过 `horde` 个体，在质心位置画一张 `getSpriteTexture('horde')` 公告板，世界高度 2.5 m（宽 4.0 m，正好横跨走廊）。
- 浏览器回归（最终构建）：`monsterCount=11`、`hordeCount=10`、`monsterGroups=1`（只剩地图笑魇）、`level-bang-horde` 组恰好 1 个、公告板 4.0×2.5 m、贴图 512×320。截图 `docs/screenshots/67-levelbang-horde-v118.png` 为玩家回望时实机画面；`docs/screenshots/68-horde-picture-v118.png` 是这张图的独立预览（深色底）。
- Canvas 后备实机验证：`e2e-entities-canvas` 在无 WebGL 环境启动 Level !，防死后转身回望 8.5 秒；10 只 `horde` 仍全部 chase，最近/最远间距 1.32/1.71 m（贴到面前，强制绘制大尺寸公告板），页面无脚本错误，截图 `docs/screenshots/70-canvas-horde-v118.png`（Canvas 内部渲染 273×154 后放大）。

## 4. 红叉房 6 只笑魇不再放弃

根因：旧 `_updateSmiler()` 只有在玩家距离 ≤16 m 且有视线时才把它算作 `nearest`；普通笑魇的发现距离只有 8.2 m（低理智 11 m）。跑出房间后玩家超出范围，`alert` 每帧从 4.2 s 递减，约 4.2 秒后 `mode='idle'; targetId=null`，从画面上看就是“不追了”。

修复：

- `_openSideDoor()` 生成 `trap-${door.id}-${i}` 时传入 `runChaser: true`（不标 `horde`，仍各自显示 3D 脸）。
- `_updateSmiler()` 对 `runChaser` 总是选最近存活玩家作为目标，忽略 8.2/11/16 m 与视线；`alert` 始终重置为 4.2，不再归零放弃。
- 速度使用 `_runChaserSpeed()` 的笑魇分支（见 2 节）。
- 保留原有手电机制：玩家手电直照 1.55 秒后笑魇 `retreat=18s`；`retreat` 结束后再次锁定最近存活玩家继续追。
- 到达 2.05 m 内时停在攻击距离等待 1.55 s 冷却并攻击，不会在冷却期间穿过玩家。

验证：

- 单元测试 `v1.18 the red-X Smiler nest never gives up and closes on a stopped runner`：移除初始尸潮以隔离测试；开门后 6 只立刻进入 chase；玩家以 5.8 m/s 奔跑 12 秒，逐帧断言 6 只始终 chase，最远间距 < 8 m、玩家 100 HP；停下 3 秒内最近间距 ≤2.2 m 且生命值下降。
- 浏览器回归（最终构建）：开门后 `traps=6`、全部 `runChaser`、全部 `smiler`、全部 chase；冲刺 8 秒后 6 只仍全部 chase，最近/最远间距 **4.40 / 4.46 m**；再站立 3 秒后最近 **1.93 m**，仍全部 chase，HP 100（测试给玩家开了防死保护以观察 AI）。真实无保护情况下单元测试确认会掉血。

## 5. 重开本层后模型消失

### 5.1 根因

- `VoxelDreamRenderer._buildWorld()` 设定 `this.levelKey = \`${game.level}:${map.seed}:${theme}\``；`render()` 只在 `levelKey` 不匹配时重建。
- 侧门打开时，客户端把 `game.map.grid` 的门格改为 0，并把 `game.voxel.levelKey = ''` 强制重建；`_buildSideDoors()` 跳过 `door.opened` 的门，于是门模型消失（当时是对的）。
- 重开同一层时，`Game.loadLevel()` 没有让 Voxel 缓存失效；`level`、`map.seed`、`theme` 与上一轮相同，`render()` 认为世界仍有效，继续使用**上一轮那个门格已挖开、且没有门模型的世界**。因此玩家在第二轮看到的是“本应关闭的门没有建模”。容器组走 `_syncItems` 增量更新，同样可能残留旧组/旧开合状态，因此一并修复。

### 5.2 修复

- `Game.clearLevel()`（重开、全员阵亡自动重启、重进、预览都会调用）现在会执行 `if (this.voxel) this.voxel.levelKey = ''`，强制下一次渲染重建世界。
- `VoxelDreamRenderer._clearEntities()` 同时清理并释放 `hordeGroup`；重建时物品组、怪物组、任务组、玩家组全部由新关卡状态重新创建。
- 侧门组增加 `name = 'side-door'` 与 `userData.doorId`，方便回归断言 DOM 外的 3D 组数量。

### 5.3 验证

- 单元测试 `v1.18 restarting Level ! closes the side doors again and removes the old Smiler nest`：开门 → 重开 → 新地图的门格恢复为墙、`opened=false`、旧 `trap-*` 全部消失、十只尸潮重新就位、物资全部刷新；再次打开同一红叉门又生成 6 只 `runChaser` 笑魇。
- 浏览器回归（最终构建）：
  - 首轮打开红叉门：侧门组从 8 变 7；
  - 同一 Level ! 重开：`sideDoors=8`、`doorGroups=8`、被打开过的那扇 `markedGroup=true`、所有门 `opened=false`、`trapCount=0`、`monsterGroups=1`、`hordeGroup=1`、物资全部未拿/未开；
  - 再按 E 打开恢复后的红叉门：6 只新笑魇与 7 个门组（一扇已开）。
- 容器（Level 0，最终构建）：抽屉被打开并取空 → `roomTaken=true / roomOpened=true / groupOpen=1 / itemVisible=false`；重开后 `roomTaken=false / roomOpened=false / clientTaken=false / clientOpened=false / groupRebuilt=true / groupOpen=0 / itemVisible=false`，且随后再次按 E 能成功拾取。
- 截图 `docs/screenshots/69-restart-regression-v118.png`：左列是首次尝试（红叉门打开后、抽屉取空后），右列是同一层重开后的状态（红叉门恢复并重新封闭、抽屉恢复关闭并有再次拾取提示）。

## 6. 踩空掉层调整（最新追加）

旧行为：非特殊层真实移动每 0.45 s 发一次 `fall`；服务器 4 s 冷却，每次冷却后按 1.8% 成功，成功后从全部特殊层（Level ! 与 L0.1）随机选择。玩家可能被反复丢进 Level !。

新规则（`shared/room.js`）：

- 导出的常量：`FLOOR_FALL_CHANCE = 0.018`、`FLOOR_FALL_LIMITED_CHANCE = 0.001`、`FLOOR_FALL_LEVEL_BANG_LIMIT = 2`。
- `Room.floorFallLevelBangCount` 记录**本局**通过踩空进入 Level ! 的次数。在特殊层内不会触发掉层，因此一次掉层进入 Level ! 后不会立即连锁。
- `_triggerFall()`：
  1. 若计数 `< 2`：按原来的 1.8% 判定，成功后在 Level ! 与 L0.1 中随机选择（进入 L0.1 不消耗 Level ! 次数）；
  2. 若计数 `≥ 2`：每次尝试按 **0.1%** 判定，成功后**只进入 L0.1 红室**，绝不再进入 Level !；
  3. 每次进入 Level ! 时计数 +1，因此本局最多 2 次。
- 计数重置时机：`Room.start()`（大厅新开局）和 `phase === 'won'` 后的 `restart`（通关后再开一局）；`restartLevel`、死亡自动重启、关卡推进等都不重置。
- 单元测试 `v1.18 floor falls enter Level ! at most twice; after that 0.1% and Red Room only`：
  - 连续两次 0 滚动进入 Level !，计数为 2；
  - 之后 0.5% / 0.4% 滚动均失败（证明不再是 1.8%，而已降到 0.1%）；
  - 0.05% 滚动成功 → 目标 L0.1（index 14）；即使滚动为 0 也只进 L0.1；Level ! 总进入次数保持 2；
  - `restartLevel` 后计数仍为 2；`start()` 新开局后计数归 0。

说明：“同一局”以房间的一次开局为单位；同一房间内的所有玩家共享这个计数（掉层本来就是全队一起掉）。联机时该计数保存在服务器房间对象里，随房间生命周期存在。

## 7. 测试

### 7.1 单元测试

`node --test tests/*.test.js`：**58 / 58 通过**（最终构建；日志 `docs/verification/unit-v1.18.0.log`）。相对 v1.17 的 52 项新增 6 项：

- `v1.18 Level ! horde picture is one dense sprite containing every entity family`
- `v1.18 individual entity sprites remain intact alongside the horde picture`
- `v1.18 Level ! horde is relentless and stays close behind a sprinting runner`
- `v1.18 the red-X Smiler nest never gives up and closes on a stopped runner`
- `v1.18 restarting Level ! closes the side doors again and removes the old Smiler nest`
- `v1.18 floor falls enter Level ! at most twice; after that 0.1% and Red Room only`

### 7.2 浏览器 E2E（最终构建）

| 测试 | 结果 | 日志 |
| --- | --- | --- |
| `e2e-v118.mjs`（新） | 通过 | `docs/verification/e2e-v118-v1.18.0.log` |
| `e2e-escape-run.mjs`（真实键盘 206.3 s） | 通过 | `docs/verification/e2e-escape-run-v1.18.0.log` |
| `e2e-webgl.mjs` | 通过 | `docs/verification/e2e-webgl-v1.18.0.log` |
| `e2e-standalone.mjs` | 通过 | `docs/verification/e2e-standalone-v1.18.0.log` |
| `e2e-lowspec.mjs` | 通过 | `docs/verification/e2e-lowspec-v1.18.0.log` |
| `e2e-single.mjs` | 通过 | `docs/verification/e2e-single-v1.18.0.log` |
| `e2e-multiplayer.mjs` | 通过（首次被随机踩空打断，重跑通过） | `docs/verification/e2e-multiplayer-v1.18.0.log` |
| `e2e-guest-entry.mjs` | 通过（首次测试端口 EACCES，重跑通过） | `docs/verification/e2e-guest-entry-v1.18.0.log` |
| `e2e-killcams.mjs` | 通过 | `docs/verification/e2e-killcams-v1.18.0.log` |
| `e2e-entities-canvas.mjs`（含回望尸潮） | 通过（10 只尸潮 + 单张图绘制无报错） | `docs/verification/e2e-entities-canvas-v1.18.0.log` |
| `e2e-touch.mjs` | 通过 | `docs/verification/e2e-touch-v1.18.0.log` |
| `e2e-public-url.mjs` | 通过 | `docs/verification/e2e-public-url-v1.18.0.log` |
| 公网双人（`e2e-public-live.mjs`） | 通过（房间 NKEY，2 人进入 L0） | `docs/verification/live-public-funnel-v1.18.0.log` |

关键数字：

- WebGL（1440×900 均衡档，最终构建）：L0 **36.3 fps**（229 draw calls、333,100 triangles）；L9 39.7、L10 36.8、L11 33.7、L12 36.5、L13 36.4 fps。
- 低配 Canvas（无 WebGL，4× CPU 降速，273×154 均衡档，最终构建）：L9 **25.2**、L10 **27.4**、L11 **31.2**、L12 **31.1**、L13 **28.7 fps**（门槛 15）。v1.17 时曾因后台重载降到 13.7/11.0；本次通过。
- Canvas Level ! 回望：最近/最远 1.32/1.71 m，10 只尸潮全 chase，截图与日志见上。
- 真实冲刺最终构建：**206.3 秒 / 100 HP**，全程 `chased=true`、体力 100；音乐 200.517 秒、暂停/循环/路由/不回落合成警报等检查均通过。
- 离线单文件构建检查：web HTML 1079.4 kB + 懒加载 MP3 8,022,779 B；离线 HTML 11525.8 kB（含内嵌 MP3）。

### 7.3 诚实说明

- 双人联机第一次尝试在 L0 被游戏的随机踩空机制（1.8%）送进 Level ! 而中断；当时新增的持续追猎使死亡很快，测试等待跳跃时超时。重跑通过，失败日志保留在 `docs/verification/e2e-multiplayer-v1.18.0-first-attempt-floorfall.log`。完成掉层上限调整后，在最终构建上重跑通过。
- `e2e-guest-entry` 第一次在 `test-server.mjs` 选中 127.0.0.1:20732 时触发 Windows 的 EACCES（端口被系统保留/占用），属于测试临时服务器端口选择问题，不是游戏逻辑失败；重跑通过，日志保留为 `...first-attempt-port-eacces.log`。
- 低配 Canvas 的绝对帧率门槛与当时机器负载有关；本报告只记录最终构建在本次运行中的实测值，不承诺任何负载下都恒定超过 15 fps。
- 尸潮图是一张平面公告板（按“一张图片”的要求），并非 33 个独立 3D 模型；如果以后希望改用独立 3D 模型或调整图片风格，可在此实现上继续迭代。

## 8. 构建、体积与公网

- 构建：`npm run build`（在最终含掉层上限调整的代码上执行）成功。
- 文件体积：`dist/index.html` **1,105,350 B**（约 1.11 MB）；`play.html` 与 `后室回声_双击即玩.html` **11,802,381 B**（约 11.8 MB）；`dist/assets/level-bang-DLwsuGgZ.mp3` 8,022,779 B。线上版 JS/CSS 内联进 `dist/index.html`，MP3 仍是按需加载的独立缓存资源。
- 本地服务器：v1.18.0 验证中重启了两次以加载后端改动（旧 19572 → 5552 → 最终 **4964**）；重启时无活跃房间。
- 公网页（最终构建）：`GET https://desktop-78mme3q.tail8be3c9.ts.net/` → HTTP 200，**Content-Length 1,105,350**，下载约 **1.64 s**，包含 `PROTOTYPE v1.18.0`，不包含内嵌 MP3 base64，仍引用 `./assets/level-bang-DLwsuGgZ.mp3`；MP3 仍返回 200 / audio/mpeg / Accept-Ranges: bytes。
- 公网实时双人复测：`E2E_PUBLIC_LIVE_OK`，房间 **NKEY**，两名玩家进入 L0（日志 `docs/verification/live-public-funnel-v1.18.0.log`，页面与服务器记录 `docs/verification/public-page-v1.18.0.log`）。

## 9. 主要改动文件

- `shared/room.js`：`runChaser` / `horde` 标记、持续追猎与速度节奏、红叉房笑魇持续目标、掉层上限与 0.1% 规则、相关公开字段。
- `src/voxel3d.js`：移除幽灵公告板；新增单张全实体图公告板与 `level-bang-horde` 组；重开世界重建配合；侧门组命名。
- `src/game.js`：`clearLevel()` 强制 Voxel 缓存失效；同步 `horde`/`runChaser`；Canvas 后备只画一张尸潮图。
- `src/textures.js`：新增 `buildHordeSprite()`、`HORDE_SPRITE_SIZE/KINDS` 与 `horde` 贴图；原有 11 类实体贴图保留。
- 删除：`src/chase-sprite-data.js`、`assets/thirdparty/dark_ghost_fly.png`；更新 `.dockerignore`。
- 测试：`tests/room.test.js`（新增 4 项）、`tests/horde.test.js`（新增 2 项）。
- 新增脚本：`scripts/e2e-v118.mjs`、`scripts/capture-v118.mjs`；`package.json` 版本 1.18.0、`test:e2e:v118` 与 E2E 总脚本更新。
- 文档/截图：本报告、`docs/DEPLOY_PUBLIC.md`、`docs/THIRD_PARTY_ASSETS.md`、`README.md`、`docs/screenshots/67…70`、`docs/verification/*-v1.18.0.log`。
