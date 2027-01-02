# v1.22.0 验证报告：LEVEL 188「百叶窗」、窗户实体与低理智幻觉

日期：2027-01-01  
版本：`1.22.0`  
基础：v1.21.0（紫晶圣堂、五类视频实体、追击压迫感与视角修复）。存档格式未变（`ROOM_SAVE_VERSION` 仍为 1）。

## 1. 实现摘要

### 1.1 LEVEL 188「百叶窗」

- 在主线 L18 镜中马戏团之后新增 **第 19 个主线章节**，内部索引 20；`displayIndex: '188'`，名称「百叶窗」，副标题 `LEVEL 188 · THE BLINDS`。
- **地图**：复用并改名为 `blinds` 的小房间＋走廊平面（原 ward 网格：房间挂在主走廊两侧），房间与走廊的水平/竖直墙面上分布着会看人的窗户。地图尺寸 37×37。
- **主题 `blinds`**：泛黄壁纸、成排百叶窗（含透光缝隙）、旧地毯、带水渍的天花板与暖色灯光；墙面贴图程序生成，`THEME_LOOKS.blinds` / `surfaceBuilders.blinds` / `LOOKS.blinds` / `THEME_PROPS.blinds`（办公桌、箱子、垃圾桶等旧办公室道具）。
- **谜题**：新任务 `shutterpanel`「百叶窗开合盘」，复用 `lightsout` 联动灯阵机制，提供独立的任务名、动词、详情与面板文案（`TASK_INFO.shutterpanel.puzzleCopy`）。主线共 **19 章**（加 L! 与 L0.1 红室共 21 个层级）。
- **界面**：预览页新增 `L188 百叶窗` 标签；HUD 对带 `displayIndex` 的主线关卡显示 `LEVEL 188 / FINALE`；档案页 `LEVEL 188`；操作指南更新主线十九层与窗户机制。
- **实体**：每局生成 **5 扇「窗户」**（`windows: 5`），不生成旧层那种巡逻猎人；全部位于靠墙的地面格内、朝房间内部，只在该房间里生效。

### 1.2 墙上「窗户」实体（`window`）

- 新增 `window` 类型，加入地图生成、`MONSTER_INFO`、音效 cue、KillCam 别名、WebGL 模型与 Canvas 像素图：
  - **位置**：`shared/mapgen.js` 的生成器对 `window` 使用 `requireWall=true` 选格，再把实体沿靠墙方向偏移 1.62 m（仍在可行走格内，便于视线检测），并令 `yaw` 面向房间内部；客户端不按相机旋转它（`group.rotation.y = target.yaw`），所以它永远贴在墙上。
  - **模型**：`buildWindowModel()`——深色木窗框、窗台、15 根有倾角的百叶窗叶片、窗后苍白脸、两只异色发光眼（白/红）、牙齿与竖中梃；WebGL 动画在 `wake/attack` 时让叶片颤动/张开、眼睛放大、发光增强。Canvas 备用图 `buildWindowSprite()`。
  - **不追逐**：`window` 不调用 `_updateHound`，无巡逻/追击/近战攻击；Pack alert 也不会把它当作猎人。
- **行为**（`shared/room.js` 的 `_updateWindow()`）：
  - 对每个存活、非出生保护、与窗户距离 ≤28 m 且**几何视线可通**的玩家独立计时；视线被墙挡住（离开房间）立即清除计时。
  - **直视**：玩家视线方向与指向窗户的方向点积 > 0.55 时，视为看着它；每秒扣除 **3.2 点理智**，并清零背身计时；该帧设置 `_threat` 阻止安全状态下的理智恢复。
  - **背身**：几何视线可通但未直视时，`player.windowWatch[windowId].back += dt`；累计到 6 s 与 9 s 时分别发送“背后有点冷……”与“百叶窗正在自己打开——快回头！”警告；累计到 **10 s** 时调用 `_killPlayer(player, 'window')`，**直接死亡**（不经过 `_damagePlayer` 的生命值/出生保护判定），死亡原因写入 `death` 事件的 `cause: 'window'`。
  - 被看着时窗口模式为 `stare`，背身超过 5.5 s 为 `wake`，其余为 `wall`；每 4.5–7 s 发出一次 `roar` 类型的声音事件（客户端按距离播放窗户的干涩百叶窗声）。这些模式同步到快照并保存在存档中。
  - 每个玩家的背身计时随 `you` 消息以 `windowBack`（所有窗户中的最大值）发送给客户端，用于 HUD 倒计时。
  - 生成/重置：`_loadLevel()` 清空所有在场玩家的 `windowWatch`；`server/app.js` 的 `resumeIntoRoom()` 也会清空，避免在线恢复/换层后旧层窗户 id 误触发。
- **HUD 倒计时**：`#window-warning` 固定在屏幕下方，`windowBack > 1.2 s` 时显示「背后的百叶窗还在等 · 还剩 X 秒」，随 `you` 消息实时更新；死亡、观战、离开当前屏幕时隐藏。
- **击杀演出**：`KILL_CAM` 的 `TYPE_ALIASES.window = 'watcher'`，死亡时使用窗灵的黑色红眼脸＋窗框 KillCam（实测截图 `docs/screenshots/83-window-kill-v122.png`），并播放窗户专属的 `entityCue`。

### 1.3 低理智怪物幻觉与屏幕故障（仅客户端）

- 按“理智过半”即**低于一半（<50）**实现；全部在 `src/game.js` 的本地幻觉导演中，不进入服务器房间状态、不写入存档、队友看不到：
  - `Game.phantoms`（Map）保存只属于当前客户端的幻影；`_spawnPhantom()` 在前方/周围 4.2–10 m 内寻找有视线且可站立的地面格，随机选一种怪物像素图（窗户、窗灵、潜行者、笑魇、派对客、悲尸、猫灵、剥皮者、菌形巨怪、抓挠者、死亡飞蛾、肢丛），生命 0.8–1.9 s；低理智时优先落在视野前方 ±0.55 rad 内，更容易看见。
  - `_updatePhantoms(dt)`：理智 ≥50 或观察者/死亡/观战时清空、故障归零；`1 ≤ sanity <50` 时 `glitchLevel = 0.16 + ((50 - sanity)/50) * 0.74`，约每 1.7–4 s 生成 1 个幻影；`sanity <= 0.01` 时 `glitchLevel = 1`，最多 3 个幻影、每约 0.2 s 补充，确保至少 1 个持续存在。
  - **WebGL 渲染**：`_syncPhantoms()` 用独立 `THREE.Sprite` 池，复用原像素图生成半透明纹理，紫色偏色、闪烁、底部缺口、缓慢浮动；仅本地可见。
  - **Canvas 后备**：`_renderScene()` 把幻影加入同一 sprite 列表，带位置抖动与扫描行缺口。
  - **故障层**：`index.html` 新增 `#glitch-layer`；`src/styles.css` 的 `.glitch-layer` 提供扫描线、RGB 色带、错位切片与 `glitch-flicker` / `glitch-slice` / `glitch-scan` 动画。`body.is-glitching` 在低理智时启用，`body.is-glitch-zero` 在理智 0 时启用并让整个画面（含 `#game-canvas` 轻微抖动）持续故障。强度通过 CSS 变量 `--glitch`（0–1）驱动。
  - 客户端 `getHudState()` 新增 `glitchLevel`、`phantomCount`、`windowBack`；`updateHud()` 据此切换 body 类与 `--glitch`，并更新 `#window-warning`。HUD 理智阶段改为 **≥50 清醒 / 25–49 动摇 / <25 崩溃**。观察者会隐藏故障层、清空幻影，不出现“死后的幻觉”。
  - 原有服务端低理智文本/低语幻觉（<25 的 `hallucination` 事件）保留，与新幻觉系统叠加。

### 1.4 版本与兼容

- `package.json` / `package-lock.json` 升至 `1.22.0`；档案卡 `PROTOTYPE v1.22.0`；操作指南更新主线 19 层、LEVEL 188、窗户与幻觉说明。
- 新关卡索引 20 追加在末尾，原有索引 0–19 不变；旧存档可继续读取；完成 L18 后进入 Level 188 再通关。玩家新增 `windowWatch` 计时字段随存档保存；恢复/换层时清空。
- `TEST:e2e` 链新增 `test:e2e:v122`；`scripts/e2e-single.mjs` 的 19 个主线索引和任务截图映射已更新。

## 2. 验证

### 2.1 单元 / 协议测试

`node --test tests/*.test.js`：**73 / 73 通过**（`docs/verification/unit-v1.22.0.log`）。相比 v1.21 的 71 项新增 2 项，并更新了与层级总数/最终章绑定的旧断言：

1. `v1.22 Level 188 blinds is a new mainline chapter with five wall-mounted window entities`：关卡名称/显示编号/主题/布局/谜题/任务、5 个 `window` 实例、每个实例靠墙且仍在可行走格内、带 `yaw`。
2. `v1.22 the window drains sanity while watched and kills after 10 s of back-turned time`：直视一次 0.5 s 后理智从 100 到 98.4、模式 `stare`、背身计时清零；背身 4 s 后 `you.windowBack` 上报且未死亡；离开视线清除计时；重新背身 9.5 s 仍存活、10 s 立即死亡（`cause: 'window'`、HP 0）。
3. 既有测试更新：层级总数 21、主线 19、关卡列表新增百叶窗、默认计数字段加入 `windows`。

### 2.2 浏览器 E2E（最终构建）

- **`scripts/e2e-v122.mjs`（新增）通过**，`E2E_V122_OK`（`docs/verification/e2e-v122-v1.22.0.log`）：
  - Level 188：`theme='blinds'`、`mapSize=37`、`level=20`、`taskType='shutterpanel'`、`puzzleType='lightsout'`、5 个 `window`、WebGL `modelTypes` 含 `window`。
  - 直视：把玩家放在窗户所在格中心、正对窗户；`game.voxel.monsterGroups.get(windowId).visible === true`，实测理智 `100 → 98.94`（约 1 s，含一帧转向延迟），且 `windowBack` 留在低位。
  - 背身：转向房间内后 HUD 倒计时出现（`背后的百叶窗还在等 · 还剩 8.0 秒`，`windowBack≈2.0`，`hud.windowBack≈1.96`）；等待后 `alive=false`、`screen='failed'`、`dead=true`（10 秒贴脸秒杀）。
  - 低理智：客户端把理智固定 48（仅测试用 `applyYou` 包装）后出现幻影（示例类型 skinstealer）与 `is-glitching`（`glitchLevel 0.1896`、故障层 opacity 0.4055）。
  - 理智 0：`is-glitch-zero`、`glitchLevel=1`、`--glitch=1.00`；连续 6 次 320 ms 采样幻影数为 1–3，每帧至少 1 个，满足“一直出现”。
  - Canvas：`?renderer=canvas` 下 Level 188 可进入，主题 `blinds`、5 个窗户存在。
  - 全程无 pageerror / console error。截图：`80-level188-blinds-v122.png`、`81-window-looking-v122.png`、`82-window-warning-v122.png`、`83-window-kill-v122.png`、`84-hallucination-glitch-v122.png`、`85-zero-sanity-v122.png`、`86-level188-canvas-v122.png`。
- **`e2e-v121.mjs`**：最终构建回归通过（`E2E_V121_OK`，`docs/verification/e2e-v121-v1.22.0.log`）。
- **`e2e-multiplayer.mjs`**：最终构建通过（`E2E_MULTIPLAYER_OK`，`docs/verification/e2e-multiplayer-v1.22.0.log`）。
- **`e2e-save.mjs`**：最终构建通过（`E2E_SAVE_OK`，`docs/verification/e2e-save-v1.22.0.log`）。
- **`e2e-single.mjs`**：最终构建通过（`E2E_SINGLE_OK`，`docs/verification/e2e-single-v1.22.0.log`），完整经过 19 个主线章节（含 Level 188 的百叶窗开合盘）后进入胜利界面，再从胜利页重开并验证失败流程。

### 2.3 验证范围说明

- 未重跑 v1.18 整套历史 E2E（WebGL 基础、离线单文件、guest-entry、lowspec、escape、v118、Canvas 实体、touch、public-url 等）与 FPS 性能基准。
- 未做真人长时间平衡试玩。窗户的 3.2/s 理智消耗、6/9 秒警告、10 秒秒杀与幻觉频率是按设计实现并用自动化测试验收的；真实手感可能需要根据反馈微调。
- “理智过半”按低于 50 实现；如果本意是“高于 50”，请告知即可调整阈值。
- 每层固定 5 扇窗；窗户不移动、不可攻击；目前 KillCam 复用窗灵演出，没有单独绘制一套“百叶窗打开＋贴脸”的专属动画。
- 幻觉只是客户端视觉/声效，不影响服务器权威状态；在极低帧率下幻影存在时间会随游戏时间拉长；故障层在支持 `backdrop-filter`/混合模式的浏览器上效果更明显。

## 3. 构建与部署

- `npm run build` 成功（`docs/verification/build-v1.22.0.log`）：
  - `dist/index.html` **1,201,514 B**（build-single 1173.4 kB）；
  - `play.html` / `后室回声_双击即玩.html` **11,898,545 B**（11619.7 kB）；
  - JS 主包 1,058.25 kB（gzip 306.45 kB）、CSS 92.54 kB（gzip 20.73 kB）；Level ! MP3 仍为 8,022,779 B 独立懒加载；
  - `dist` 包含 `PROTOTYPE<br />v1.22.0`、`百叶窗`、`glitch-layer`、`window-warning`。
- 上线：
  - 重启前 `/api/health`：`{"ok":true,"name":"backrooms-echo","rooms":10,"players":0,"uptimeSeconds":4471}`（无在线玩家；10 个房间是已加载的挂起存档）。
  - 停止旧监听 pid **18816**（v1.21.0，`node.exe server/index.js`），`scripts/ensure-game-server.ps1` 启动新进程 pid **12060**。
  - 重启后：`{"ok":true,"name":"backrooms-echo","rooms":14,"players":0,"uptimeSeconds":2}`；`saves/` 现有 14 个文件，重启未删除任何存档。
  - 公网 `GET https://desktop-78mme3q.tail8be3c9.ts.net/`：HTTP 200，Content-Length **1,201,514**，包含 `PROTOTYPE<br />v1.22.0`、`百叶窗`、`glitch-layer`、`window-warning`；公网 `/api/health` 返回同一 v1.22 服务。详见 `docs/verification/public-page-v1.22.0.log`。
  - 最终 dist 在重启前已生成，旧 v1.21 服务端曾在短窗口托管 v1.22 静态文件；重启检查时 `players:0`，重启后服务端也是 v1.22。

## 4. 使用方式与已知边界

- **进入方式**：正常玩完 L18 镜中马戏团后进入 LEVEL 188；预览页/L188 标签与开发者模式可直接进入。层内只有窗户实体，没有其他猎人，重点是房间里的视线管理和理智管理。
- **窗户规则**：进入一个房间先找窗户；不要连续 10 秒背对同一扇窗。看它一次会重置计时但会扣理智；用镇静剂/杏仁水补理智，或离开房间（断视线）清零计时。屏幕下方的倒计时只在背身累计超过约 1.2 秒时出现；6 秒、9 秒还有文字警告。
- **幻觉**：理智低于 50 开始出现随机怪物幻影和故障画面；0 时持续幻觉与最大故障。幻影只属于本地客户端，不会在队友屏幕出现，也不会写入存档。
- **其他 v1.21 边界继续适用**（同浏览器身份、无云同步、存档上限 200、明文存档、自动重连范围、WebGL 为主/Canvas 缺少 3D 尖拱与玫瑰窗等）。
- **未验证**：完整历史 E2E、性能/FPS 基准、真人平衡试玩、窗户专属 KillCam、触屏体验。

## 5. 主要改动文件

- `shared/config.js`：索引 20 的 Level 188（`displayIndex:'188'`、`theme:'blinds'`、`layout:'blinds'`、`windows:5`、`shutterpanel` 任务）、`TASK_INFO.shutterpanel`、`MONSTER_INFO.window`、默认 `windows` 字段。
- `shared/mapgen.js`：`blinds` 布局分支、`window` 生成（靠墙选格、1.62 m 贴墙偏移、朝向房间）、`windows` 敌人计数、容器样式。
- `shared/room.js`：`window` 生成模式、`_updateWindow()`、死亡原因、`you.windowBack`、`_loadLevel` 清空 `windowWatch`、新玩家初始 `windowWatch`。
- `server/app.js`：`resumeIntoRoom` 清空旧 `windowWatch`。
- `src/game.js`：`phantoms`/`glitchLevel` 本地幻觉导演、`_spawnPhantom`/`_updatePhantoms`、HUD 字段、Canvas 幻影绘制与怪物尺寸表、`clearLevel`/`markSelfDead` 清理。
- `src/voxel3d.js`：`LOOKS.blinds`、`buildWindowModel`、`window` 模型分支与固定朝向、`animateMonster` 的 `window` 动画、`_syncPhantoms`、幻影贴图缓存与高度表、`_clearEntities` 清理。
- `src/textures.js`：`blinds` 主题贴图函数与 `THEME_LOOKS`/`surfaceBuilders`/`THEME_PROPS`、`buildWindowSprite` 及 `window` 贴图映射。
- `src/audio.js`：`window` 专属 `entityCue`；`src/kill-cam.js`：`window → watcher` 别名。
- `src/main.js`：HUD `LEVEL 188 / FINALE`、理智阶段 50 阈值、`is-glitching`/`is-glitch-zero`/`--glitch`、`#window-warning` 更新、新实体图鉴计数、`levelCode`。
- `index.html` / `src/styles.css`：L188 标签、`#glitch-layer`、`#window-warning`、故障/警告样式、帮助文案与版本号。
- `scripts/e2e-v122.mjs`（新）、`scripts/e2e-single.mjs`（19 章映射）、`scripts/e2e-v121.mjs` 保持。
- `tests/room.test.js`、`tests/puzzles.test.js`：2 项新增测试与层级数/主题断言更新。
- 文档与截图：`README.md`、`docs/DEPLOY_PUBLIC.md`、本报告、`docs/verification/*-v1.22.0.log`、`docs/screenshots/80…86-v122.png`。
