# v1.23.0 验证报告：沉浸式传送门、马尼拉房间、回廊镜像与红室陷阱

日期：2027-01-01  
版本：`1.23.0`  
基础：v1.22.0（LEVEL 188「百叶窗」、窗户实体、低理智幻觉）。存档格式未变（`ROOM_SAVE_VERSION = 1`）。

## 1. 视频创意的转译

参考视频：**《当后室装上沉浸式传送门……开发一个MC后室服（9）》**（B 站 BV1azsK6TEzw，UP：囧老忘JiongLaoWang）。实际查看了 00:36–03:00 与 06:16–08:22 两段（视频内嵌字幕）。

| 视频中的创意 | 本作实现 |
| --- | --- |
| LEVEL 0 中的沉浸式传送门，把相似走廊无缝接起来 | Level 0 四角 4 扇**深色橡木门**与底部 1 扇**红门**；触发范围为 1.35 m，进入门框即被服务端传送 |
| 一区与二区之间走廊两端对接，形成“走不到尽头” | **阈限回廊（LEVEL 0.3）**：隔离的三格宽长廊两端各一扇回环门，西端 → 东端内侧，东端 → 西端内侧，并反向朝向；循环时触发屏幕撕裂 |
| 大房间里用传送门衔接 | 马尼拉房间四角的深色橡木门分别通回 Level 0 四个角落；画廊枢纽的三扇门通向回廊、镜像房与马尼拉 |
| 未完工的镜像房、颠倒重力 | 镜像房入口将 `gravityFlipped` 设为 true：画面 CSS 旋转 180°，WASD 前后/左右与鼠标 X/Y 视角方向全部反转；出口门恢复 false。房间在物理上与主区隔离，只能靠传送门进出 |
| 双面 / 两端对接的传送门 | 回环两端是可双向往返的一对传送门（各自指向对方）；画廊中段侧门单向回到枢纽 |
| 性能：只在穿过门时短暂故障 | 没有实时递归视口；每次传送只切坐标或层级并重建目标区域，传送瞬间叠加 0.68 秒屏幕撕裂层。WebGL 为每扇门建立独立门框与动态门面模型；Canvas 用像素立牌 |
| 深色橡木门后是马尼拉安全屋 | **马尼拉房间（LEVEL 0.2）**：安全屋主题、无怪物、生命/理智缓慢恢复；四扇回程门 + 一扇通往回廊的门 |
| 食物：杏仁水、干粮、面包、曲奇、肉/鱼/蔬菜罐头 | 安全屋 `foods` 生成 6 种即食补给；捡到即恢复生命/理智、不占五个快捷栏。原有杏仁水仍按原规则入包 |
| 桌上的 M.E.G. 文件，每人可拿一份、不可重复拿第二份 | 每局 2 份 `megfile`；拾取后仅向该玩家发送 `megfile` 事件，弹出文件窗口并暂停；关闭后显示继续卡片。`megFilesTaken` 持久化，离开再进安全屋不会重新生成已读文件 |
| 红室：单向进门、无限饥饿/衰竭、红色滤镜、没有物资箱、死亡是唯一离开方式 | 红门为单向跨层门；红室 `items=[]`、`monsters=[]`，生命 -2.4/s、理智 -4.2/s，红色滤镜 + 红色脉冲 + HUD 异常条；全员死亡后 2.4 秒自动回到进入前的大厅（满血、新背包） |
| 拒绝方块：家具/门不可破坏 | 本作没有自由建造与方块破坏系统；安全屋的不可破坏性通过“无怪物、无战斗、只读场景”体现，没有单独的 barrier 方块实体 |

未照搬的部分：真实递归“从门里看见另一条走廊/自己的背影”的渲染、每名玩家独立战利品实例、物资箱保底 3 件与定时刷新、真正的镜像反射（本作用 180° 视角与输入反转表现“颠倒重力”，不是实时镜面）。

## 2. 实现细节

### 2.1 地图与传送门数据

- `shared/mapgen.js` 新增 `addPortal()`、`carveDoorApproach()`、`carveManila()`、`carvePortalHall()`。
- 每个传送门：
  `{ id, kind, cellX, cellZ, x, z, yaw, radius, arriveX, arriveZ, arriveYaw, targetLevel, targetPortal, gravity, glitch, oneWay, label }`。
- 目标层由 `targetLevel`（`null` 表示同层）与 `targetPortal` 指定；抵达坐标属于**目标门**，因此同层与跨层共用同一套落点逻辑。
- Level 0 的四角门先清 3×3 地块，再从门口向大厅中心清一条 L 形 1 格通道，保证从门里出来后可以步行离开，同时不破坏“出口很远”的生成约束。
- 新层含隔离区域时，物品、任务、怪物与出口只从 BFS `dist >= 0` 的可达格中选取；传送门周围一格不做补给，避免拾取与传送互相打断。

### 2.2 同层 / 跨层传送

- `Room._updatePortals()` 每个模拟 tick 检查存活玩家；距离 ≤ `radius` 且未处于冷却（1.35 s）时调用 `_usePortal()`。
- 同层：只移动触发者到目标门的 `arriveX/arriveZ`，设置 `arriveYaw`、`gravityFlipped`（若门声明）与冷却；客户端在 `you` 包发现位移 > 2.5 m 时直接对齐本地相机，避免服务端位置与本地位置分叉。
- 跨层：全队随触发者一起进入目标层（与原有撤离门一致）；`_loadLevel(false, { preserveVitals, spawnPortalId, gravity })` 保留每名玩家的生命、理智、电量、背包与存活状态，按目标门的抵达点横向展开队伍，设置到达冷却与重力状态。
- 返回层维护：从主线进入特殊层时记录 `returnMainLevel`；特殊层之间互跳不覆盖；回 Level 0 时清空。
- 红门：`targetLevel=14, targetPortal=null, oneWay=true`；进入红室后 `removeSupplies` 规则清空所有物品。

### 2.3 红色陷阱

- `LEVELS[14]` 新增 `redTrap: true`、`removeSupplies: true`。
- `Room.update()` 对红室存活玩家直接扣生命/理智，不经 `_damagePlayer` 的出生保护；`_killPlayer(..., 'redtrap')` 有专属死亡文案。
- `Room._checkPartyState()` 置 `phase='failed'`、`restartTimer=2.4`；`Room.update()` 的 failed 分支检测红室，把 `level` 切回 `returnMainLevel` 后以 `resetInventory=true` 加载。
- 修复单人失败流程：`LocalSession.pump()` 与 `main.js tick()` 以前在 `phase/screen === 'failed'` 时停止推进，导致 2.4 秒自动重启计时永远不走；现在允许 failed 阶段继续 pump，红室与普通层团灭都能正常自动重开。

### 2.4 马尼拉房间与拾取

- `LEVELS[21]`：`layout='manila'`、`safeRoom=true`、`noEscape=true`、`excludeFromFalls=true`；地图 33×33。
- 安全屋主循环不再生成敌对实体；`Room.update()` 增加生命 +1.2/s、理智 +2.2/s 的缓慢恢复。
- 新物品：`ration`、`bread`、`cookie`、`canned_meat`、`canned_fish`、`canned_veg`（`instant: true`，带 `restoreHp/restoreSanity`）与 `megfile`（`megfile: true`）。
- `_tryPickup()` 对 `instant` 物品跳过容量检查、不写入背包，直接修改生命/理智或发送文档事件；普通物品与任务物品逻辑不变。
- 文档事件只 `_send(playerId, ...)`；`megFilesTaken` 在 Room 构造、序列化字段（`shared/room-save.js`）中保留。
- `showMegDocument()` 释放指针、停用控制并打开暂停遮罩，再显示文件弹窗；这样鼠标可点击“收起文件”，关闭后露出继续卡片供触屏/拖拽视角玩家恢复。

### 2.5 阈限回廊与镜像房

- `LEVELS[22]`：`layout='portal'`、`portalComplex=true`、`noEscape=true`、`excludeFromFalls=true`；地图 35×35。
- 画廊枢纽在 (5..12, 5..10)，通道与正常出口仍满足 mapgen 的远距离撤离约束；回环长廊 (2..26, 17..19) 与主区留出两格以上墙体间隔，镜像房 (3..10, 24..31) 独立隔离。
- 7 扇门：`gallery-return`（回马尼拉）、`gallery-loop-in`（枢纽→西端）、`gallery-loop-west/east`（互指）、`gallery-loop-exit`（中段侧门→枢纽）、`gallery-mirror-in`（gravity=true）、`gallery-mirror-out`（gravity=false）。
- `_usePortal()` 同层 `gravity` 只在门显式声明布尔值时修改玩家标记；镜像入口与出口因此一进一出成对。
- 客户端 `Game._applyGravityView()`：仅在 `gravityFlipped && playing && alive && !dead && !spectating` 时给 body 加 `is-gravity-flipped`；CSS 把 `#game-canvas` 旋转 180°；输入层在镜像状态下对前后/左右和鼠标/触屏视角都乘 -1；`is-glitch-zero` 时使用带 180° 旋转的专用 keyframes，避免故障动画覆盖翻转。

### 2.6 渲染与界面

- WebGL：`src/voxel3d.js` 新增 `LOOKS.manila/portal`、`getPortalTexture(kind)`、`buildPortalModel(kind)`、`_syncPortals()`；每扇门是双柱门框 + 门楣 + 门槛 + 透明门面 + 发光精灵。`manila/return/red` 使用不同木色/金属色，`loop/mirror` 使用紫/蓝发光门面与横向扫描条，并以透明度/轻微位移脉动。
- Canvas：`getSpriteTexture('portal:<kind>')` 对应 `buildPortalSprite()`；`PORTAL_VIEW` 提供高度/宽度/光晕；`getSpriteTexture('item:<new>')` 对应 `buildPantrySprite()`。
- 物品模型：`buildItemModel()` 为 6 种食物与 M.E.G. 文件构建独立低模（包装、面包、曲奇、罐头、纸张）。
- HUD：`L0.2` / `L0.3` 标签、`LEVEL 0.2/0.3 / SPECIAL` 徽标、目标文字、安全屋/红室/回廊的档案页说明；红室与镜像状态通过 `#anomaly-banner` 显示；`#red-room-layer` 与 `body.is-red-trap` 叠加红色滤镜和呼吸动画；`body.is-portal-jump` 短暂显示故障层。
- 帮助手册加入 v1.23 传送门与补给说明；档案卡版本号 `v1.23.0`。

### 2.7 客户端本地与网络同步

- `you` 包新增 `yaw`、`pitch`、`gravityFlipped`、`redTrap`；`snap` 的玩家列表新增 `gravityFlipped`。
- 同层传送后客户端在 `applyYou()` 按服务端坐标直接重定位（>2.5 m）；跨层通过 `level` 消息中的 spawn 点落位。
- `LocalSession.pump()` / `tick()` 允许 failed 阶段继续更新，修复单人自动重启。

## 3. 验证结果（最终构建）

### 3.1 构建

- `npm test`：**78 / 78 通过**（`tests/puzzles.test.js`、`tests/mapgen.test.js`、`tests/room.test.js` 等）。
- 新增单测覆盖：
  - 所有传送门的到达点可行走、距自身触发半径足够远、目标门存在；
  - Level 0 四扇马尼拉门 + 红门；马尼拉 4 回程门 + 回廊门 + 6 种食物 + 2 份文件；回廊 4 个 loop 门、2 个 mirror 门；回环区在 BFS 上确实与主区不连通；
  - 完整 roundtrip：Level 0 → 马尼拉 → 回廊 → 回环 → 镜像 → 回廊枢纽 → 侧门 → 马尼拉 → Level 0，逐段断言层级、落点、重力、返回层；
  - 红门单向、无物资、无怪物、持续扣血、死亡后自动回 Level 0 且满血；
  - 文件事件只发给拾取者，食物立即恢复生命/理智且不污染背包，离开再进不刷新已读文件。
- 最终构建大小：
  - `dist/index.html` = **1,234,124 B**；`play.html` / `后室回声_双击即玩.html` = **11,931,155 B**。
  - JS 1,084.43 kB（gzip 315.29 kB）；CSS 95.85 kB（gzip 21.54 kB）；MP3 仍为独立懒加载 8,022,779 B。

### 3.2 新浏览器回归 `scripts/e2e-v123.mjs`（最终 `dist`）

结果：`E2E_V123_OK`。实测日志摘要：

- Level 0：5 扇传送门（4 个 `manila`、1 个 `red`），WebGL `portalGroups=5`，截图 `87-level0-portal-door-v123.png`。
- 马尼拉：`theme=manila`、5 扇门、5 个 WebGL 模型、`monsters=0`、落点正确、`gravity=false`。
- M.E.G. 文件：弹出 `M.E.G. 文件 01 · 马尼拉房间` 弹窗，正文 150 字；点击“收起文件”成功。
- 即食食物：`taken=true`、背包六项全部有限；生命与理智提升。
- 阈限回廊：`theme=portal`、7 扇门、7 个模型。
- 回环西端 → 东端内侧：`x=33.75`，停留同层，屏幕撕裂观察器 `portalFxSeen=true`。
- 镜像入口：`gravityFlipped=true`、body 含 `is-gravity-flipped`、canvas transform 为 `matrix(-1.004,0,0,-1.004,0,0)`、提示条含“重力翻转”；额外在页面内调用 `updateLocal(0.12)` 按住 W，位移 0.48 m 且沿逻辑前方点积为 **-0.48**（确认输入随画面反转）。
- 镜像出口：`gravityFlipped=false`、body 无翻转类。
- 回廊中段侧门回到枢纽；回廊 → 马尼拉 → Level 0，落点正确、`returnMainLevel=null`。
- 红室：`theme=redroom`、`is-red-trap`、提示条“红室 · 生命与理智持续流失 · 死亡才能离开”、`items=0`、`monsters=0`、生命从 100 持续降至 57 左右。
- 红室死亡：自动回到 Level 0、`screen=playing`、`hp=100`、红色类移除。
- Canvas 后备：马尼拉与回廊主题可加载，分别有 5 / 7 扇门；`renderer=canvas`，无浏览器错误。

### 3.3 回归

最终构建 `dist` 下全部通过：

- `scripts/e2e-v122.mjs`：`E2E_V122_OK`
- `scripts/e2e-v121.mjs`：`E2E_V121_OK`
- `scripts/e2e-multiplayer.mjs`：`E2E_MULTIPLAYER_OK`
- `scripts/e2e-save.mjs`：`E2E_SAVE_OK`
- `scripts/e2e-single.mjs`：`E2E_SINGLE_OK`（19 章主线全流程）

未重跑完整历史 E2E 套件（touch/public-url/webgl/standalone 等）与 FPS 性能基准；本轮也未做真人长时间平衡试玩。新增的传送门每层仅 5–7 个静态模型，传送时仅重建目标层；无法给出精确帧率结论，需在部署机与玩家设备上实测。

## 4. 部署与兼容

- 部署时 8787 原本未运行（无 node 进程）；`scripts/ensure-game-server.ps1` 启动 **pid 23388**，`/api/health` 为 `rooms:19, players:0`，`saves/` 的 19 个存档文件保留。公网 `https://desktop-78mme3q.tail8be3c9.ts.net/` 返回 HTTP 200 / 1,234,124 B，页面包含 `PROTOTYPE v1.23.0`、`马尼拉房间`、`meg-modal`、`portal` 标记；公网健康检查正常。详见 `docs/verification/public-page-v1.23.0.log`。
- 旧存档的地图没有 `portals`，因此旧进行中房间不会凭空出现新门；新进入/重新生成的层级正常带门。
- 旧玩家对象缺 `portalCooldown`/`gravityFlipped` 时，代码用 `?? 0`/布尔默认处理；`megFilesTaken` 缺省为 `[]`。
- 已知行为：马尼拉食物每次重新进入会刷新，文件按局只读一次；如果希望“补给箱定时刷新/每玩家独立战利品”，需要额外的实例化容器与计时系统，本轮未实现。

## 5. 修改文件

- 共享：`shared/config.js`、`shared/mapgen.js`、`shared/room.js`、`shared/room-save.js`、`server/app.js`（上一版以来的未提交改动延续）。
- 客户端：`src/main.js`、`src/game.js`、`src/voxel3d.js`、`src/textures.js`、`src/styles.css`、`src/net.js`（单人 failed pump 修复）、`index.html`。
- 测试：`tests/puzzles.test.js`、`tests/mapgen.test.js`、`tests/room.test.js`、`scripts/e2e-v123.mjs`、`scripts/e2e-single.mjs`、`package.json`、`package-lock.json`。
- 文档与截图：`README.md`、`docs/DEPLOY_PUBLIC.md`、本报告、`docs/verification/*-v1.23.0.log`、`docs/screenshots/87…95-*v123.png`。
