# v1.24.0 验证报告：不可见接缝、无限走廊与跨层热切换

日期：2027-01-01  
版本：`1.24.0`（推翻 v1.23 的可见门框方案）  
基础：v1.23.0 的马尼拉房间、阈限回廊、镜像重力、红室陷阱与 M.E.G. 文件逻辑保留。存档格式不变（`ROOM_SAVE_VERSION = 1`）。

## 1. 这次纠正的核心

v1.23 把“沉浸式传送门”做成了可见的发光门面与木质门框，并在传送时播放故障层和 toast；这不符合参考视频里“无缝、看不见、像墙角自然延续”的效果。v1.24 的改动：

1. **不再渲染任何传送门对象**：WebGL 不调用 `_syncPortals`，`portalGroups` 恒为 0；Canvas 不添加 `portal:*` 精灵；删除 `is-portal-jump` 屏裂 CSS 与 `triggerPortalFx`。
2. **不再通知玩家**：`Room._usePortal` 不发送 `portal` 事件、不弹 toast、不播音效；跨层 `_loadLevel` 在无缝入口下不发“进入层”toast。
3. **全部 23 层都有隐藏同层循环**：每层生成一对朝向相反的墙角/死路接缝，进入后保持朝向落到另一端内侧。进入时只修改单个玩家的坐标，不换层、不重建场景，因此是真正的同层无缝循环，可产生“无限长廊”。
4. **跨层接缝改为原地热切换**：不弹层级标题、不弹暂停、不释放鼠标锁定、不清空按住的 W/A/S/D、不重置体力/俯仰/生命/电量/背包；目标层消息同步换图后继续前进。
5. **红室与目标层提前准备**：空闲帧预生成目标层地图并预热主题贴图，包括固定红室 L14；实测预取网格与实时网格一致。**不是**常驻双 WebGL 世界或服务器区块流式渲染。

## 2. 实现细节

### 2.1 隐藏接缝生成

- `shared/mapgen.js` 新增 `findGenericSeamPair()`：
  - 候选格是 `openDirs.length === 1` 的死路，或至少两面垂直墙的凸角；走廊中央（两面相对墙）不算。
  - 候选格必须在远离出生点的区域，且避开既有接缝 2 格范围；在 `escapeRun`（Level !）中只允许主跑道以外的凹槽。
  - 候选必须朝一个方向至少有两个连续地板格（`x+dir`、`x+2dir`），以便到达点与继续前进的空间充足。
  - 只配对 `dir` 相反的两个候选，保证 A→B 与 B→A 时到达朝向等于进入时行走方向。
- 生成顺序调整：**先选出口，再放通用接缝**。出口 2 格范围内不放接缝，避免把紫晶圣堂的北端祭坛、Level ! 的东端电梯等设计出口挤到别处。
- 默认 `radius=0.95`、`arriveDistance=1.9`；到达点距接缝中心大于触发半径，不会立刻回弹。
- Level ! 在跑道外新增两个 1×2 角落凹槽（西端后方、东端后段各一个）作为隐藏循环入口；它们不占用主直廊、不使用侧门、不与撤离电梯冲突。
- 马尼拉安全屋新增两处墙边 1×2 凹口，作为其通用隐藏循环；画廊保留既有东西回环（`gallery-loop-west/east`），不重复生成。
- 对 24 个种子 × 23 个层级运行压力探测：每层都有互相指向的 loop 对、所有到达点可站立、所有出口路径仍大于地图尺寸。

### 2.2 跨层朝向与落点

- Level 0 四个角落的 `manila-door-i` 现在指向**对侧** `manila-return-(3-i)`：例如 Level 0 NW 角（朝 NW 走进墙角）→ 马尼拉 SE 角（到里面仍朝 NW 走向房间中心），不会 180° 回头。
- 马尼拉 `manila-gallery` 与画廊 `gallery-return` 互设 `arriveYaw`，使往返方向的进入朝向各自匹配。
- 画廊 `gallery-loop-in` 朝西定义，使玩家向东走进枢纽接缝后，落在长廊西端并继续朝东；`gallery-hub-arrive` 与 `gallery-mirror-out` 等使用独立 `arriveYaw`。
- 红室新增仅作落点的 `red-arrival` 锚点（半径 0.05、`targetPortal=null`），Level 0 红角的目标改为 `red-arrival`；玩家朝南进入红角后，从红室入口继续朝南，不会突然转向。
- `gallery-loop-exit` 目标改为 `gallery-hub-arrive`，不再复用会与马尼拉方向冲突的 `gallery-return`。

### 2.3 无缝跨层客户端路径

- `Room._usePortal()` 跨层时写 `pendingEntry = { source:'seam', seamless:true }`，调用 `_loadLevel(..., { preserveVitals:true, seamless:true, spawnPortalId, gravity })`。
- `Room._loadLevel()`：
  - 保留生命、理智、电量、背包、开关手电状态、`pitch`、`moving/sprinting/crouching`；`gravityFlipped` 按目标接缝的 `gravity` 设置。
  - 给每名玩家设置 1.35 s 到达冷却。
  - 如果 `entryInfo.seamless` 为真，不发送“进入 XX 层”toast。
  - 层级消息增加 `worldSeed`（基础种子）用于客户端离线预取；`seed` 仍是当前地图种子。
- `src/main.js` `enterPlaying()` 开头检测 `message.entry?.seamless && state.screen==='playing'`，走 `enterSeamless()`：
  - 不调用 `setScreen()`（避免重置图层/指针锁）、`showLevelIntro()`、`showPauseOverlay()`、`enterLevelMusic()` 或 `exitPointerLock()`；不发提示。
  - 只更新 `state.level`、清理临时 UI、调用 `game.loadLevel(message, { seamless:true })`、`updateHud(true)`。
- `Game.loadLevel(message, { seamless:true })`：
  - 在重建前保存 `keys`、`touchMove`、`controlActive`、自机生命/理智/电量/手电/背包、体力/力竭/能量加速/蹲伏、视角俯仰（服务端 spawn 里带）。
  - 重建后恢复这些状态；仅非无缝时播放 `audio.levelDown()`，仅非无缝时清空按键/控制。
  - 不调用 `clearHallucination` 之外的过场；同帧换图。
- `Room.handle` 的 `state` 接受服务端坐标，不依赖客户端预测；同层接缝由 Room 在 tick 内改坐标并下个快照/`you` 包确认。客户端在 `applyYou()` 发现位移 > 2.5 m 时直接对齐本地相机（沿用 v1.23）。

### 2.4 目标层与红室预取

- `Game._scheduleSeamPrefetch(worldSeed)` 在每次 `loadLevel()` 后调用；种子变化时清空重排。
- 预取目标固定包括 **14（红室）、21（马尼拉）、22（回廊）**，加上当前地图所有跨层接缝的 `targetLevel`；跳过当前层。
- 使用 `window.setTimeout` 逐层空闲执行：`getThemeTextures(LEVELS[i].theme)` 预热贴图缓存，`generateMap(worldSeed, i)` 存入 `game.prefetchedMaps`。
- 预取为纯优化：失败不影响进入。进入后 `game.map.seed` 与预取地图一致；e2e 对 `grid` 做逐格 JSON 对比，红室预取与实时完全一致。
- 局限：预取不构建隐藏的第二个 Three.js 场景；跨层切换帧仍执行 `VoxelDreamRenderer._buildWorld()`。因此是“无加载 UI、地图/贴图已备好的同帧热切换”，不是 Minecraft 式常驻区块渲染。

### 2.5 红室与其他特殊层网络

- 与 v1.23 相同：红室单向、`items=[]`、`monsters=[]`、生命 -2.4/s、理智 -4.2/s、红色滤镜和异常提示、全灭后回 Level 0。新增红室自身隐藏循环（`seam-loop-a/b`）与 `red-arrival` 锚点。
- 马尼拉：4 个对侧返回接缝 + 回廊接缝 + 隐藏循环；安全屋恢复、6 种即食补给、2 份 M.E.G. 文件保持；文件事件只发给拾取者并暂停弹窗。
- 阈限回廊：枢纽接缝、回环长廊、镜像房入口/出口、中段回枢纽接缝；回环节点增加 `gallery-hub-arrive` 锚点；镜像反转 180° 与输入反转保持。

## 3. 验证结果（最终构建）

### 3.1 构建与单测

- `npm test`：**80 / 80 通过**。
- 新增/更新测试：
  - 所有层级（23 个）的每个种子（24 个）都有同层互指 loop 对，且 `hidden=true`、`seamless=true`、半径 ≤ 1.0、到达点不在触发圈内；
  - 出口先选后放接缝，Violet Cathedral 祭坛出口和 Level ! 竞速出口不被挤走；
  - Level 0 红接缝指向 `red-arrival`，红室锚点存在；全层到达点可站立；
  - 房间级测试验证通用 loop 在 L1/L3/L7/L14 静默循环、不换层、不发 portal 事件、不发进入层 toast；
  - 既有 roundtrip 测试改用对侧配对的目标门 ID。
- 最终构建：
  - `dist/index.html` = **1,237,522 B**；`play.html` / `后室回声_双击即玩.html` = **11,934,553 B**。
  - Vite JS 1,088.01 kB（gzip 316.35 kB）；CSS 95.65 kB（gzip 21.48 kB）；MP3 8,022,779 B（独立懒加载）。

### 3.2 `scripts/e2e-v124.mjs`（最终 `dist`）

结果：`E2E_V124_OK`。

- **L1 隐藏循环**：无 portal 模型（`modelCount=0`），红室已预取。从 `seam-loop-a` 外侧 2.2 m 按住 W 走入，落到 `seam-loop-b` 内侧 3.2 m 内；继续按住 W 260 ms，沿到达方向位移点积 **+1.0004**（继续向前）。全程 `screen=playing`、`controlActive=true`、`pauseOpen=false`、`introVisible=false`、`pointerLocked=true`（与进入前一致）、无 `is-portal-jump`、无 toast。
- **Level 0 → 马尼拉**：预取 14/21/22 均存在。按住 W 走进 `manila-door-0`，到达 `manila-return-3`（对侧）；进入朝向与源朝向差 `yawDelta=0`；继续 W 240 ms，前进点积 **+0.3728**。热切换后 `paused=false`、`pauseOpen=false`、`introVisible=false`、`pointerLocked` 不变、控制仍激活、无 toast、无屏裂类。
- **红室预取 + 热进入**：进入前 `prefetchedMaps.has(14)=true`；进入 Level 0 红接缝后 `redTrap=true`、`items.length=0`、红室有 `red-arrival/seam-loop-a/seam-loop-b`、`modelCount=0`；预取种子与实时种子相同，`JSON.stringify(prefetched.grid) === JSON.stringify(live.grid)` 为 true。进入时 `screen=playing`、控制激活、暂停/标题/pointerLock 均保持，toast 为空。
- 截图：`docs/screenshots/96-seam-loop-continuous-v124.png`、`97-seamless-manila-v124.png`、`98-red-prefetched-v124.png`（均无任何可见传送门）。

### 3.3 回归（最终构建 `dist`）

- `scripts/e2e-v123.mjs`：`E2E_V123_OK`（特殊层网络/马尼拉/食物与 MEG/回廊/镜像/红室/Canvas；门模型计数已更新为 0）
- `scripts/e2e-v122.mjs`：`E2E_V122_OK`
- `scripts/e2e-v121.mjs`：`E2E_V121_OK`
- `scripts/e2e-multiplayer.mjs`：`E2E_MULTIPLAYER_OK`
- `scripts/e2e-save.mjs`：`E2E_SAVE_OK`；本轮多次运行中出现过测试服务器页面启动超时与一次“房主迁移 toast 尚未出现”的时序失败；隔离页面启动检查正常，单独复跑通过，并已把 toast 断言改为等待出现（产品逻辑未改）。最终归档日志为通过版本。
- `scripts/e2e-escape-run.mjs`：`E2E_ESCAPE_RUN_OK`（Level ! 新增角落凹槽未破坏竞速）
- `scripts/e2e-single.mjs`：`E2E_SINGLE_OK`（19 章主线）

未重跑完整历史套件中的 WebGL/standalone/touch/public-url 等用例，也未做 FPS 基准或真人长时间试玩。

### 3.4 部署

- 重启前 8787 为 v1.23.0（pid 23388），`players:0`；`ensure-game-server.ps1` 启动 **pid 10084**，重启后 `/api/health` 为 `rooms:23, players:0`，`saves/` 保留 23 个文件。
- 公网 `https://desktop-78mme3q.tail8be3c9.ts.net/` 返回 HTTP 200 / **1,237,522 B**，包含 `PROTOTYPE v1.24.0`、`v1.24 看不见的接缝传送`、`meg-modal`；公网健康检查正常。
- 详见 `docs/verification/public-page-v1.24.0.log`。

## 4. 与参考效果的剩余差距

1. **常驻双世界渲染未实现**：当前跨层接缝是“地图/贴图预先备好 + 同帧重建 WebGL 世界 + 无加载 UI/无控制中断”。它避免了黑屏/标题/暂停/锁鼠标丢失，但不是 Minecraft 式服务器预生成区块、客户端持续渲染目的地。跨层瞬间仍可能有单帧场景重建开销；同层循环则完全不重建，是最接近视频“无缝无限走廊”的部分。
2. **整队 vs 单玩家跨层**：同层循环只移动触发玩家；跨层接缝沿用现有 Room 架构，会把全队一起换到目标层（与撤离门规则相同）。视频里不同玩家可以同时站在传送门两边/在不同维度；本作尚未做到每玩家独立的层级实例。
3. **红室预取内容**：已预生成地图与主题贴图，但未预构建红室的三维场景/实体模型；进入帧仍会重建该层。红室死亡回大厅、衰减、红色滤镜保持。
4. **不提供“从接缝看到对面实时画面”**：没有实时递归视口/镜像反射；靠同层循环的连续朝向、同帧热切换与无 UI 提示来营造无缝感。

## 5. 修改文件

- `shared/mapgen.js`：`findGenericSeamPair`、`findDirectedFloorCell`、全层隐藏循环、Level ! 凹槽、对侧配向、红室/画廊锚点与 `arriveYaw`、出口先选后放接缝、`hidden/seamless` 字段、默认半径/到达距离。
- `shared/room.js`：接缝静默、`pendingEntry.seamless`、保留 `pitch/moving/sprinting/crouching`、无 portal 事件/toast、`worldSeed` 下发。
- `src/main.js`：删除 portal 事件处理；新增 `enterSeamless()`；入口分支；文案更新。
- `src/game.js`：`loadLevel(..., {seamless})` 保留按键/体力/生命/背包/控制/俯仰；删除 portal Canvas 渲染与 `triggerPortalFx`；新增接缝预取 `prefetchedMaps`；删除 `PORTAL_VIEW`。
- `src/voxel3d.js`：停止调用 `_syncPortals`（不再绘制门模型）。
- `src/styles.css`：删除 `is-portal-jump` 屏裂规则。
- `shared/config.js`、`index.html`：移除可见门/门框描述，更新 v1.24 接缝说明与 L0.3 标签；版本号 1.24.0。
- `src/net.js` / `src/main.js`：保留 v1.23 的单人 failed pump 修复。
- 测试/脚本：`tests/mapgen.test.js`、`tests/room.test.js`、`scripts/e2e-v124.mjs`（新增）、`scripts/e2e-v123.mjs`（无门模型/无屏裂/新锚点计数）、`scripts/e2e-save.mjs`（等待迁移 toast）、`package.json`、`package-lock.json`。
- 文档/截图：`README.md`、`docs/DEPLOY_PUBLIC.md`、本报告、`docs/verification/*-v1.24.0.log`、`docs/screenshots/96…98-*v124.png`。
