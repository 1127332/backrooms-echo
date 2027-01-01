# v1.17.0 验证报告：大地图、观战修复、Level ! 桌面音乐与家具内搜刮

日期：2027-01-01  
版本：`1.17.0`  
响应需求：地图做大；第三人称观战相机不要出地图；观战不再出现理智幻觉；Level ! 使用桌面上的 `Level!音乐.mp3` 并按曲目长度调整层级；物资不要浮在地上，改为放在抽屉/柜子里。

## 1. 结果摘要

- **地图**：常规关卡边长 +8–10 格（面积约 1.8–2.1 倍）；四套固定布局按新尺寸重排。Level ! 单独扩成 **300 格、约 1.16 公里**的直廊。
- **观战**：相机先检查通道净宽与到目标的全段视线，墙后/地图外的机位会被拉近；全部被挡时回退到队友自身位置。观战玩家不再收到低理智音频脉冲，幻觉叠层与冻结的理智面板隐藏。
- **音乐**：用户提供的 `Level!音乐.mp3` 字节一致收入项目（SHA-256 校验一致），200.517 秒、320 kbps、立体声。网页版按需加载独立缓存 MP3（不进首屏 HTML）；离线单文件继续内嵌。旧合成警报只在 `<audio>` 加载/播放失败时兜底。
- **物品**：所有补给放入 5 种墙边家具容器；按 E 先开门/抽屉/掀盖，自动拾取前有开合动画；服务器强制“先打开再拾取”并同步联机状态。
- **额外性能修复**：线上外壳回到约 1.15 MB（Level ! 曲目按需加载）；Canvas 2D 后备的内部像素预算下调以保持低配帧率，WebGL 画质档不变。

## 2. 地图扩容

| 层级 | v1.16 单元格 | v1.17 单元格 | 约合边长 | 说明 |
| --- | ---: | ---: | ---: | --- |
| L0 大厅 | 25 | **35** | 140 m | 迷宫随尺寸扩大 |
| L1 仓库 | 27 | **37** | 148 m | 迷宫随尺寸扩大 |
| L2 泳池 | 29 | **39** | 156 m | 迷宫随尺寸扩大 |
| L3 方庭 | 23 | **33** | 132 m | 开放方庭，建筑随角落移动 |
| L4 乐园 | 25 | **35** | 140 m | 开放方庭 |
| L5 享乐层 | 25 | **35** | 140 m | 迷宫 |
| L6 办公层 | 27 | **37** | 148 m | 迷宫 |
| L7 Level ! | 37 | **300** | 约 1.2 km | 单格宽直廊，实际起跑点到电梯 1,164 m |
| L8 商厦 | 29 | **39** | 156 m | 迷宫 |
| L9 停车场 | 29 | **39** | 156 m | 停车场柱岛与车位随尺寸重复 |
| L10 温室 | 25 | **35** | 140 m | 花圃行/列由尺寸推导，填满大厅 |
| L11 候机厅 | 29 | **39** | 156 m | 登机口数量增加并相对尺寸分布 |
| L12 影院 | 27 | **37** | 148 m | 四角放映厅由 6×6 扩为 7×7，走廊延长 |
| L13 医院 | 29 | **39** | 156 m | 三条长病房 + 按尺寸重复的 4×6 病房/治疗室 |
| L0.1 红室 | 27 | **37** | 148 m | 特殊层同样扩大 |

- 地图生成仍是确定性：同一 base seed 与层号生成相同的网格、物品容器与怪物出生。
- 单元测试 `every level has a sealed border and reachable point of interest` 对每层 24 个种子验证边框封闭、可达；`the five late-wing levels use genuinely different floor-plan families` 验证五套后期楼板仍不同且占地比例合理（L11 0.323、L12 0.321、L13 0.389）。

## 3. 观战修复

### 3.1 第三人称相机不出地图

旧逻辑先以 2.9 m 初始化目标点，只用 `isWalkableWorld` 验证落点，再循环 2.9/2.3/1.7/1.1 m；若所有候选都被挡，函数直接 `break` 后留下的仍是 2.9 m 的墙外/墙内坐标。另外只验证落点不能保证队友与镜头之间没有隔墙。

修复（`shared/spectator.js` 的 `resolveSpectatorCamera`）：

- 从 2.9 m 逐级缩到 0.55 m；
- 每个候选点必须同时满足 `isWalkableWorld(..., PLAYER.RADIUS * 0.75)` 和 `hasLineOfSight(目标, 候选点)`；
- 全部失败时直接把镜头放回队友位置（`distance = 0`），因此结果永远是地图内的可走点；
- WebGL 与 Canvas 两条渲染路径共用 `game.view`，修复同时覆盖两者。

验证：

- `spectator camera never leaves walkable space, including next to outer walls`：队友贴西墙、面朝东时，旧逻辑会落到墙外；现在回退到队友自身且视线/可走性通过。
- `spectator camera keeps a real third-person offset when the corridor behind is clear`：空旷直廊仍保持 2.9 m 正常第三人称，不是一刀切地去掉观战。
- `every explored map/yaw/target combination resolves to a wall-safe camera point`：在 L0/L1/L2/L3/L6/L9/L10/L11/L12/L13 的 36 个分散目标 × 5 个方向（含斜角）上，结果均在边界内、可走且无墙遮挡。
- `e2e-multiplayer` 额外构造“房主阵亡后，把观战目标放在 L1 西侧地图边界第 (1,1) 格并朝东”的浏览器场景：最终 `view = target`，`cameraCell=0`、`blockedSamples=0`、`inside=true`，且 `getHudState().spectating=true`。

### 3.2 观战视角不再有理智幻觉

根因有两条：

1. **音频层把死者当成“0 理智的活人”**。服务端本来就不会给死人派发 `hallucination` 事件，但 `Game._updateThreat` 每帧向 `AudioEngine.update` 传 `sanity: this.self.alive ? this.self.sanity : 0`。`update()` 的 `fear = clamp((45 - sanity)/45)` 在 sanity 为 0 时等于 1，于是观战时会持续播放低理智的玻璃脉冲、双音和耳语噪声。这解释了“死后的观战为什么还有幻觉”。
2. 客户端 `triggerHallucination` 与事件处理只检查 `playerId === selfId`，没有检查自己是否还活着；死亡前已排队的 1.4 s 叠层/计时器可能延续到观战第一帧。

修复：

- `_updateThreat` 对“已死 / 正在观战”的观察者传入 `sanity: 100`、`threat: 0`；低理智音效计数不再增长。
- `handleEvent('hallucination')` 增加 `game.self.alive && !game.dead && screen === 'playing'` 门槛；`triggerHallucination` 再做一次防御性检查。
- `handleSelfDeath`、`enterPlaying`、`resetFx` 和每帧 `updateSpectatorState` 在观战时清理 `.is-hallucinating` 与计时器。
- `body.is-spectating` 时隐藏 `.vitals`（死者的 0 血/低理智面板不再显示为“崩溃”状态）；观战条与队伍存活状态仍保留。

验证：`e2e-multiplayer` 中房主阵亡后，在观战状态强制保留 `self.sanity=0` 并把低理智计数器清零，等待 6.8 秒：

- `audio.ctx.state = running`（确保音效引擎确实在运行）；
- `lowSanityPulses` 前后都为 0（旧逻辑会持续增加）；
- `is-hallucinating = false`；
- `.vitals` 计算样式 `visibility = hidden`；
- 同一次运行中相机/观战断言全部通过，随后客人完成 L1 谜题并把房主复活，说明观战流程没有被破坏。

## 4. Level ! 音乐与长度

### 4.1 曲目

- 来源：`C:\Users\ZhuanZ1\Desktop\Level!音乐.mp3`（用户提供）。
- 项目副本：`assets/level-bang.mp3`，**8,022,779 字节**，与桌面原文件 SHA-256 完全一致：
  `e2b0acd3ed85f60f2eee7ed1475b4398bb718524cf97dd94935eec9d11ebc541`。
- ffprobe：MP3，立体声，44.1 kHz，320 kbps，时长 **200.516984 秒**（3 分 20.5 秒）。
- 构建：Vite 以 `?url` 输出带内容哈希的独立资源（`assets/level-bang-DLwsuGgZ.mp3`）；线上 `dist/index.html` 约 1.15 MB（1,153,716 字节），进入 Level ! 后才加载它。`scripts/build-single.mjs` 为离线 `play.html` / `后室回声_双击即玩.html` 把同一文件替换成 `data:audio/mpeg;base64,...`，自包含文件 11,850,747 字节（约 11.9 MB）。
- 播放：`AudioEngine.enterLevelMusic(true)` 在 Level ! 载入时重置到 0 秒；`setLevelMusicActive` 随主循环播放/暂停；`loop=true`、`preload=auto`；通过 `MediaElementSource → 0.625 增益 → master` 路由，静音按钮作用于它。离开 Level ! 或退回主菜单时暂停/归零。
- 旧 `setAlarm` 合成警报仍然保留为回退：只有在真实 MP3 不存在/加载失败/播放被拒绝时才启用；实测进入 Level ! 后 `_alarmActive=false`、`levelMusic.source` 存在、`levelMusic.paused=false`。

### 4.2 层级长度

- L7 直廊：300 个单元格，`escapeSpawn` 在第 7 格（x = -570 m），电梯出口在 x = 594 m，水平距离 **1,164 m**。
- 以 `PLAYER.SPRINT_SPEED = 5.8 m/s` 直线理论用时 **200.69 秒**，与 200.52 秒曲目相差 0.17 秒。
- 直廊内容：**8 扇侧门**（4 对南北侧小房间，仍只有 1 扇随机标红叉，开门出 6 只笑魇）、**54 个**推床/平车/药车半幅碰撞障碍、**36 块**吊顶 EXIT 灯牌（每 8 格 / 32 m 一块）。障碍在门附近自动留空，避免堵门。
- 全程肾上腺素：v1.17 的 `_isBeingChased()` 在 `escapeRun` 中只要仍有 chase 实体就返回 true，避免跑得太快、追兵落后超过 28 m 时突然失去“被追”判定而耗尽体力。这样不会出现“甩开追兵反而掉速”的橡皮筋节奏，也让时长更接近曲目。
- 完整验证：
  - 单元模拟：不渲染，按真实服务器规则以 5.8 m/s + 绕障路点推进，**206 秒、100 HP、10 个追击者全程在追**，到电梯后进入随机主层（开发直开 L7）。
  - 真实浏览器按键：Shift+W + 鼠标方向沿 163 个路点冲刺，**单独运行 204.8 秒 / 100 HP**（后台有其他重负载时一次 211.2 秒，仍 100 HP、全程 `chased=true`、体力 100），到达电梯后音乐停止。测试固定断言 `chased` 之后不计入“失去肾上腺素”的帧为 0。
  - 站桩测试仍在 20 秒模拟内被追上，保持不变。

## 5. 物品容器

### 5.1 生成与主题

`shared/mapgen.js` 的 `addItem` 现在：

- 只选“至少贴一面墙”的可达单元格（`pickCell(..., requireWall=true)`）；
- 依主题选择家具：`lobby / office / mall → drawer`，`warehouse / pool / parking / airport → locker`，`fun / cinema → cabinet`，`run / ward → medcabinet`，`courtyard / carnival / greenhouse / redroom → crate`；
- 家具中心贴墙内侧：`CELL/2 - 0.25 - depth/2`，沿墙有小幅随机偏移；物品坐标与家具内腔一致，物品不再出现在房间中央地面；
- 原有物品类型和每层数量不变；容器占据的单元格同时从随机装饰中排除。

单元测试 `every pickup is stored in a wall-backed furniture container, never floating` 对全部 15 个层入口（含 Level ! 与红室）断言：每个 item 有已知家具 style、家具有背面墙格、物品在家具位置、距格心 1 m 以上且仍在同一可走格内。

### 5.2 交互与同步

- 新消息 `openContainer { itemId }`：服务端 `_openContainer` 校验存活、未拿取、未打开、距离 ≤ `PLAYER.INTERACT_RANGE`（2.6 m）；成功后把 `item.container.opened=true`，广播 `containerOpen` 事件并发送快照。
- `pickup` 在容器尚未打开时被拒绝并提示“先拉开抽屉 / 打开储物柜……”；即使客户端绕过第一步，服务器仍然拒绝。
- 客户端 `tryInteract` 在容器关闭时发送 `openContainer`，收到自己打开的 `containerOpen` 事件后等待 0.36 s 的开合动画，再在仍位于 2.6 m 内且存活时自动发送 `pickup`；中途离开则家具保持打开，回来可直接拿取。
- `_publicItem` 快照带 `container:{style,x,z,wallX,wallZ,opened}`；客户端 `applySnapshot`/`openContainer`/`hideItem` 同步已开柜、已拿取的家具；**拿走物品后 mesh 不删除**，留下打开的空抽屉/空柜（新进房间的玩家也会看到）。
- 新增合成家具音效 `containerOpen(style)`：抽屉木轮/金属锁扣/木箱盖/柜门分别有不同的噪声与音高组合。

### 5.3 渲染

- WebGL：`buildContainerModel(style)` 画出五类带内部空间的家具（不是贴片）：抽屉滑轨、铰链柜门、双开木柜、翻盖补给箱、壁挂药柜。打开时对应抽屉/门/盖按 0.22 的每帧插值旋转或滑出；`game.itemMeshes` 只在 `container.opened && !taken` 时显示放入家具内部的物品模型（带轻微内光），物品不再独立悬浮或自转。取走后保留打开的空容器。
- Canvas 2D 后备：`textures.js` 的 `buildContainerSprite(style, open)` 提供关闭/打开两套像素图；`game.js` 在容器关闭时只画家具，打开时才在容器内腔位置叠加物品像素图。`CONTAINER_VIEW` 按像素图留白校正了世界高度与宽度，避免“柜子变小、物品浮在家具上”的错位。
- 视觉证据：`docs/screenshots/65-container-search-v117.png`（关闭/打开对照）、`docs/screenshots/66-levelbang-start-v117.png`（Level ! 起点实机）；`scripts/capture-v117.mjs` 为可复现的截图脚本（真实构建、真实 WebGL，另有 Canvas 后备截图输出到 `artifacts/`）。

## 6. 性能与体积

| 项目 | v1.16 基线 | v1.17 实测 |
| --- | --- | --- |
| WebGL 均衡 L0（1440×900） | 41 fps / 138 calls / 167,990 tris | **45.9 fps / 215 calls / 325,484 tris**（最终日志值；受共享测试机负载有 ±几帧波动） |
| WebGL L9–L13 中位 | — | **45.9 / 43.3 / 39.5 / 43.1 / 41.5 fps** |
| 服务器首页 HTML | ~1.1 MB | **1,153,716 B（约 1.15 MB）**，MP3 为独立资源，进入 Level ! 才请求 |
| 离线单文件 HTML | ~1.1 MB | **11,850,747 B（约 11.9 MB）**，内嵌完整 8 MB 曲目 |
| 公网 Funnel 首页 HTML | ~1.1 MB | **1,153,716 B，约 2.3–2.8 s 下载**（拆分前约 11.85 MB / 26.71 s） |
| Canvas 内部像素预算 | 低 42k / 均衡 64k / 清晰 108k | **低 28k / 均衡 42k / 清晰 76k**（仅软件后备；WebGL 不受影响） |

- WebGL 最终全套日志（`docs/verification/e2e-v1.17.0.log` 中 `e2e-webgl`）实测 45.9 fps / L0 215 draw calls / 325,484 triangles；L9 45.9、L10 43.3、L11 39.5、L12 43.1、L13 41.5 fps。
- 面积扩大使 WebGL 场景内容量约为原来的 2 倍，但实测帧率仍高于 30 fps 的可玩线；低配用户可按 V 切到低配。地图尺寸与几何预算是本轮“做大”的代价，不再用旧 25×25 的标准衡量。
- Canvas 2D 后备为了抵消地图增大后的软件光栅开销，下调了内部像素预算；这不会改变 WebGL 的画质档。

## 7. 验证记录

### 7.1 单元测试

- **`npm test`：52 / 52 通过**，日志 `docs/verification/unit-v1.17.0.log`。
- 新增/更新的关键用例：
  - 全 15 层物品容器都靠墙、覆盖所有 style；
  - Level ! 走廊长度与 200.517 s 曲目相差 <1.5 s；
  - Level ! 200 秒量级的完整服务器冲刺模拟（206.0 s、100 HP、到电梯）；
  - 3 组观战相机安全测试（外边界回退、正常第三人称距离、多地图多角度视线）；
  - 物品“先开柜再拿取”、未开柜拒绝拾取、过远不能开柜、快照同步容器开启与取走状态；
  - 原有 13 层谜题/联机/低理智/实体/滑梯测试全部保留。
  - 静态服务器 MP3 `audio/mpeg` 与单字节 Range / 开放范围 / 后缀范围 / 416 / HEAD 测试。

### 7.2 浏览器端 E2E

最终构建下逐项运行结果（2027-01-01）：

| 测试 | 最终构建结果 | 备注 |
| --- | --- | --- |
| `e2e-webgl` | ✅ 通过 | WebGL L0 45.9 fps；低配档切换、晚五层中位 39.5–45.9 fps；Canvas 强制回退正常 |
| `e2e-standalone` | ✅ 通过 | 离线 `后室回声_双击即玩.html` 无外链；web build 1,153,716 B + lazy hashed MP3 8,022,779 B；离线 HTML 11,850,747 B 内含 data URL MP3；离线移动/手电正常 |
| `e2e-single` | ✅ 通过 | 13 个主线层的真实解谜与通关流程、失败/重试/暂停/返回大厅 |
| `e2e-multiplayer` | ✅ 通过 | 双人建房/加入、运动/跳跃/谜题同步、**抽屉打开/自动拾取/空柜保留同步到客人**、房主阵亡观战相机边界回退、6.8 s 低理智脉冲计数为 0、隐藏理智面板、复活 |
| `e2e-guest-entry` | ✅ 通过 | 客人直接进入登录态/联机入口 |
| `e2e-killcams` | ✅ 通过 | 11 类 KillCam 预览 + 真实致命事件触发 |
| `e2e-entities-canvas` | ✅ 通过 | 无 WebGL 时 Canvas Level ! 11 只实体同步 |
| `e2e-touch` | ✅ 通过 | 手机触屏移动/视角/跳跃/手电/抽屉拾取/暂停 |
| `e2e-escape-run` | ✅ 通过 | 见 7.3；真实 Shift+W 204.8–211.2 s、100 HP、音乐完整加载/路由/退出即停 |
| `e2e-public-url` | ✅ 通过 | 离线单文件配合自定义服务器 URL 的房间创建/加入 |
| `e2e-lowspec` | ⚠️ 性能断言环境抖动 | 功能项（移动/手电/拾取/质量切换/无 WebGL 起来）通过；**性能下限**在机器后台同时运行其他重负载程序时见下表 |

说明：音频拆分之后在最终构建上重新运行了 `e2e-standalone`、`capture-v117`、`e2e-escape-run`、`e2e-public-live` 与公网页/音频资源校验；其余条目在拆分前同一功能构建（已包含最终地图、物品容器、观战与无限肾上腺素逻辑）上通过。拆分只改变 Level ! MP3 的输送方式（服务器按需哈希资源、离线单文件内嵌），并已对这两条路径分别验证；Canvas 像素预算调整只影响软件后备。

低配 Canvas 基准（无 WebGL，`Emulation.setCPUThrottlingRate=4`）的多次观测：

| 时间/环境 | default 质量 | low 质量 | 晚层 fps |
| --- | --- | --- | --- |
| 09:34 较早同一轮（后台较轻） | 19.2 fps，19.47 ms/帧 | 25.8 fps，13.52 ms/帧（旧预算） | L9 19.4 / L10 26.6 / L11 22.4 / L12 23.4 / L13 21.7 ✅ |
| 10:02 全量连跑（BlueArchive、B 站、DeepSeek 同时运行，CPU Load 37%） | 17.5 fps，23.49 ms/帧（旧预算） | 13.4 fps，18.07 ms/帧 | L9 15.8 / **L10 11.0** ❌（低于 15 门槛） |
| 10:06 单独复测（旧预算，负载仍高） | 19.1 fps | 18.4 fps | **L9 13.7** ❌ |
| 10:09 下调 Canvas 预算后单独复测（负载仍高） | 16.7 fps，17.42 ms/帧 | 18.6 fps，11.54 ms/帧 | **L9 13.7** ❌（L10 未执行） |

结论：最终构建的低配 Canvas 测试中存在**功能全过但绝对性能门槛受宿主机并发负载影响**的抖动；WebGL 主路径完全不受此抖动影响。源码已把 Canvas 像素预算从 42k/64k/108k 降到 28k/42k/76k，降低了软件光栅单帧成本（low 档 13.52→11.54 ms 口径的后期测量，medium 23.49→17.42 ms）；但在有其他程序抢占 CPU 时，晚层 15 fps 门槛仍可能差 1–4 fps。建议在独处/空闲这台 i5-8265U 时用 `npm run test:e2e:lowspec` 复测；不应把该门槛当成最终游戏功能失败。没有关闭/修改 WebGL 主路径或降低其质量。

### 7.3 Level ! 真实冲刺与音乐证据

- `e2e-escape-run` 最终构建的逐项运行记录：
  - `Level ! music: {"duration":200.516984,"paused":false,"loop":true,"currentTime":0.089977,"active":true,"failed":false,"routed":true,"alarm":false}`；
  - 真实 Shift+W 键盘沿 163 个路点、204.8 / 209.5 / 211.2 s（多次运行，随后台负载浮动）、100 HP、体力 100、全程 `chased=true`；最终拆分构建的独立运行是 **209.5 s**；
  - 退出 Level ! 后 `levelMusic.paused=true`（音乐已停）。
- 服务端完整冲刺模拟（无渲染）：206.0 s、100 HP、10 个追击者全程 chase；文件见 `docs/verification/unit-v1.17.0.log`。

### 7.4 公网与轻量分体构建

- 最终拆分构建 `e2e-public-live.mjs` 经 Tailscale Funnel：`E2E_PUBLIC_LIVE_OK`，房间 `LEBJ`，两名玩家进入 L0（最终帮助文案重建后复测）；日志 `docs/verification/live-public-funnel-v1.17.0.log`。
- 公网页 `GET https://desktop-78mme3q.tail8be3c9.ts.net/`：`Content-Length: 1153716`（拆分前约 11.85 MB），**约 2.3–2.8 s** 下载（拆分前 26.71 s），包含 `PROTOTYPE v1.17.0`，不包含 `data:audio/mpeg;base64`。
- 页面内引用的 `https://…/assets/level-bang-DLwsuGgZ.mp3`：HTTP 200，`Content-Length: 8022779`，`Content-Type: audio/mpeg`，`Accept-Ranges: bytes`；本地与公网 `Range: bytes=0-99` 均返回 `206 Partial Content`（100 B），越界 Range 返回 416。服务器已补 `.mp3 → audio/mpeg` 与单字节 Range / 后缀范围 / 开放范围 / HEAD 支持，并有单元测试覆盖。
- 为加载上述服务器改动，游戏服务已重启一次（UAC 不需要；Node 进程重启前后健康检查正常，房间数为 0，无正在进行的联机局受影响）。
- 公网证据记录：`docs/verification/public-page-v1.17.0.log`、`docs/verification/live-public-funnel-v1.17.0.log`。

## 8. 已知边界与取舍

1. **地图更大 → 几何量更大**。WebGL 的 L0 三角形数从约 17 万涨到约 32.5 万；L9–L13 的 3D 场景也更重，帧率 39–46 fps 是在这台 UHD 620 核显上实测的。极老硬件建议用低配档。
2. **Level ! 的真实时间约 205–211 秒**，略长于 200.5 秒曲目单遍，原因是 54 个障碍迫使侧绕（纯直线理论 200.7 s）；曲目会循环到抵达电梯。若追求完全对齐，可继续减少障碍或降低走廊长度，但会让“绕过障碍的追逐”变得比现在更单调，本轮没有这样做。
3. **家具是装饰性且可穿越的**（与前版所有装饰道具一样不参与物理碰撞）；它们靠墙且内部物品可搜刮。没有给每个家具单独做碰撞体积，以免把狭窄走廊/单格门彻底堵死。
4. **观战时不再显示死者自己的血量/理智**，只保留顶部观战条与队伍存活条；观战对象自身的血量/理智未在快照中广播，因此没有做“观战面板显示队友血量”。若需要可以后续增加。
5. **Canvas 2D 是后备渲染器**，其性能基准对宿主机 CPU 负载敏感（见 7.2）；WebGL 为准。
6. **曲目版权**：`Level!音乐.mp3` 由用户提供，不来自参考视频/游戏原文件；商业分发前请自行确认授权（`docs/THIRD_PARTY_ASSETS.md`）。
7. **参考视频中的其他内容**（环境死亡方式、Boss、更多实体）仍不在本版本范围。
