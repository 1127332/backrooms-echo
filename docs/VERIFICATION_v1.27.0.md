# v1.27.0 验证记录

日期：2027-01-01（Asia/Shanghai）

本次针对三条反馈：零理智时疾跑像走路；传送触发体要铺满整个拐角；传送过渡太突兀。

## 1. 零理智疾跑：根因与修复

### 复现

- 正常无头 WebGL、约 25–36fps：零理智与正常理智疾跑都约 5.2 m/s，说明移动公式本身没有“理智降速”分支。
- 用 CDP CPU 限速 6× 模拟慢机器后，旧版出现明显慢动作：正常理智约 2.33 m/s，零理智约 0.98 m/s；`Game.frame` 的模拟时间约只有真实时间一半。
- 根因链条：零理智的整屏 `mix-blend-mode` 故障层 + 伪元素动画 + WebGL 画布 CSS 晃动拖慢渲染 → 主循环把每帧截到 0.08s、`Game.frame` 再截到 0.06s → 帧率低于约 12–16fps 时，真实时间流逝 1 秒而模拟只前进 0.4–0.6 秒 → 疾跑按真实时间看就像走路。

### 修复

- `src/main.js`：主循环把真实帧长（最多 0.4s）与保守流控时长分开传；`tick(dt, frameDt)` 的 `game.frame(frameDt)` 使用真实帧长，HUD/保存/网络刷新仍用保守 cap。
- `src/game.js`：`frame()` 把真实帧长切成 ≤60ms 小步，累加 `time`、本地移动、粒子、威胁、幻觉后再渲染一次；单帧最多 8 步、总上限 0.4s。相机/小地图/网络插值仍在整帧更新一次。
- `src/net.js`：单人 `LocalSession.pump()` 把慢帧切成 ≤120ms、最多 4 段执行 `Room.update`，让本地权威世界与真实时间保持同步，同时避免在 17fps 附近把每帧 room 更新拆得过碎。
- `src/styles.css`：WebGL 的 `is-glitching`/`is-glitch-zero` 改用正常混合的静态扫描线/色幕，关闭 `.glitch-layer` 与伪元素动画以及 `#game-canvas` CSS 晃动；Canvas 2D 保留原动画。
- 复测（CPU 限速 6×）：零理智疾跑约 4.8–5.8 m/s（取决于帧抖动），`game-time / wall-time` 约 0.88–1.0，不再出现旧版的约 0.98 m/s。`e2e-v127` 断言零理智速度 >4.3 m/s、相对正常理智 >0.72、模拟/真实时间 >0.75，并校验 WebGL 画布/故障层动画名为 `none`、混合模式为 `normal`。

边界：最大追赶 0.4s，超过 0.4s 的单个卡顿仍会丢弃多出的时间；本修复保证 2.5fps 以上的慢帧不再造成旧版那种持续慢动作，不保证浏览器完全冻结时仍实时。Canvas 2D 的低理智视觉动画未改成静态。

## 2. 传送门整角触发盒

- `shared/mapgen.js` 新增 `seamTriggerBox()`：
  - 候选格两面垂直墙（凸角，两个垂直开放方向）→ 覆盖这 2×2 格的完整 8×8m 角区；
  - 死路/普通门格（开放方向不是恰好两个垂直方向）→ 覆盖整个 4×4m 格。
- `addPortal()` 保存 `trigger:{x0,z0,x1,z1}` 与 `preserveHeading`；到达距离按“射线离开触发盒的距离 + 玩家半径 + 0.45m”推导，确保固定到达点在该盒外。对角方向用射线-盒出口距离，避免只按单轴导致落点贴在盒边。
- `upgradePortalTriggers()` 在所有布局与通用隐藏接缝生成完毕后统一处理：所有 radius>0.1 且可交互的门/回廊环/接缝都升级成盒；小半径目标锚（如 `cheat-arrival`、`red-arrival`）保留圆形小触发。
- `shared/portal-geometry.js` 提供 `portalContains`、`portalCenter`；`shared/room.js` 的 `_updatePortals` 改为盒包含判断。
- 开发者碰撞层：WebGL 用黄色 `pushBox` 画整个触发盒（不再只是圆柱），标签放在盒中心；Canvas 雷达按盒四角投影画矩形。
- L11 的 `seam-loop-a/b` 实测触发盒 8×8m；旧 0.95m 圆柱外的盒中心仍在触发范围内。

## 3. 同层接缝的本地预测与不中断相机

- 生成拐角接缝 `seam-loop-a/b` 标记 `preserveHeading:true`。
- `src/game.js` 新增 `_predictLocalLoopPortal()`：仅处理同层、非重力、`kind==='loop'` 的接缝；本地进入触发盒后立即用目标接缝的 `arriveX/Z` 更新位置，保留朝向、俯仰、y/vy/grounded 与移动状态；发送 `portal` 后立即发送离场 `state`。
- `shared/room.js` 新增 `t: 'portal'` 处理：校验同层、发送者确实在对应触发盒附近（2.8m 容差，覆盖 RTT 在途位置），然后执行同一 `_usePortal`。这解决“等下一个服务器 tick/RTT 才跳”的卡顿感；客户端本地预测与服务器兜底使用同一目标坐标。
- 同层 `_usePortal` 不再强制 `pitch=0`、`y=0`；生成拐角对额外保留 yaw/lookX/lookZ；设计门/回廊环仍使用目标 `arriveYaw`，重力镜像仍重置垂直状态。
- 跨层接缝仍为服务器权威热切（无标题/暂停/松鼠标，保留按键/朝向/垂直状态），本轮**没有**做跨层客户端预测，因此跨层仍可能受 RTT 与目标关卡 WebGL 重建影响。

## 4. 验证

- 单元测试：`node --test tests/*.test.js` **85/85**。新增：
  - 所有可交互 portal 都有至少整格触发盒，到达点在盒外且有玩家净空；
  - L11 凸角接缝为 8×8m 盒，盒远角仍在触发范围内；
  - `Room` 接收 `portal` 消息后在盒中心正确传送到目标到达点，保留 yaw/pitch/y/vy/grounded，且目标盒不含到达点；
  - 旧 L0 门、回廊环、镜像、红室、马尼拉路径测试继续通过（到达距离自动外移后仍可行走）。
- 最终构建浏览器回归：
  - `e2e-v127` 通过：CPU 限速下零理智疾跑与模拟时间、静态故障层、8×8m 触发盒、`portal` 先于 `state`、朝向/俯仰/垂直动量保留、服务器接受到达点。
  - `e2e-v124` 通过（隐藏接缝、跨层热切、L1 循环后继续 W、红室预取、马尼拉方向）；
  - `e2e-v126` 通过（碰撞箱、4 CRT、Mastermind、蜘蛛、LEVEL 363；修正了关闭谜题后等待指针锁交接的测试时序）；
  - `e2e-single` 19 章全流程通过；
  - `e2e-lowspec` 通过（低配帧率测试在把单步 cap 调到 60ms 后恢复到阈值以上）；
  - `e2e-save` 通过（房主迁移短提示测试改为关闭房主前安装 MutationObserver，消除 4 秒提示过期竞态）。
- 候选构建（相同核心代码，仅文档/版本后再次构建）还通过了：`e2e-v122`、`e2e-v123`、`e2e-v125`、`e2e-v121`、`e2e-v118`、`e2e-multiplayer`、`e2e-entities-canvas`、`e2e-escape-run`、`e2e-webgl`。
- 未在本轮重跑：`e2e-guest-entry`、`e2e-killcams`、`e2e-touch`、`e2e-public-url` 与整套 `npm run test:e2e` 串联。

## 5. 构建与上线

- `dist/index.html`：**1,272,063 字节**；
- `play.html` / `后室回声_双击即玩.html`：各 **11,969,094 字节**；
- 旧服务 pid 21064（v1.26.0）确认 `players:0` 后停止；新服务 pid 5852，端口 8787；重启后 `saves/` 有 35 个存档，`/api/health` 为 `ok:true, rooms:35, players:0`；
- 公网 <https://desktop-78mme3q.tail8be3c9.ts.net/> 返回 HTTP 200，页面含 `v1.27.0` 与 `v1.27 接缝触发区与低理智流畅性`，长度 1,233,373 字符；
- 截图：`docs/screenshots/106-whole-corner-portal-v127.png`（黄色触发盒铺满 L11 拐角）、`docs/screenshots/107-zero-sanity-v127.png`（静态零理智色幕）。

## 6. 仍需用户确认

- “铺满整个拐角”已落实为整格/2×2 格盒触发体与黄色调试盒；若用户希望的是**实体贴图/透明门面本身**铺满拐角，而不是触发体积，需要另做可见门面的美术方案。
- 同层隐藏循环已无 RTT 等待且不中断视角；跨层接缝仍是热切而非 Portal 式双视角渲染，进入 LEVEL 363 等跨层仍可能在慢机器上出现一帧的 WebGL 重建。若“无缝”要求跨层也零跳变，需要继续实现跨层预构建/双世界交换或过渡遮罩。
