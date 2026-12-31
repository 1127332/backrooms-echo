# v1.15.0 验证报告：联机平滑同步、延迟诊断与本轮自检

日期：2027-01-01

## 1. 本轮需求

- 再做一轮完善自检，允许添加新东西；
- 解决联机卡顿；
- 工作完成后关闭这台电脑。

## 2. 联机卡顿的代码级原因

排查 `shared/room.js`、`server/app.js`、`src/game.js`、`src/main.js` 后确认：

1. **服务器快照只有 10Hz**：`Room.update()` 原来每累计 `0.1s` 才调用一次 `_sendSnapshots()`；服务端虽然每 50ms 模拟一次，但客户端位置和怪物位置每 100ms 才更新一次。
2. **客户端没有任何插值**：`_syncRemotes()` / `syncMonsters()` 收到快照后直接把目标坐标赋给 `target`，渲染器（`voxel3d.js` 的玩家模型和怪物模型、Canvas 后备的 sprite）直接读取 `target`。因此远端玩家和怪物会以 10Hz 的节奏逐包“跳步”。
3. **客户端上报自己位置只有约 13Hz**：`updateLocal()` 原来在 `stateTimer >= 0.075` 时才发送 `{t:'state'}`，即使渲染帧率很高，别的玩家看到的移动源数据也只有约 13Hz。
4. **服务器固定步长计时**：每 50ms 的 `setInterval` 永远传入 `0.05` 秒；事件循环被阻塞时游戏时间会慢于真实时间，造成模拟节奏漂移。
5. **慢客户端没有快照保护**：WebSocket 发送缓冲区一旦积压，旧的周期快照会排队，延迟越积越大。

## 3. 本轮改动

### 3.1 服务器与同步频率

- `shared/room.js`：导出 `SNAPSHOT_INTERVAL = 0.05`，动态快照从 10Hz 提升到 **20Hz**（`snapAccum >= SNAPSHOT_INTERVAL * 0.9`，每 50ms 一包）。
- `server/app.js`：tick 改为按 `performance.now()` 的真实间隔计算 `dt`（上限 0.1s），避免固定 0.05s 造成的时间漂移；`sendJson()` 在快照消息遇到 `ws.bufferedAmount > 96 KiB` 时跳过该周期快照（事件、toast、错误等控制消息始终发送），避免慢网络下延迟滚雪球。
- `src/game.js`：客户端上报自己的位置从 0.075s 阈值降到 **0.05s**（约 20Hz），与服务器快照频率匹配。

### 3.2 客户端插值（新模块 `src/net-smoothing.js`）

- `EntityMotion` 使用 **90ms 插值延迟**、1200ms 历史窗口，将服务器快照按到达时间缓存并线性插值；
- 快照中断时最多外推 **120ms**，之后保持，避免追过头；
- 两帧位移超过 4.5m 或间隔超过 1200ms 时立即对齐（重生、传送、换层重载）；
- yaw 使用最短路径插值，跨越 ±π 缝不旋转一大圈；
- `src/game.js` 的远端玩家与怪物都增加 `motion` 缓冲；`_updateNetworkMotion()` 每帧把插值结果写入 `target`，供现有渲染、名牌、雷达和威胁判定使用；
- 是否存活、手电、追击模式、笑魇隐藏/眩晕等状态仍立即生效，不因插值延迟。

### 3.3 新增联机诊断

- `src/main.js` 在联机房间中每 2 秒发送 `{t:'ping', at}`，服务端原本就支持的 `pong` 回显被客户端接入；
- RTT 做 55/45 平滑，显示在右上角新徽标 `#net-badge`：「联网 32 ms」。绿色 ≤80ms，黄色 ≤160ms，红色更高；6.5 秒没有新 pong 显示「网络波动」；
- 暂停面板新增 `#net-detail`：「网络：32 ms · 同步 20Hz · 平滑 90ms」；
- 单人和离线时不显示；离开房间后清理 ping 定时器和徽标；
- `index.html` + `src/styles.css` 增加相应 DOM/CSS（含窄屏适配）。默认清爽 HUD 下也能看到徽标。

### 3.4 新增/扩展的测试

- `tests/net-smoothing.test.js`（6 项）：固定延迟插值、5ms 步进不倒退且单步 ≤0.1m、超时外推与上限、瞬移/长停顿立即对齐、yaw 环绕、非法坐标保护；
- `tests/room.test.js`：断言 2 秒内产生约 40 个广播快照（20Hz），且包含 `serverTime`、`players`、`monsters`；
- `tests/server.test.js`：补充原 WebSocket ping/pong 回显断言；
- `scripts/e2e-guest-entry.mjs`：补充延迟徽标（联网 xx ms）和暂停面板网络详情的可见性/文案断言；其余 Pointer Lock 拒绝/挂起兜底断言保留。

## 4. 验证结果

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| `npm test` | **43 / 43 通过** | `docs/verification/unit-v1.15.0.log` |
| `npm run test:e2e` | **10 / 10 通过**：webgl、standalone、single、multiplayer、guest-entry、lowspec、escape、entities-canvas、touch、public-url | `docs/verification/e2e-v1.15.0.log` |
| WebGL 性能（1440×900 均衡） | L0 **43.5 fps**；后续 L9–L13 中位 **42.0 / 42.1 / 37.4 / 39.7 / 39.8 fps** | 同上 |
| 双人联机 E2E | 建房、加入、双方进 L0、远端头像/名牌、移动同步、跳跃同步、谜题与通关同步、观战复活、离房清理全部通过 | `docs/verification/e2e-v1.15.0.log` |
| 客人 Pointer Lock 兜底 E2E | 拒绝锁定与挂起两条路径都能进入、拖拽可转视角、Esc 可暂停再继续、延迟徽标与详情可见 | `docs/verification/e2e-guest-entry-v1.15.0.log` |
| 真实公网 | `https://desktop-78mme3q.tail8be3c9.ts.net` 健康检查 `{ok:true}`，页面 HTML 已为 v1.15.0 且包含联网徽标/详情；两个独立浏览器经公网建房/加入（房间码 `3WQ4`，2 人）并进入 L0，`E2E_PUBLIC_LIVE_OK` | `docs/verification/live-public-funnel-v1.15.0.log`、`docs/verification/public-page-v1.15.0.log` |

说明：本轮没有做浏览器级卡顿微基准，因为本机无头浏览器的帧间隔波动会盖过网络差异；插值正确性由可重复的单元测试验证，端到端行为由双人 E2E 验证。按服务端房间测试，玩家位置/怪物动态快照从约 10 包/秒提高到 20 包/秒；每包仍携带完整静态字段（物品、任务等）以兼容 v1.14.x 客户端，因此带宽也近似翻倍，这是为提高同步频率有意付出的代价。当前最多 6 人，L0 两人房间测试每包约 2.2KB。

## 5. 已知边界

- 插值基于客户端收到快照的本地时间（`performance.now()`），没有做服务器时钟同步；固定 90ms 延迟是平滑与手感之间的折中，不是自适应抖动缓冲。
- 延迟徽标是 2 秒一次的 ping/pong 往返时间（做平滑），不是丢包率或抖动统计；6.5 秒无响应时显示“网络波动”。
- 服务端丢弃的是超过 96KiB 发送缓冲时的周期快照，不会断开慢客户端；极端网络下该客户端可能看到位置更新变稀。
- 本轮未改自动画质策略；若电脑 GPU 较弱，可按 `V` 切到低配（WebGL 低配会关闭阴影并降低渲染分辨率）。
- 微信内置浏览器不用于本游戏，继续使用 Edge / Chrome 直接打开公网链接。
- 用户要求本轮结束后关机；关机后这台电脑上的公网游戏入口、Tailscale Funnel 和本机 node 服务都会离线，直到下次开机登录并自动恢复（Tailscale 服务 + Startup 里的 `BackroomsEchoServer.vbs`）。这不是代码故障。

## 6. 交付

- 版本号：`1.15.0`（`package.json`、`package-lock.json`、`index.html` 徽标）；
- 构建产物：`dist/`、`play.html`、`后室回声_双击即玩.html`（单文件，约 1070.0 kB）；
- 交付目录新增 `后室回声_v1.15.0_十三谜题修订版.zip`、使用说明、公网指南、验证报告，并更新 `SHA256SUMS.txt`（v1.14.0 旧文件保留作历史）。
