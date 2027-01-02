# v1.26.0 验证记录

日期：2027-01-01（Asia/Shanghai）

本次有两个目标：给开发者模式增加碰撞/触发体可视化；按参考视频重做 LEVEL 188，并补上玻璃长廊蜘蛛彩蛋与 LEVEL 363。

## 1. 参考视频拆解

参考视频：<https://www.bilibili.com/video/BV15n8M6dERM>（《逃离后室 level188百叶窗 彩蛋教程》，约 86 秒）。已下载到 `artifacts/video-lv188-BV15n8M6dERM.mp4` 并抽帧查看。

视频里的 LEVEL 188 不是旧版的黑暗办公室和墙上窗户怪，而是：

- 暖色酒店/公寓层：米白墙面、深色花纹地毯、木门、枝形吊灯、壁灯、油画、绿 EXIT 灯、客房家具，墙上有“188”铜牌；
- 主走廊和大厅一端有枢纽门；正常过关区前有玻璃长廊；
- 彩蛋房管道会落下一只巨型蜘蛛；先发出声音引它下来，听到动静立即退回玻璃后蹲下，失去目标后它会沿长廊快步走完一轮，再趁它离开冲过去；
- 长廊尽头的隐藏通道进入 LEVEL 363「你作弊了 / You Cheated」：无尽白色空房间、木门、冷白吸顶灯，没有家具、怪物、谜题或出口；
- 视频提示回程时蜘蛛不会再下来，沿左侧蹲下即可通过。

## 2. 已实现内容

### 2.1 开发者碰撞箱显示

- 档案页的开发者面板（`#dev-dock`）新增「显示碰撞箱」复选框；开启开发者模式后可见。
- 进入游戏后按 `B` 切换；偏好写入 `localStorage`，刷新后用 `?dev=1` 仍能恢复。
- WebGL 模式在场景内叠加一个始终显示在深度前的调试图层（`debug-collisions`），随玩家所在格变化每 260ms 重建附近内容：
  - 青色：玩家/实体无法穿过的实心墙格线框；
  - 橙色：逃生走廊固定障碍盒；
  - 黄色：**所有** `map.portals` 的触发圆柱，包含同层隐藏循环 `seam-loop-*` 与跨层隐藏接缝；每个圆柱带 portal ID 标签；
  - 绿色：本地玩家（YOU）与远端玩家（带名字）；
  - 红色：怪物/实体的碰撞圆柱与类型标签。
- 调试线框关闭深度测试与雾效，隔墙可见；线框材质按颜色缓存，标签纹理按“颜色:文字”缓存，避免每帧重建材质。
- Canvas 回退没有 WebGL 线框，但探索雷达会额外绘制黄色传送门与接缝、绿色玩家、红色怪物标记，并保留 `debug-collisions` 状态和 `.minimap-caption::after` 提示。

### 2.2 LEVEL 188（index 20）

- `shared/config.js`：主题/布局改为 `hotel188`，`mapSize=45`，任务 `tvwall ×1`，谜题 `mastermind`，`crtTvs=4`，`spiders=1`，移除旧 `windows=5` 和 `lightsout`。
- `shared/mapgen.js`：新增 `carveHotel188`：北侧出生走廊和大厅、中央南北走廊、左右各四间带门洞的客房、南端电视室、东侧带回形隔墙的玻璃长廊；隐藏接缝 `cheat-seam` 在 `(41,4)` 指向 Level 363。
- 任务终端：`tvwall`（电视墙调台面板）。必须先在客房收集 4 台 `crt`，否则服务端拒绝交互与解题；集齐后 Mastermind 四路频道解锁，答对才给出口上电。
- HUD：新增 `#obj-tv` / `#obj-tv-text`，显示 `CRT 电视 0 / 4`；目标指引在电视墙锁定期间转向 CRT；面板与帮助文档同步更新。
- `crt` 物品在容器中需先打开再拾取，不占背包；拾取计入团队目标。
- 出口强制在电视室 `(21,43)`，与 4 台 CRT 及电视墙构成正式通关路线。
- 旧 `blinds` 主题、窗户怪与百叶窗开合盘代码仍保留在工程内作为未使用旧内容，但 LEVEL 188 不再生成它们；旧测试断言已替换为新规则测试。

### 2.3 玻璃长廊蜘蛛与躲藏

- 新增 `spider` 怪物配置：视野 12、蹲伏视野 2.6、追速 4.85、伤害 38；生成在 `(37,7)`。
- `map.spiderHide={x0:31,z0:3,x1:40,z1:4}`：北侧蹲伏躲藏带；`map.spiderZone={x0:31,z0:6,x1:42,z1:8}`：南侧巡逻带。
- 服务端感知循环：`spider` 且玩家 `crouching` 且位于 `spiderHide` 时跳过该玩家，使教程的“退回玻璃后蹲下解除锁定”成立。
- 蜘蛛巡逻目标被限制在 `spiderZone`；被引出后会在长廊内快步走完一轮，不会追遍整张酒店地图。
- WebGL 模型：八条粗节肢、腹部、头胸、多枚红眼与螯牙；Canvas 像素精灵同步。
- 蜘蛛死亡原因文案与 KillCam 映射已接入（当前沿用抓挠者 KillCam，不新增专用动画）。

### 2.4 隐藏接缝与 LEVEL 363（index 23）

- Level 188 的 `cheat-seam` 为单向跨层接缝：`targetLevel=23,targetPortal=cheat-arrival`，无缝进入，无标题/音效/撕裂；不依赖普通门面。
- `carveCheat363`：白色长走廊 + 六间空房；到达锚点 `cheat-arrival=(2,17)`，朝东，带 0.05 半径的仅到达用锚点，避免立即弹回。
- Level 363：主题 `cheat363`，`special=true`、`noEscape=true`、`cheatRoom=true`、`excludeFromFalls=true`；清空物品和任务，无怪物，无出口，目标/HUD/档案/帮助显示“无限重复的白色空房间”。
- 档案页新增 L363 标签与“你作弊了”档案；总层数从 23 变为 **24**（主线仍为 19 章）。

## 3. 测试与验证

### 3.1 单元测试

`node --test tests/*.test.js`：**83 / 83 通过**（日志 `docs/verification/unit-v1.26.0.log`）。

覆盖新增/修正：

- 24 层主题与 puzzle 序列、`hotel188` / `cheat363`、实体默认字段；
- `TASK_INFO.tvwall`、`ITEM_INFO.crt`、`MONSTER_INFO.spider`；
- CRT 未集齐时电视墙锁定并拒绝解题；集齐 4 台后解锁，Mastermind 正确回答后上电并通关；
- 蜘蛛蹲伏在 `spiderHide` 时不被锁定，站立/离开躲藏条件会被锁定；巡逻目标限定在 `spiderZone`；
- `cheat-seam` 跨层进入 23、无缝进入、无物品/无任务/无怪/无出口；
- 所有层级地图生成、出口、物品/怪物/接缝通用测试仍通过；
- 旧 v1.22 窗户怪测试已替换为上述新规则测试。

### 3.2 浏览器回归（Chromium headless，1440×900 或 1100×720）

- `scripts/e2e-v126.mjs`（**E2E_V126_OK**）：开发者面板复选框开关；`B` 键；`localStorage` 持久化与刷新恢复；WebGL 调试层显示 984 条附近墙体边、135 条传送门/接缝边、90 条玩家/怪物边及 `YOU`/`spider`/`cheat-seam`/`seam-loop-*` 标签；Canvas 回退保留调试状态；4 台 CRT 实际键盘拾取；锁定电视墙拒绝交互；Mastermind 解题；玻璃长廊蜘蛛截图；蹲伏躲藏带 1.4 秒仍存活；草稿接缝进入 LEVEL 363；Level 363 无物品/任务/怪物/出口。日志 `docs/verification/e2e-v126-v1.26.0.log`。
- `scripts/e2e-v122.mjs`（已重写为 **E2E_V126_LEVEL188_OK**）：新酒店主题/45 格图/1 只蜘蛛/4 台 CRT/电视墙锁定；低理智幻觉与零理智故障层；Canvas 回退。
- `scripts/e2e-single.mjs`（**E2E_SINGLE_OK**）：19 章主线全流程；在 LEVEL 188 真实搬 4 台 CRT、解电视墙、通关并出现胜利界面与重新开局。
- 其它通过的受影响回归：`e2e-webgl`（首次运行无头软件渲染瞬时 3.5fps 失败，单独复跑 **E2E_WEBGL_OK**，中等画质 38.7fps，后期五层 35.2–39.0fps）、`e2e-v125`（双端压缩与网络诊断）、`e2e-v124`、`e2e-v123`、`e2e-v121`、`e2e-v118`、`e2e-entities-canvas`、`e2e-escape-run`、`e2e-lowspec`。
- 修复了新增碰撞箱开关后旧脚本 `.dev-toggle` 严格选择器命中两个元素的问题：所有脚本统一改用 `.dev-dock-head .dev-toggle`；默认 `dev=1` 进入不受影响。
- **未在本轮重跑**的全套历史项：`e2e-multiplayer`、`e2e-guest-entry`、`e2e-save`、`e2e-killcams`、`e2e-touch`、`e2e-public-url` 和整套 `npm run test:e2e` 串联。网络/存档逻辑本轮未改，且 `e2e-v125` 已覆盖双客户端新构建；不把这些未重跑项写成“全部通过”。

### 3.3 构建产物

- `dist/index.html`：**1,267,259 字节**（在线版，含 v1.26.0、碰撞箱帮助文案、Level 363 档案）
- `play.html`、`后室回声_双击即玩.html`：各 **11,964,290 字节**（离线单文件，含内嵌 MP3）
- 构建日志：`docs/verification/build-v1.26.0.log`
- 模板/静态标记检查：`dist/index.html` 与单文件版均包含 `v1.26.0`、`v1.26 碰撞箱与 LEVEL 188 重做`、`显示碰撞箱`。

### 3.4 部署与公网

- 旧服务：pid 6576，v1.25.0，`/api/health` 确认 `players:0` 后停止。
- 当前服务：pid 21064，`node server/index.js`，端口 8787；本机 `/api/health` 与公网 `/api/health` 均 `ok:true,name:backrooms-echo,rooms:30,players:0`（重启后从 `saves/` 载入 30 个存档）。
- 部署重启当时 `saves/` 为 **30** 个 JSON，重启未丢失；目标核对时服务继续运行并写入新存档，现有 **31** 个 JSON，`/api/health` 仍为 `rooms:30,players:0`。
- 公网地址 <https://desktop-78mme3q.tail8be3c9.ts.net/> 返回 HTTP 200；HTML 含 `v1.26.0`、`显示碰撞箱`、`LEVEL 363`，长度 1,229,168 字符。日志 `docs/verification/public-page-v1.26.0.log`。
- 注意：本次在受限 PowerShell 中直接 `& .\scripts\ensure-game-server.ps1` 被执行策略拦截，随后改用 `node server/index.js` 后台启动成功；启动项与公共地址未改。

## 4. 边界与如实说明

1. 参考视频的“先上楼搬电视机”在本实现中近似为**同一平面内的电视室 + 四台 CRT 收集 + 电视墙 Mastermind**，没有真正二层升降/楼梯系统。
2. 视频里的“玻璃”在本实现中是**地图隔墙 + `spiderHide` 蹲伏区 + 玻璃贴图**，不是透明玻璃的实时视线渲染；蜘蛛靠服务端感知和躲藏区规则解除锁定，而不是精确的物理玻璃碰撞遮挡。
3. 蜘蛛行为是对教程节奏的近似：巡逻、听到/看到后追击、躲藏区蹲伏脱锁、限制在长廊区域；没有逐帧照搬原游戏的管道动画、声音层级和完整 AI。
4. LEVEL 363 是白色空房间/长走廊的可玩彩蛋层，不是真正无限生成；通过同层隐藏循环近似“无尽”。
5. 电视墙的 Mastermind 机制和 CRT 美术、贴图、模型均为本项目原创生成，没有搬运视频里的原始素材。
6. 碰撞箱是开发者调试可视化，不是反作弊/服务端穿墙检测系统；墙体显示附近 17×17 格，所有传送门标签/触发圆柱与所有非隐藏实体均会绘制。
