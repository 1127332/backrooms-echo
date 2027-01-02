# v1.25.0 验证报告：联机卡顿定位、快照压缩、远端插值自适应与接缝直廊

日期：2027-01-01  
版本：`1.25.0`  
基础：v1.24.0（不可见接缝、跨层热切换、红室预取）。存档格式仍为 `ROOM_SAVE_VERSION = 1`。

## 1. “房主不卡、访客卡”的排查

### 1.1 先排除代码里的房主特权

- 联机房主和访客都通过 `RemoteSession`（浏览器 WebSocket）连接，由服务端 `Room` 权威模拟；客户端自己的移动输入都是本地先走、再上报位置。房主没有本地模拟器，也没有单独的快照发送路径。
- 服务端 `makeTransport.send(null, message)` 对同一个房间的所有客户端发送同一份 `snap`；每个客户端另收一条小体积 `you`。快照渲染、远端玩家 `EntityMesh` / `EntityMotion`、名字牌、怪物同步在房主与访客侧共用同一套代码。
- `ping` 也是每个客户端各自发、服务端原样回显。没有“房主延迟更低”的硬编码分支。

因此差异只能来自运行环境：房主通常在这台服务器本机（loopback）或同一局域网；访客经 Tailscale Funnel → 公网/WAN/DERP，或者访客设备的 websocket 调度/渲染性能更弱。

### 1.2 实测证据

1. **网络路径**：当前 `tailscale status` 只显示本机节点并确认 Funnel 开启；从服务器本机访问公网 Funnel 健康检查，首次冷请求 223ms，随后 4 次为 14–17ms。这个数字只代表本机→Funnel→本机，不代表访客的真实 WAN 路径；访客的 RTT/抖动必须在各自客户端看。
2. **快照负载**：用 6 个玩家、同一 Room 生成的 JSON 快照（不含地图栅格）：

   | 层级 | 单次 snap 原始 JSON | 20Hz 原始负载/客户端 |
   | --- | ---: | ---: |
   | L0 | 3,886 B | 约 78 KB/s |
   | L7 Level ! | 5,206 B | 约 104 KB/s |
   | L13 医院 | 6,434 B | 约 129 KB/s |
   | L21 马尼拉 | 3,378 B | 约 68 KB/s |
   | L22 回廊 | 1,953 B | 约 39 KB/s |

   6 个客户端时 L13 仅 snap 下行就约 774 KB/s（不计 `you`、帧头、TLS、WSS 分帧与重传）。房主 loopback 几乎不付这个代价，访客走 WAN/DERP 时很可能受带宽/排队影响。
3. **压缩收益**：对上述原始快照使用 `zlib.deflateRaw`（level 1）估算，压缩后约为原始的 **24–30%**；启用 WebSocket `permessage-deflate` 后，Node `ws` 实测握手 `extensions=permessage-deflate`，4 秒收 72 个 snapshots（约 18Hz），平均解压后 snap 2,813 B，socket 读取（含压缩帧、you/pong 等）约 **23 KB/s**。原始 snap 文本约 2.8KB × 18Hz ≈ 50KB/s，因此实际线字节降到约一半以下。
4. **远端固定 90ms 缓冲**：`EntityMotion` 固定 `delayMs=90`、`maxExtrapolationMs=120`。当访客 RTT 稳定但抖动大、或出现 60–200ms 的到达间隔时，90ms 缓冲会把“迟到”误当成丢包，进入外推，再被下一帧拉回，表现为其他玩家/怪物“卡一下又追上”。房主在 loopback 上快照间隔通常稳定，几乎不显现。
5. **访客本地性能**：headless 测试中两端约 26 FPS；真实访客若用低配手机/集显、后台标签页或省电模式，FPS 低同样会表现为卡顿，即使 RTT 很低。因此需要把 RTT/抖动/快照间隔与本地 FPS 分开显示。

### 1.3 结论

- **没有发现“房主不卡、访客卡”的房主专属逻辑**。更主要的原因是访客链路（Tailscale Funnel/WAN/DERP + 完整未压缩快照）和/或访客设备性能；固定 90ms 缓冲会放大链路抖动。
- 本版提供三层缓解：**压缩快照**（直接降访客带宽）、**按各自 RTT/抖动自适应加深远端插值缓冲**（减少远端实体抖动/回弹）、**网络诊断面板**（区分链路问题和本地渲染问题）。
- 无法从服务器端替代访客的真实网络测量；如果更新后仍卡，先看访客右上角提示/暂停菜单底部的 RTT、抖动、最大快照间隔和本地 FPS：RTT/抖动/最大间隔高而 FPS 正常 → 链路；FPS 明显偏低 → 访客设备渲染性能。

## 2. 实现细节

### 2.1 服务端网络优化

- `server/app.js`：
  - `sendText(ws, text, type)` 发送已序列化文本；`sendJson` 保持单播。
  - `makeTransport.send(null, message)` 现在每房间广播只做一次 `JSON.stringify`，再发给每个客户端；单播仍按目标序列化。避免 6 个客户端重复序列化 6 次。
  - `WebSocketServer` 启用：
    ```js
    perMessageDeflate: {
      threshold: 512,
      zlibDeflateOptions: { level: 1 },
      zlibInflateOptions: { chunkSize: 4096 },
      serverNoContextTakeover: true,
      clientNoContextTakeover: true,
    }
    ```
    512B 以上消息（即 snap、level 等）压缩；`pong`/小 `you` 不额外压。`sendText` 仍对 `snap` 保留 96KB `bufferedAmount` 背压丢弃策略。
- 级联结果：压缩降低访客逐帧下行字节；一次序列化降低服务端事件循环 CPU，间接减小时延尖峰。

### 2.2 客户端自适应远端插值

- `src/net-smoothing.js` 新增：
  ```js
  recommendedInterpolationDelay(pingMs, jitterMs)
  // 90 + pingMs*0.35 + jitterMs*2.2，夹在 90–260ms
  ```
  该延迟**只作用于远端玩家/怪物**，本地玩家输入仍即时。
- `main.js`：
  - `state` 新增 `pingLastRttMs`、`pingJitterMs`、`frameMs`、`lastNetRefreshAt`。
  - `handlePong()` 用相邻原始 RTT 差 EWMA 出 jitter，再调用 `recommendedInterpolationDelay(pingMs, jitterMs)`。
  - 每 500ms 刷新网络显示，使网络面板/暂停菜单的诊断值及时更新。
  - RAF 循环用经限幅的帧间隔 EWMA 计算 `state.frameMs`，用于本地 FPS。
  - `startPingLoop`/`stopPingLoop` 重置 RTT/jitter，停止联机时把 `game.interpolationDelayMs` 还原到 90。
- `Game.setInterpolationDelay(ms)`：夹在 70–280ms，更新 `this.interpolationDelayMs` 与现有 `remoteMeshes`、`monsterMeshes` 的 `motion.delayMs`；新建远端记录自动继承当前值。

### 2.3 网络诊断 UI

- `RemoteSession` 新增每连接 `stats` 与 `getStats()`：
  - `snapshotsPerSec`、`bytesPerSec`（解压后应用层文本字节）、`maxGapMs`、`gapMs`（EWMA）、`lastSnapAt` 等，按 1 秒窗口更新。
  - 在 WebSocket `message` 事件中先 `JSON.parse`，再记录原文长度与类型；应用层字节不等于线字节（启用压缩后线字节显著更小）。
- `refreshNetBadge()`：
  - 徽章按 `max(RTT, jitter*2+20)` 判 good/warn/bad，jitter ≥ 15ms 时直接显示“联网 Xms · 抖Y”。
  - 悬浮 title / 暂停菜单 `#net-detail` 显示：RTT、抖动、远端平滑缓冲、快照频率、最大快照间隔、应用负载(KB/s)、本地 FPS。
  - `index.html` 帮助手册补充 v1.25 联机诊断说明。

### 2.4 地图与接缝衔接完善

- `findGenericSeamPair()` 候选现在要求从接缝点沿朝向有 **3 个连续可行走格**（连同接缝格共 4 格直廊）才可作为端点，避免到达后马上撞墙/遇到急转角。
- Level ! 的两个离道隐藏凹槽延长到 **4 格**，并新增强制出口：计时跑酷的电梯固定在主直廊最东端 `(size-2, center)`，不会因较长凹槽成为“最远死路”而把出口从跑道末端挪走。
- 24 个地图种子 × 23 个层级的压力检测仍通过：每层都有互指同层 loop、到达点可站立、出口路径长度 > 地图尺寸；Level ! 的既有 e2e-escape-run 仍通过。
- 未改变 v1.24 的不可见接缝、跨层静默热切换、对侧角落地与朝向映射、红室预取与 M.E.G./补给逻辑。

## 3. 验证结果（最终构建）

### 3.1 单测与构建

- `npm test`：**81 / 81 通过**（新增 `recommendedInterpolationDelay` 边界测试；原有 80 项全部通过）。
- 最终构建：
  - `dist/index.html` = **1,240,974 B**
  - `play.html` / `后室回声_双击即玩.html` = **11,938,005 B**
  - Vite: JS **1,090.76 kB**（gzip 317.39 kB）；CSS 95.65 kB（gzip 21.48 kB）；MP3 8,022,779 B（独立懒加载）。

### 3.2 新双客户端联机测试 `scripts/e2e-v125.mjs`（最终 `dist`）

结果：`E2E_V125_OK`。这是一台机器上的 loopback 双浏览器测试（不是广域网访客），用于确认房主/访客代码路径一致、压缩协商、统计和动态缓冲生效：

- host / guest 均为 `state.runKind=online`、`screen=playing`、`remoteCount=1`。
- 两端 `ws.extensions` 都包含 `permessage-deflate`。
- host：RTT 6.6ms、抖动 6.2ms、远端平滑 106ms；snap 约 17.2Hz、最大间隔 73ms、应用负载 55KB/s、本地 26FPS。
- guest：RTT 4.6ms、抖动 5.5ms、远端平滑 104ms；snap 约 17.1Hz、最大间隔 68ms、应用负载 55KB/s、本地 26FPS。
- 两个页面的 `#net-detail` 都包含 `RTT`、`抖动`、`快照`、`FPS`。
- 两端调用 `game.setInterpolationDelay(170)` 后，现有远端 motion 的 `delayMs` 也都变为 170。
- 说明：本测试的 host/guest 都是本机 loopback，RTT 都很低，不会复现真实访客 WAN 延迟；真实访客数值应看各自浏览器诊断行。

### 3.3 压缩证据（`docs/verification/net-compression-v1.25.0.log`）

- Node `ws` 客户端握手 `extensions=permessage-deflate`。
- 4 秒收到 72 个 snapshots（约 18.0Hz），平均解压后 snap JSON 2,813B，socket 读取 92,119B（约 23.0KB/s，含压缩帧与所有控制消息）。
- 原始 snap 文本约 2.8KB×18Hz≈50KB/s；线字节约降到一半以下。服务端 CPU 压缩等级为 level 1、阈值 512B。

### 3.4 最终构建回归

- `scripts/e2e-v124.mjs`：`E2E_V124_OK`（隐藏循环、Level 0→马尼拉热切换、红室预取/无加载）
- `scripts/e2e-v123.mjs`：`E2E_V123_OK`
- `scripts/e2e-v122.mjs`：`E2E_V122_OK`
- `scripts/e2e-v121.mjs`：`E2E_V121_OK`
- `scripts/e2e-multiplayer.mjs`：`E2E_MULTIPLAYER_OK`
- `scripts/e2e-save.mjs`：`E2E_SAVE_OK`
- `scripts/e2e-escape-run.mjs`：`E2E_ESCAPE_RUN_OK`
- `scripts/e2e-single.mjs`：`E2E_SINGLE_OK`

未重跑完整历史 E2E 中的 webgl/standalone/touch/public-url 等，也未在真实高延迟/高丢包 WAN 访客上测量，更未做 FPS 基准。

## 4. 部署

- 旧服务 v1.24.0（pid 10084，`players:0`）在无玩家时由 `scripts/ensure-game-server.ps1` 替换为 **pid 6576**；重启后 `/api/health` 为 `rooms:26, players:0`，`saves/` 保留 26 个文件。
- 公网 `https://desktop-78mme3q.tail8be3c9.ts.net/` 返回 HTTP 200 / **1,240,974 B**，包含 `PROTOTYPE v1.25.0`、`v1.25 联机延迟诊断与优化`；公网健康检查正常。详见 `docs/verification/public-page-v1.25.0.log`。

## 5. 修改文件

- `server/app.js`：perMessageDeflate、广播一次序列化、`sendText`。
- `src/net.js`：RemoteSession 统计与 `getStats()`。
- `src/net-smoothing.js`：`recommendedInterpolationDelay`。
- `src/main.js`：RTT/jitter 采样、500ms 诊断刷新、FPS 统计、自适应延迟、帮助文案。
- `src/game.js`：`setInterpolationDelay()`。
- `shared/mapgen.js`：接缝 3 格直廊要求、Level ! 4 格凹槽、强制东端电梯；Level ! 竞速出口不被抢。
- `tests/net-smoothing.test.js`、`tests/mapgen.test.js`：新增/强化断言。
- `scripts/e2e-v125.mjs`（新增）、`scripts/e2e-v124.mjs` 等回归。
- `README.md`、`docs/DEPLOY_PUBLIC.md`、本报告、`docs/verification/*-v1.25.0.log`、`index.html`、`package.json`、`package-lock.json`。
