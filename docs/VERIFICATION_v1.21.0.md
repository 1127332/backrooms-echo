# v1.21.0 验证报告：紫晶圣堂、五类视频实体与怪物压迫感

日期：2027-01-01  
版本：`1.21.0`  
基础：v1.20.0（存档管理、自动重连、邀请链接）。本次是内容与体验更新，没有改动存档格式（`ROOM_SAVE_VERSION` 仍为 1）。

## 1. 实现摘要

### 1.1 紫晶圣堂（主线 L14，内部索引 15）

- 参考你提供的紫色水晶教堂图片，新增一整层 **紫晶圣堂**，使用原创的方块/低模语言转译，而不是复制原图素材：
  - **布局**：侧廊入口 → 西侧前厅 → 约 12 m 宽、纵深约 100 m 的中殿，两侧是带彩窗柱列的侧廊，中央有耳堂十字，尽头是窄圣坛；出口门位于圣坛尽头，玫瑰窗悬在门的上方。
  - **建筑与光**：中殿上方每隔 4 格（16 m）设置一组尖拱（两侧光束在拱顶相会，一侧青蓝一侧紫），拱下挂星辉灯；天花板是程序生成的深紫星空，地面是紫黑棋盘与星形马赛克，墙面有星纹、细柱与尖拱彩窗。
  - **玫瑰窗**：在圣坛尽头的墙上放置 5.4 m 的程序绘制玫瑰窗（Canvas 径向花瓣、同心环、中心八芒星与外围光点，Additive 混合），随时间缓慢自转。
  - **星辉水母**：呼应参考图中半透明发光的水生/灵体，在圣坛前悬浮巡游，带半透明躯体、鳍、触须与青色核心，缓慢摆头、浮沉并沿中殿来回飘动。
  - **装饰**：紫晶簇、长椅、烛台三种新道具模型；主题墙面/地面/天花板/彩窗全部由 `src/textures.js` 程序生成；`src/voxel3d.js` 新增 `LOOKS.cathedral` 与 `_addCathedralExtras()`。
  - **谜题**：星辉玫瑰窗采用 `simon`（四色灯序）机制，但作为新任务 `rosewindow` 注册，有独立名称、动作与终端文案（`TASK_INFO.rosewindow.puzzleCopy`）。
  - **Canvas 2D 后备**：主题贴图、道具像素图、怪物像素图与布局都可在 Canvas 后备运行；3D 尖拱/玫瑰窗/星点/星辉水母为 WebGL 专属装饰。

### 1.2 四个新主线层级（L15–L18）

| 显示层级 | 内部索引 | 名称 | 主题 key | 谜题（复用机制） | 新实体 |
| --- | --- | --- | --- | --- | --- |
| L14 | 15 | 紫晶圣堂 | `cathedral` | `rosewindow` / simon | 扫兴客 ×1、猫灵 Kitty ×1 |
| L15 | 16 | 藏骨堂 | `ossuary` | `bonelock` / keypad | 骨盗 ×2 |
| L16 | 17 | 永夜派对厅 | `partyhall` | `eternalcake` / sliding | 派对之主 ×1、小丑 ×1 |
| L17 | 18 | 凯蒂的玩具屋 | `toyroom` | `toypairs` / pairs | 猫灵 Kitty ×2 |
| L18 | 19 | 镜中马戏团 | `circus` | `mirrorframes` / frames | 小丑 ×2、扫兴客 ×1 |

- 每层都有独立主题贴图、WebGL 光照/雾、装饰道具与地图：
  - **藏骨堂**：仓库结构套骨色石墙 + 骨龛/颅骨纹样、骨堆/颅骨堆/烛台道具，暖色烛光。
  - **永夜派对厅**：新的 `partyhall` 布局（开阔大厅 + 等距立柱与少量小岛），午夜霓虹粉紫/蓝光；墙面地板复用 `fun` 贴图以保证与 L5 的“派对”血缘，但照明、布局与实体完全不同。
  - **凯蒂的玩具屋**：粉蓝波点墙、星星纹、粉蓝棋盘地、奶油色天花板，积木/气球/礼物道具。
  - **镜中马戏团**：红白条纹帆布墙、磨损木屑地与圆环纹、镜面墙块，镜架/马戏圆环/气球/爆米花车道具。
- 五层均采用 `shared/config.js` 中的新关卡定义（追加在红室之后，索引 15–19），并自动成为主线；主线从 13 章扩大到 **18 章**，总层级 20（含 L! 与 L0.1 红室）。HUD 显示 `/ 18`，预览页新增 L14–L18 标签，操作指南同步更新为“主线十八个层级”。
- 五章复用 5 种现有谜题机制，没有改写谜题算法；`TASK_INFO.puzzleCopy` 增加 `kicker/title/intro` 覆盖，`PuzzleUI.open` 优先使用任务自定义文案，因此终端面板仍是熟悉的操作，但主题与叙事是新的。
- 旧层也追加新实体：L1 骨盗、L3 猫灵、L4 小丑、L5 派对之主、L12 扫兴客；L7 Level ! 的 11 只尸潮名单保持不变。

### 1.3 五类视频实体

全部为本项目原创的程序化低模（WebGL）、像素图（Canvas）与合成音效，没有新增外部素材。

| 实体 | 定位 | 行为要点 |
| --- | --- | --- |
| **骨盗** `bone_thief` | 资源偷窃型猎人 | 近战命中后从背包偷走 1 瓶补给（杏仁水/电池/绷带/镇静剂/能量饮料中随机取有存货的一种），发 `steal` 事件与个人提示，然后以 5.5 m/s 逃跑 5.5 秒；没有可偷物也会溜走。 |
| **派对之主** `party_host` | 群体增益型重装猎人 | 14 m 内的派对客获得 2.4 秒 `hostBuff`，追击速度 ×1.28、巡逻速度 ×1.20；自身追击 3.55 m/s、伤害 38。 |
| **扫兴客** `killjoy` | 反光/理智压制型 | 9.5 m 内且有视线时，熄灭玩家手电（不消耗电量，离开范围后按 `wantFlash` 自动恢复）并每秒扣 2.4 理智；手电被吹灭会提示一次（6 秒节流）。 |
| **猫灵 Kitty** `kitty` | 凝视机制型 | 仅当没有存活玩家“看着”它（18 m 视线锥，手电开启时放宽到 20 m 且锥角更大）时才移动；被看着就模式变为 `frozen` 并停住；未被看时以 5.25 m/s 追最近玩家并扑击。 |
| **小丑** `jester` | 闪现追击型 | 追击中当 `blinkCd` 归零且与目标距离 >4.2 m 时，传送到目标周围 2–4 格（8–16 m）、无视线且不贴近其他玩家的随机地面格，发出 `blink` 事件与笑声；冷却 4.8–7.2 秒。 |

- 五个新类型已接入：`MONSTER_PROFILES`、`_createMonster` 字段、地图生成列表 `mapgen.monsterTypes`、死亡原因文案、`MONSTER_INFO` 图鉴、`entityCue` 专属音效、WebGL 模型与动画（Kitty 有独立 `family: 'kitty'` 动画）、Canvas 像素图、KillCam 别名（分别复用最接近的现有击杀演出：scratcher/partygoer/faceling/watcher/partygoer，音效仍按新类型播放）。
- 追加到旧层的实体让老关卡也有新压力：L1 骨盗、L3 Kitty、L4 小丑、L5 派对之主、L12 扫兴客。

### 1.4 怪物压迫感与趣味性

1. **群体警觉**：普通猎人首次进入 `chase` 时，调用 `_alertPack()`，14 m 内其他可结伴的猎人（排除 smiler、faceling、kitty、skinstealer、watcher 与 runChaser）被设为目标并只获得最多 2.4 秒的追击/循声窗口；不会永久全知。
2. **追猎加速（第二阵风）**：基础 `chaseSpeed >= 4` 的普通猎人在持续追击中，每隔 7.5–10.7 秒获得 1 秒加速，速度最高到 `PLAYER.SPRINT_SPEED + 0.45 = 6.25 m/s`，略快于玩家 5.8 m/s 冲刺；Level ! 的 `runChaser`/尸潮不受此逻辑影响，仍保持原有“整段 8.6 m/s 锁定、约 6 m 尾随”的设计。
3. **追猎声音节奏**：追击中、与目标距离 0.5–16 m 时，每 3.4–6.2 秒发出一次 `roar` 距离音（客户端按距离衰减）；首次被追时播放新增的低频 `chaseSting()`。
4. **追猎反馈**：`game.huntLevel`/`huntCount` 进入 HUD；被追时显示顶部“被追猎 · N 个实体正在靠近”警示条与暗红脉动边框；WebGL 环境光强度随追击降低并轻微闪烁、雾密度随追击收紧；观察者/死亡状态不显示这些警示。
5. **机制趣味**：骨盗偷补给、Kitty 凝视、小丑闪现、扫兴客熄灯、派对之主增益，分别提供了“保护背包”“保持注视”“转身警惕”“光源管理”“优先处理主人”等不同的应对方式。

### 1.5 Level ! 追猎图不再转向

- 根因：`src/voxel3d.js` 的 `_syncMonsters` 每帧用 `Math.atan2(game.view.x - x, game.view.z - z)` 设置 `hordeGroup.rotation.y`，让整张尸潮图像公告板一样始终面向相机；玩家转身或转头时，图会跟着旋转。
- 修复：追猎图朝向锁定为 `game.map.escapeSpawn.yaw`（Level ! 的直廊沿 +X，`escapeSpawn.yaw = π/2`），与相机方向无关；只有位置、垂直轻微起伏和 `rotation.z` 侧倾动画。玩家回头时看到正面向自己追来的图，不再出现“纸板转向”。
- 回归：`scripts/e2e-v121.mjs` 在 Level ! 中把 `local.yaw` 增加 π（`view.yaw` 由 1.5708 变为 4.7124），断言 `hordeGroup.rotation.y` 仍为 1.5708；截图 `docs/screenshots/73-levelbang-horde-v121.png`。

### 1.6 房主观战修复

- 根因：客户端 `handleSelfDeath()` 仅根据本地 `game.team`（20 Hz 快照带来的队伍列表）计算是否有存活队友。在换层、重连或死亡事件与下一帧快照之间，房主的名单可能是空的/过期的，于是 `screen='dead'` 或停在死亡页，看起来像“房主没有观战视角”。服务端本身并没有把人按房主/客人区别对待。
- 修复：
  - 服务端 `_killPlayer()` 在 `death` 事件中加入权威字段 `othersAlive`（是否还有其他存活玩家）；`resumeIntoRoom()` 补发的、`resumed: true` 的死亡事件也带同一字段。
  - 客户端 `handleSelfDeath(event)` 优先信任 `event.othersAlive`，仅在事件没有该字段时才回退到本地队伍计数。
  - `aliveTeammates()` 在 HUD 名单为空时回退到 `game.remoteMeshes` 中 `target.alive` 的远端玩家（带 id/名字/颜色），使观战目标能在死亡事件后的下一帧就位。
  - `scripts/e2e-multiplayer.mjs` 新增回归：在房主被杀的整个窗口内，以 5 ms 间隔持续清空 `game.team` 模拟过期名单，仍断言房主进入 `screen='playing'`、`spectateId` 指向客人、`game.spectateTarget` 存在、`#spectator-bar` 可见且没有 dead overlay。
- 结果：房主与客人走完全相同的观战路径；只要还有存活队友，房主一定进入第三人称观战；最后一个存活者仍进入死亡/失败流程。

### 1.7 版本、界面与兼容性

- `package.json` / `package-lock.json` 升到 `1.21.0`；档案卡 `PROTOTYPE v1.21.0`；操作指南更新主线 18 层、五类新实体描述与 5 个新章节；README / DEPLOY_PUBLIC 增加 v1.21.0 记录。
- 新增 `#hunt-banner` / `#hunt-layer`、`.hunt-banner` / `.hunt-layer` 样式与 `is-hunted` body 类；`#app` 无新增必需节点。
- 新关卡索引追加在 15–19，原有 L0–L13、L!（7）、L0.1（14）索引不变；旧存档可继续读取，L13 通关后现在会进入新的 L14–L18。存档快照将新怪物的 `flee/hostBuff/blinkCd/growlCd/surge/surgeCd` 等普通字段原样保存。
- 谜题算法未改；`PuzzleUI` 仅增加任务级文案覆盖。`KILL_CAM_TYPES` 未新增类型，通过 `TYPE_ALIASES` 映射到现有演出。

## 2. 验证

### 2.1 单元 / 协议测试

`node --test tests/*.test.js`：**71 / 71 通过**（`docs/verification/unit-v1.21.0.log`）。相比 v1.20 的 64 项，新增 7 项：

1. `v1.21 the five new chapters use the new themes and spawn their video-roster entities`：五个新章主题/索引/新实体数量，圣堂布局（前厅、中殿、侧廊、耳堂、圣坛出口位置），大厅开放式地面比例。
2. `v1.21 Kitty freezes while watched and advances when the player looks away`。
3. `v1.21 Bone Thief steals one supply and flees; Killjoy douses the torch`。
4. `v1.21 Party Host buffs nearby Partygoers and hunters alert their pack`。
5. `v1.21 a hunter that keeps a chase gets a short surge instead of being outrun forever`。
6. `v1.21 the death event tells a dead host whether a living teammate remains`。
7. `v1.21 the five re-skinned chapter consoles keep the old puzzle mechanics but get their own copy`。

此外更新了 3 个与层级总数/最终章绑定的旧断言（`LEVELS.length` 20、`MAIN_LEVELS.length` 18、最终主线章改为 `MAIN_LEVEL_INDICES.at(-1)`），没有删除既有测试语义。

### 2.2 浏览器 E2E：`scripts/e2e-v121.mjs`（新增）

使用真实 WebGL（headless SwiftShader）与 1440×900 浏览器，最终构建通过，`E2E_V121_OK`（`docs/verification/e2e-v121-v1.21.0.log`）：

- Level !：`hordeGroup.rotation.y = 1.5707963267948966` 在相机偏航从 `1.5708` 转到 `4.7124` 后保持不变；尸潮标记数 10。
- 紫晶圣堂：`theme='cathedral'`、`mapSize=39`、出口在 `(19, 34)`，`cathedralFx` 中 `rose/stars/jelly` 全部存在；WebGL 模型列表含 `killjoy`、`kitty`；任务 `rosewindow` → 谜题 `simon`。
- 藏骨堂：`ossuary`，模型含 `bone_thief`；任务 `bonelock` → `keypad`。
- 永夜派对厅：`partyhall`，模型含 `party_host`、`jester`；任务 `eternalcake` → `sliding`。
- 凯蒂的玩具屋：`toyroom`，模型含 `kitty`；任务 `toypairs` → `pairs`。
- 镜中马戏团：`circus`，模型含 `jester`、`killjoy`；任务 `mirrorframes` → `frames`。
- Canvas：`?renderer=canvas` 下圣堂层可正常构建并进入（`renderer='canvas'`、`theme='cathedral'`）。
- 全程无 `pageerror`/console error。
- 截图：`docs/screenshots/72-cathedral-nave-v121.png`（圣坛与玫瑰窗/星辉水母）、`73-levelbang-horde-v121.png`、`74-bone-thief-v121.png`、`75-party-host-v121.png`、`76-jester-v121.png`、`77-kitty-v121.png`、`78-killjoy-v121.png`、`79-cathedral-canvas-v121.png`。

### 2.3 最终构建的其他回归

- `e2e-multiplayer.mjs`：通过（`docs/verification/e2e-multiplayer-v1.21.0.log`，`E2E_MULTIPLAYER_OK`）。包含新增的“房主队伍名单被持续清空时仍进入观战”回归；房主阵亡→客人观战→跨层复活等原流程也通过。
- `e2e-save.mjs`：通过（`docs/verification/e2e-save-v1.21.0.log`，`E2E_SAVE_OK`）。联机自动存档、服务器重启后按 playerKey 恢复、存档管理弹窗、两页自动重连、房主转移、删除挂起存档、单人存档恢复在新增内容后仍正常。
- `e2e-single.mjs`：通过（`docs/verification/e2e-single-v1.21.0.log`，`E2E_SINGLE_OK`）。单人完整走完 **18 个主线章节**（含新 L14–L18 的 5 个谜题）后进入胜利界面，随后从胜利页再来一局并验证失败流程。

### 2.4 验证范围说明

- 按控制机器负载的原则，本轮**没有重跑 v1.18 的整套历史 E2E（WebGL、离线单文件、guest-entry、lowspec、escape、v118、Canvas 实体、touch、public-url 等）**，也没有重跑 FPS/Canvas 降速性能基准。重点跑的是与本次改动直接相关的 v121、multiplayer、save、single 与 71 项单测。
- 未进行真人长时间平衡性试玩。群体警觉、二次冲刺、Kitty 凝视、扫兴客熄灯等参数是按设计与单元测试验证的；实际手感可能还需要根据你的体验微调。
- 新实体的 KillCam 使用最接近的现有击杀演出别名；没有为 5 个新实体分别绘制 5 张全新 KillCam。
- 未实测 18 章完整流程的通关时长与帧率；`e2e-single` 使用开发者跳层/保护玩家来验证流程与谜题，不等于正常难度下的真实通关时间。

## 3. 构建与部署

- `npm run build` 成功（`docs/verification/build-v1.21.0.log`）：
  - `dist/index.html` **1,185,196 B**（build-single 记 1157.4 kB）；
  - `play.html` / `后室回声_双击即玩.html` **11,882,227 B**（11603.7 kB），内嵌 Level ! 曲目；
  - JS 主包 1,045.15 kB（gzip 302.21 kB），CSS 90.20 kB；Level ! MP3 仍为 8,022,779 B 独立懒加载；
  - `dist` 包含 `PROTOTYPE<br />v1.21.0`、`紫晶圣堂`、`hunt-layer`、`saves-btn`、`reconnect-overlay`。
- 上线：
  - 先完成最终构建，确认线上 `/api/health` 为 `{"ok":true,"name":"backrooms-echo","rooms":3,"players":0,"uptimeSeconds":7780}`（`players:0`，没有在线玩家；`rooms:3` 是之前从磁盘加载的挂起存档）。
  - 停止旧监听进程 pid **12732**（`node.exe server/index.js`，v1.20.0），`scripts/ensure-game-server.ps1` 启动新进程 pid **18816**。
  - 重启后 `/api/health`：`{"ok":true,"name":"backrooms-echo","rooms":10,"players":0,"uptimeSeconds":13}`；`saves/` 有 **10** 个存档文件被加载。重启时确认 `players:0`；重启前后没有删除任何存档。
  - 公网 `GET https://desktop-78mme3q.tail8be3c9.ts.net/`：HTTP 200，Content-Length **1,185,196**，包含 `PROTOTYPE<br />v1.21.0`、`紫晶圣堂`、`hunt-layer`、`saves-btn`、`reconnect-overlay`；公网 `/api/health` 返回同一 v1.21 服务。详见 `docs/verification/public-page-v1.21.0.log`。
- 旧 v1.20 服务端在最终构建后到重启前曾短暂提供 v1.21 客户端静态文件与旧服务端逻辑不一致；此窗口内 `/api/health` 的 `players` 为 0，没有活跃对局，现服务端已切换到 v1.21。

## 4. 使用方式与已知边界

- **如何进入新内容**：正常主线在 L13 白夜医院之后继续进入 L14 紫晶圣堂 → L15 藏骨堂 → L16 永夜派对厅 → L17 凯蒂的玩具屋 → L18 镜中马戏团 → 通关。开发者模式/预览页新增 L14–L18 标签，可以直接进入查看；旧的 L! 与 L0.1 红室仍通过开发者模式或踩空/特殊规则进入。
- **新章谜题**：复用 simon/keypad/sliding/pairs/frames 的规则与操作，只更换任务名、终端标题与说明文案；不是 5 个全新的谜题算法。若要新算法，需要另开一轮实现。
- **新实体战斗**：与旧实体一样，玩家不能主动击杀它们；区别体现在移动/偷窃/熄灯/闪现/凝视等行为。KillCam 复用最接近的既有演出。
- **画面风格**：新章是方块低模/程序像素风格对参考图的转译；尖拱、玫瑰窗与星辉水母是 WebGL 专属装饰，Canvas 后备只有主题贴图/道具/布局。永夜派对厅复用了 `fun` 的墙面/地板贴图，仅换用新照明和布局。
- **平衡性**：二次冲刺让直线逃跑不再绝对安全，但玩家仍可用转角、门、柱子、背包补给和队伍协作应对；如果实际体验过难或过易，可以根据反馈调整 `surge` 的持续/冷却/速度与 `_alertPack` 的半径/窗口。
- **存档**：格式不变；新关卡与旧关卡共用同一份房间保存。旧版本客户端/服务端不认识新层级与实体，不能回滚到旧版本后再打开新关卡的存档继续玩；请保持新版。
- **身份/联机**：v1.20 的浏览器本地身份、存档上限 200、明文存档、自动重连范围、主机迁移等限制继续适用，本次未改变。
- **未验证**：完整历史 E2E 套件、性能/FPS 基准、真人平衡试玩、新实体专属 KillCam、新章在极弱手机上的触屏体验。

## 5. 主要改动文件

- `shared/config.js`：5 个新关卡（索引 15–19）、旧层新增实体、5 个新任务与 `puzzleCopy`、5 个新 `MONSTER_INFO`、`EXIT_KINDS`、新实体计数字段。
- `shared/mapgen.js`：`carveCathedral()`、`carvePartyHall()`、新布局分支、新主题容器样式、新实体生成列表。
- `shared/room.js`：5 个 `MONSTER_PROFILES`、`_createMonster` 新字段、`_updateKitty`、`_updatePartyHost`、`_updateKilljoy`、群体警觉、二次冲刺、追击 roar、骨盗偷窃/逃跑、小丑闪现、`othersAlive` 死亡事件、新死亡原因文案。
- `server/app.js`：`resumeIntoRoom` 的死亡事件补 `othersAlive`（其余自动存档/重连/存档管理未改）。
- `src/main.js`：`hunt-banner`/`hunt-layer` 驱动、`chaseSting`、`handleSelfDeath(event)`、`aliveTeammates` 远端回退、新实体图鉴计数、新层级标签/帮助更新。
- `src/game.js`：`huntLevel`/`huntCount` 与 HUD 字段、装饰数量表。
- `src/voxel3d.js`：Level ! 追猎图锁定撤离方向、5 套新 `LOOKS`、8 种新道具模型、`_addCathedralExtras`/`_animateCathedral`/`getRoseWindowTexture`、5 个新实体模型与 Kitty 动画、追击时灯光/雾动态。
- `src/textures.js`：5 套新 `THEME_LOOKS`/`surfaceBuilders`/`THEME_PROPS`、新建筑/地面/天花板/彩窗图案、5 个新实体像素图、8 个新道具像素图、`getSpriteTexture` 映射。
- `src/audio.js`：5 个新实体专属 `entityCue`、`chaseSting()`。
- `src/puzzle-ui.js`：`TASK_INFO[task.type].puzzleCopy` 覆盖。
- `src/kill-cam.js`：5 个新实体到现有击杀演出的别名.
- `index.html` / `src/styles.css`：新层级标签、被追猎警示/暗红层、帮助文案更新、版本 1.21.0。
- `scripts/e2e-v121.mjs`（新）、`scripts/e2e-single.mjs`（18 章）、`scripts/e2e-multiplayer.mjs`（队伍名单过期观战回归）。
- `tests/room.test.js`、`tests/puzzles.test.js`：7 项新增测试与 3 处旧断言更新。
- 文档与截图：`README.md`、`docs/DEPLOY_PUBLIC.md`、本报告、`docs/verification/*-v1.21.0.log`、`docs/screenshots/72…79-v121.png`。
