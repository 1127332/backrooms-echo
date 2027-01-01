# v1.16.0 验证报告：实体突脸击杀演出 + 4 个新实体

日期：2027-01-01

## 1. 参考视频分析

- 用户给出的 Bilibili 视频：**BV1pYtH6MEY4**《新版【逃离后室】所有实体+死亡动画，全实体合集！~ Escape the Backrooms》。页面元数据：时长 **1307 秒（21:47）**，UP 主「蓝若羽」；置顶评论补充最终约 **242 段**。
- 为观察内容，下载了 640×360 的单个 MP4（仅用于分析，已从工作区删除，不随项目发布）。按关键时间段抽帧确认了细菌、剥皮者、笑魇、猎犬、窗灵、死亡飞蛾、派对客、抓挠者、小丑、悲尸、骨盗、无面者、派对之主、扫兴客、无理智、Kitty 等章节。视频里的翻页/章节表（置顶评论）还包含大量非实体项目：蒸汽、电水、液态痛苦、瀑布、水解细菌、电梯、鲨鱼、管道、刀、草、尖刺等环境死亡与纯过场。
- **范围决策**：这不是单纯的“实体列表”，而是 20 多分钟的死亡方式合集。本轮把重点放在用户要的“**突脸击杀动画**”与“**可玩的实体**”：
  - 保留原有 7 类实体并补齐**第一人称突脸击杀演出**；
  - 加入 4 个体型、轮廓与行为差异最大的新实体：**窗灵、抓挠者、死亡飞蛾、悲尸**；
  - 环境类死亡（水/电/尖刺/鲨鱼等）、纯过场、Boss 级机制，以及骨盗、派对之主、扫兴客、Kitty、小丑等更多实体**未在本轮加入**，不在本报告里假称已全部复刻。
- **原创性**：所有 KillCam 画面由 `src/kill-cam.js` 的 Canvas 2D 矢量绘制实时生成；新实体模型由 `voxel3d.js` 的 Three.js 程序化几何拼装；Canvas 后备由 `textures.js` 的像素绘制生成；击杀与实体音效由 `audio.js` 的 Web Audio 合成。**没有把视频的画面帧、音频、贴图或原游戏模型放入游戏或交付包**。参考的是可公开观察的轮廓与“逼近—突脸—失血/黑场”的节奏，而不是逐帧复制。

## 2. 新实体

| 实体 | 英文 | 定位 | 加入关卡（新增数量） | 行为要点 |
| --- | --- | --- | --- | --- |
| 窗灵 | Window Watcher | 埋伏型黑影 | L2 静谧泳池 ×1、L12 午夜影院 ×1 | 初始 `disguised`，等玩家靠近才暴起；速度 5.0，伤害 34。红色双眼、瘦长手臂和黑色轮廓。 |
| 抓挠者 | Scratcher | 高速多足猎手 | L1 废弃仓库 ×1、L8 无尽商厦 ×1 | 视野 10.5，追击速度 5.05，伤害 26；多足爬行、长爪和侧向切入。 |
| 死亡飞蛾 | Deathmoth | 空中追猎者 | L3 青草方庭 ×1、L10 晨雾温室 ×1 | 基础视野 13.5；举着手电时视野倍率 ×1.35，会被光吸引；半空振翅模型与扑翅声。 |
| 悲尸 | Wretch | 重击型慢速猎手 | L6 静默办公层 ×1、L13 白夜医院 ×1 | 视野 10.8，速度 3.9，伤害 40、更新间隔 1.8 秒；猩红肿胀身体和裂口巨嘴。 |

- 等级配置的默认循环现在会为 `watchers / scratchers / deathmoths / wretches` 补 0；`L1`、`L2`、`L3`、`L6`、`L8` 以及显式写出的 `L10`、`L12`、`L13` 新增上述 8 个生成点。
- `Level !`（index 7）与红室（index 14）的实体数量/类型**没有改变**：Level ! 仍是 2 猎犬 + 6 派对客 + 1 剥皮者 + 1 肢丛 + 1 笑魇的 11 只追击者；红室仍无敌对实体。
- 新增 `MONSTER_INFO`（名称、副标题、介绍、提示、颜色）、关卡档案的威胁列表、操作指南实体条目；`_killPlayer` 死亡提示新增 4 种死因文案。
- 新实体的专属 `entityCue` 音效：窗灵的玻璃鸣响 + 低频气息、抓挠者的连续刮墙、死亡飞蛾的加速扑翅、悲尸的低沉呼吸与短吼。
- `worldToCell`/`mapgen` 的生成验证：新类型和原有类型一样在可步行格、远离出生点、可到达；`tests/mapgen.test.js` 加入 4 个类型计数断言。

## 3. KillCam（第一人称突脸击杀演出）

- `src/kill-cam.js` 中 `KillCam` 使用一块全屏 Canvas（`index.html` 的 `#kill-cam`，`z-index: 95`，`pointer-events: none`），默认隐藏，播放时加 `.is-active`。
- 11 种绘制：`hound / smiler / skinstealer / partygoer / faceling / bacteria / clump / watcher / scratcher / deathmoth / wretch`。
- 公共演出曲线（约 1.85 秒）：
  1. 0–0.1：从黑暗/墙面背景中浮现，眼睛先亮；
  2. 0.1–0.72：脸部按 `smoothstep` 加速逼近，张嘴/露牙/伸爪/振翅，镜头抖动与旋转；
  3. 约 0.62：短促白闪/红闪达到峰值；
  4. 0.42 之后：镜头血溅与红色渐晕；部分类型有扫描线与断线；
  5. 0.86–1.0：淡出到黑，交还原来的死亡/失败界面。
- 各类型专属细节：猎犬的长吻双排针牙与白电视眼；笑魇只有黑暗与咧到耳根的白牙；剥皮者从头裂到胸的纵向巨口；派对客的黄色笑脸、派对帽、气球和彩纸；无面者空白脸与突然裂开的竖口；细菌的金属躯体、胸口巨口与电缆触须；肢丛的多头骨、多眼肉团；窗灵的红眼黑影与窗框/玻璃裂纹；抓挠者的多足关节与全屏爪痕；死亡飞蛾的粉翅、眼斑、羽状触角和扑翅；悲尸的猩红肿胀头、齿列和抓向镜头的手。
- 触发：`main.js` 的 `death` 事件（`targetId === selfId`）根据 `cause` 选择类型；`slide` 映射为 `clump`，未知死因回退到 `hound`。顺序为：`audio.death()` + `audio.killScare(type)` → `handleSelfDeath()` → `killCam.play(type)`。这样线上有存活队友时仍能先播完 KillCam，再进入第三人称观战；单人死亡则覆盖在死亡/失败页之上，1.85 秒后露出原界面。
- 清理：`enterPlaying()`（换层/重开）与 `leaveRun()`（回主菜单）时 `killCam.stop()`；窗口 resize 重设 DPR；`prefers-reduced-motion` 下震动降低到约 22%、白闪减弱。
- `window.__backrooms.killCam` 和 `actions.previewKillCam(type, duration)` 作为调试/回归入口。

## 4. 其它改动

- `shared/config.js` / `shared/mapgen.js` / `shared/room.js` / `src/main.js`：新实体注册、生成、AI、死因、死亡提示、关卡档案。
- `src/voxel3d.js`：新增 `buildWatcherModel / buildScratcherModel / buildDeathmothModel / buildWretchModel`，`buildMonsterModel` 与 `animateMonster` 支持 `crawler`（多足步态、前肢摆动、下颌开合）和 `moth`（悬停、振翅、头部摆动）；人类形分支补充下颌动画（悲尸）。
- `src/textures.js`：新增 4 个 Canvas 像素后备图（`buildWatcherSprite / buildScratcherSprite / buildDeathmothSprite / buildWretchSprite`）。
- `src/game.js`：Canvas 后备怪物尺寸表增加 4 个新类型。
- `src/audio.js`：新实体 `entityCue` 分支与统一 `killScare(type)` 击杀音（11 类专属声纹）。
- `index.html`：`#kill-cam`、新实体操作指南条目；`src/styles.css`：全屏 kill-cam 样式。
- 版本：`package.json` / `package-lock.json` 1.16.0；主菜单档案徽标 `v1.16.0`。
- 测试：`scripts/e2e-killcams.mjs` 检查 11 种预览均有亮部像素、无页面错误，并通过真实 LocalSession 造成致命伤害确认「死亡事件 → killCam.active + 类型正确 → 1.85s 后退出」；`package.json` 新增 `test:e2e:killcams` 并纳入 `test:e2e` 链。

## 5. 验证

（结果见下方，全部在本轮最终构建后记录。）

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 单元测试 | **44 / 44 通过** | `docs/verification/unit-v1.16.0.log` |
| `e2e-killcams` | 11 种预览均能绘制且无页面错误；真实致命事件触发 Scratcher KillCam，播放结束后退出 | `docs/verification/e2e-killcams-v1.16.0.log` |
| 完整 `npm run test:e2e` | **11 / 11 通过** | `docs/verification/e2e-v1.16.0.log` |
| 公网 | 固定地址健康检查 `{ok:true}`；公网 HTML 为 v1.16.0 且包含 `#kill-cam`；两个独立浏览器经公网建房/加入（房间码 `B3ZB`，2 人）并进入 L0，`E2E_PUBLIC_LIVE_OK` | `docs/verification/live-public-funnel-v1.16.0.log`、`docs/verification/public-page-v1.16.0.log` |
| 画面预览 | 11 类 KillCam 拼图、4 个新实体 3D 模型拼图 | `docs/screenshots/63-killcam-roster.png`、`docs/screenshots/64-new-entities-v116.png` |

## 6. 已知边界

- 参考视频共约 242 段，本轮没有复刻全部环境死亡与所有实体。**未加入**：骨盗、派对之主、扫兴客、Kitty、小丑、无理智的水彩眼幻觉、环境电击/水淹/尖刺/鲨鱼/坠桥/刀具/草丛等，以及电梯/管道等过场；这些可以按同一套实体与 KillCam 框架继续扩展。
- KillCam 是原创矢量风格，不是写实 3D 过场；它只对**自己**的致命死亡触发，不改变队友看到的普通第三人称观战流程。
- 新增实体确实提高了 L1、L2、L3、L6、L8、L10、L12、L13 的难度（特别是不熟地图的新玩家）；如果觉得过难，可在后续版本调整 `EXTRA_ENTITY_SQUADS` 与 L10/L12/L13 的计数或单独设计开关。
- 没有引入外部视频帧/音频/贴图素材；视频源文件在分析后从工作区清理，不进入交付包。详细操作指南与 README 已同步更新。
