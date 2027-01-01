# v1.20.0 验证报告：存档管理与联机体验打磨

日期：2027-01-01  
版本：`1.20.0`  
基础：v1.19.0 的完整房间自动存档（`shared/room-save.js` 快照格式仍为 version 1，向下兼容已有的 `saves/*.json`）。  
目标：把存档做成可管理、可删除、可恢复的完整功能，并补齐联机常见薄弱点（掉线重连、邀请链接、全员倒下自动重启、主机迁移界面同步）。

## 1. 实现摘要

### 1.1 存档管理（服务器协议 + 主菜单弹窗）

- 服务器（`server/app.js`）：
  - 启动加载时记录每个房间的 `lastSavedAt`（优先用快照的 `savedAt`，否则用文件 mtime）；存档文件最多保留 **200** 个（`MAX_SAVE_FILES`），超出时按 mtime 从旧到新裁剪。
  - `listSaves` → 返回 `{t:'saves', saves:[...]}`；只包含这个 `playerKey` 是参与者的 `playing` / `failed` 房间，字段有房间码、关卡、阶段、保存时间、是否有在线玩家、玩家名单（名字、颜色、是否存活、是否本人）。`lobby` / `won` 不进入存档列表。
  - `deleteSave` → 校验同一 `playerKey` 的参与资格；房间仍有人在线时返回 `SAVE_IN_USE`（“正在游玩，暂时不能删除”）；找不到返回 `SAVE_NOT_FOUND`；成功时从 `rooms` 与磁盘删除并返回带 `deleted` 的存档列表。
  - `listSaves` / `deleteSave` 在“必须先加入房间”的校验之前处理，所以主菜单无需进入房间就能管理存档。
  - 同一浏览器在另一个页面用同一 `playerKey` 继续正在游玩的存档时，服务器先给旧连接发送 `{t:'sessionReplaced'}` 再关闭旧连接（关闭码 4001），旧玩家槽位由新连接接管，不产生重复玩家。
- 客户端（`src/main.js` / `index.html` / `src/styles.css`）：
  - 主菜单新增「存档管理」按钮，弹窗通过临时 `RemoteSession` 发送 `listSaves` / `deleteSave`；显示联机存档（房间码、关卡、时间、游玩中/等待重试/已暂停、玩家名单）与当前浏览器的单人存档。
  - 每条可「继续」或「删除」；在线存档删除前 `window.confirm`，单人存档删除本地键；「刷新」重新拉取；支持关闭按钮、背景点击、Escape。
  - 删除正在被「继续联机」使用的房间会同步移除主菜单的快速继续入口；通关 `won` 也会清除最近联机记录。
  - 弹窗底部明确说明：联机存档需要同一浏览器身份，单人存档保存在当前浏览器。

### 1.2 掉线自动重连

- 触发条件：`runKind === 'online' && screen === 'playing' && room.code` 时的 WebSocket 关闭；以及 ping 循环发现页面可见且超过 **12 秒**没有收到服务器回包（静默断线）。
- 重试策略：`RECONNECT_DELAYS = [400, 900, 1600, 2600, 4000, 5500]` 毫秒，最多 **6** 次；每次连接 5 秒超时、等待房间 `level` 响应 5 秒超时；每次用同一 `playerKey` 重新 `join`。
- UI：`#reconnect-overlay`（z-index 300）显示“正在回到房间……”、第几次重试与进度条，可点「放弃重连，返回主菜单」。
- 重连时暂停本地控制、结束击杀镜头、关闭谜题面板、退出鼠标锁定；旧连接被丢弃；成功后发送 `level`，收到后回到正常消息流程并恢复 `welcome/room/level/snapshots`。
- 失败（次数用尽、服务器明确 `error`、缺少房间码）会提示并返回主菜单，服务器上的进度仍保留，可刷新后点「继续联机」或从「存档管理」进入。
- 大厅、死亡观察、失败/胜利结算界面断线不自动重连，直接提示并回主菜单（进度保留）。
- `sessionReplaced` 会标记当前 session 不再重连，提示后返回主菜单。
- `visibilitychange` 回可见时重置 ping 时间戳，避免页面切回后误判静默断线。

### 1.3 邀请链接

- 联机大厅房间码旁新增「复制邀请链接」；生成当前页面 URL 并设置 `?room=CODE`（保留协议、端口、其他参数与 hash）。
- 当前在 `file://` 打开的离线单文件会根据已保存的服务器地址推导 `http(s)` 根地址；没有已保存地址时不生成链接。
- 页面初始化末尾 `autoJoinInvite()`：读取 `room` 参数、校验 4 位房间码、移除 URL 参数、填入输入框，300ms 后若仍在主菜单且空闲就自动 `joinRoom`。

### 1.4 全员倒下自动重启与主机迁移界面同步

- 服务器 tick 条件增加 `failed`：仍跳过 `clients.size === 0` 的房间。有人在线时，全员倒下后 `restartTimer = 2.4` 现在会被推进并触发当前层自动重启（此前失败阶段不更新，联机失败页只能手动重试或离开）。
- `syncHostControls()` 现在总是同步 `#restart-level-btn` 的 hidden / disabled / 文案；失败页重试、胜利页再来一局仍仅房主可见。
- `onRoomMessage` 记录旧房主；如果自己从非房主变为房主，弹出“原房主已离开，你现在是房主”。在 playing / dead / failed / victory 下都会调用 `syncHostControls()`，无需刷新。

### 1.5 帮助文案与版本

- 修正过时的 Level ! 操作指南：单格宽约 1160 m、4 m 宽的直廊（300 格）、八扇侧门（其中一扇红叉门，打开生成六只笑魇）、十只追击者 + 一只埋伏笑魇、整群追击者由一张整合全部实体的追逐画表现、终点是撤离电梯。删除“三格宽车道 / 路障 / 四扇侧门 / CC0 幽灵贴图”等 v1.13 旧描述。
- 帮助与大厅提示补充：邀请链接自动加入、全员倒下 2.4 秒自动重启、自动存档与重连、存档管理及“同一浏览器身份”的限制。
- `package.json` / `package-lock.json` 升至 `1.20.0`，档案卡 `PROTOTYPE v1.20.0`。

## 2. 验证

### 2.1 单元 / 协议测试

`node --test tests/*.test.js`：**64 / 64 通过**（原 61 项 + 3 项新增；日志 `docs/verification/unit-v1.20.0.log`）。

`tests/persistence.test.js` 现有 6 项：

1. 快照往返 + `remapPlayerId`；
2. 联机落盘 + 服务器重启后按 `playerKey` 恢复；
3. 离线期间换层 → 新层起点满状态复活并保留背包；
4. 存档管理：只对本浏览器可见、错误 key 看不到、游玩中的房间 `deleteSave` 返回 `SAVE_IN_USE`、无人在线后删除会同时移除 `rooms` 和磁盘文件；
5. 在线全灭自动重启同一层；
6. 同一存档在第二个页面继续时，旧连接收到 `sessionReplaced`，玩家槽位被接管而不是重复。

### 2.2 浏览器 E2E（最终构建）

**`scripts/e2e-save.mjs` 通过**（最终日志 `docs/verification/e2e-save-v1.20.0.log`，输出 `E2E_SAVE_OK`）。使用真实浏览器与真实 `createGameServer({persist:true, autosaveMs:300, 临时 saveDir})`：

- 房主建房，客人打开 `?room=CODE` 邀请链接自动加入（日志：`guest joined via invite link Q574`）；
- 修改服务端玩家状态后等待自动存档文件（10,745 B）；关闭两页，服务器停止并在同端口、同存档目录重启后，加载房间（`server restarted ... loaded room Q574`）；
- 房主用「继续联机」恢复（hp 61），客人通过「存档管理」弹窗看到玩家名单/2 名玩家/联机标记并点「继续」恢复（hp 88）；
- 在两个页面仍连接时关闭并重启服务器：两页进入 `reconnecting`、显示重连覆盖层，随后自动重连成功、id 改变、hp 保持 61 / 88（日志 `auto reconnect`）；
- 关闭房主页：客人立即成为房主，页面出现“你现在是房主”提示且「重启本层」按钮不再隐藏（日志 `host migrated to guest`）；
- 关闭客人页后房间挂起；房主重新打开页面，在「存档管理」中删除该存档（确认框自动接受），服务器房间与磁盘文件都消失；
- 单人存档刷新后恢复：hp 57、杏仁水 2、x -63.75。
- 截图（最终构建运行时生成）：`docs/screenshots/71-save-manager-v120.png`。

**`scripts/e2e-multiplayer.mjs` 通过**（`docs/verification/e2e-multiplayer-v1.20.0.log`，`E2E_MULTIPLAYER_OK`）：既有双人联机主流程（建房、加入、开始、物品、移动、谜题、过层、倒下、观战等）无回归。

**`scripts/e2e-single.mjs` 通过**（`docs/verification/e2e-single-v1.20.0.log`，`E2E_SINGLE_OK`）：既有单人流程无回归。

### 2.3 验证范围说明

- 本轮只做针对性回归：64 项单测 + 存档/联机/单人三项浏览器 E2E；**没有重跑 v1.18 的整套 E2E，也没有重跑 WebGL/Canvas 性能基准**。改动集中在存档协议、网络生命周期与界面，不涉及渲染管线。
- 未单独测试的场景：真实网络抖动（测试为关闭/重启服务器与浏览器环境）、后台标签页长时间隐藏时的重连、死亡观察者与失败房间的浏览器端恢复（数据层 v1.19 已覆盖）、201 个存档文件的启动裁剪（逻辑已实现，未做 201 文件自动化测试）、`sessionReplaced` 的浏览器端提示（协议层已测试）。
- 重连的“12 秒静默断线检测”依赖页面可见；页面隐藏时浏览器定时器节流，不保证 12 秒内触发。

## 3. 构建与部署

- `npm run build` 成功（最终产物，日志 `docs/verification/build-v1.20.0.log`）：
  - `dist/index.html` **1,129,864 B**（build-single 记 1103.4 kB）；
  - `play.html` / `后室回声_双击即玩.html` **11,826,895 B**（11549.7 kB），内嵌 Level ! 曲目；
  - Level ! MP3 仍为 **8,022,779 B** 的独立缓存资源、按需加载；
  - `dist` 包含 `PROTOTYPE<br />v1.20.0`、`saves-btn`、`reconnect-overlay`、`copy-invite-btn`。
- 上线前 `/api/health`：`{"ok":true,"name":"backrooms-echo","rooms":0,"players":0,"uptimeSeconds":2357}`，没有活跃房间；旧监听进程 pid **20880**（`node.exe server/index.js`）停止，`scripts/ensure-game-server.ps1` 启动 pid **12732**。
- 重启后 `/api/health`：`{"ok":true,"name":"backrooms-echo","rooms":2,"players":0,"uptimeSeconds":2}`；`rooms:2` 是启动时从 `saves/` 载入的 **2 个无人游玩的续玩房间**，不是正在进行的对局。测试 E2E 使用临时存档目录，没有写入线上 `saves/`。
- 公网 `GET https://desktop-78mme3q.tail8be3c9.ts.net/`：HTTP 200，Content-Length **1,129,864**，包含 `PROTOTYPE v1.20.0`、`saves-btn`、`reconnect-overlay`、`copy-invite-btn`；公网 `/api/health` 同步返回同一服务状态。详见 `docs/verification/public-page-v1.20.0.log`。
- 本次重启在有 2 个磁盘续玩存档、0 个在线玩家时进行；这些存档使用兼容的 version 1 格式，被保留并重新加载。

## 4. 使用方式与已知限制

- **存档管理**：主菜单「存档管理」。联机存档只有参与过的同一浏览器身份可见；继续会直接进入游戏或等待房主/全员就绪。删除不可恢复。
- **身份机制**：仍是浏览器本地生成的 `playerKey`（`localStorage['backrooms.playerKey.v1']`），没有账号、云同步、二维码认领或跨设备恢复。换电脑、换浏览器、清站点数据后无法认领；这是本轮评估后的明确边界，而不是疏漏。
- **存档加密与隐私**：`saves/*.json` 是未加密的明文游戏状态，含房间码、玩家名和本地身份令牌；不要提交、外传或放在公开目录。`playerKey` 相当于认领凭证。
- **留存上限**：服务器启动时最多保留最近 200 个存档文件；运行期间不主动按数量删除，超过后在下次启动裁剪。没有按天数清理。
- **存档时机**：每 2 秒及关键事件保存；服务器崩溃可能丢失最近不到 2 秒的非关键进度。写盘采用同目录 `.tmp` + rename 的原子替换（同步、未额外 fsync）。
- **重连范围**：仅联机 `playing` 画面自动重连；大厅、死亡观察、失败/胜利结算断线回主菜单但保留进度。最多 6 次、约 14 秒退避，加上每次 5+5 秒超时；网络长期不可用时会较快结束并提示。
- **单进程限制**：同一存档只由一个服务器进程/实例持有，不支持多实例共享或实例间迁移；无状态平台必须为 `saves/` 挂载持久卷。
- **死亡/失败恢复**：数据层保存并可补发 `death` / `failed`，本轮未新增浏览器端断言。
- **旧版本房间**：v1.20.0 重启前在线房间数为 0；磁盘上已有的 v1.19 存档可继续使用，快照版本未变。

## 5. 主要改动文件

- `server/app.js`：`MAX_SAVE_FILES` / 启动裁剪、`lastSavedAt`、`saveEntryPlayers` / `accessibleSaves`、`listSaves` / `deleteSave` 协议、`SAVE_IN_USE` / `SAVE_NOT_FOUND`、`sessionReplaced`、失败阶段 tick。
- `src/main.js`：存档管理弹窗与列表渲染、临时 `RemoteSession`、`forgetLastOnlineRoom`、邀请链接与 `autoJoinInvite`、自动重连全套状态机、静默断线检测、主机提示与 `syncHostControls`、`sessionReplaced` 处理。
- `index.html` / `src/styles.css`：存档管理弹窗、顶栏「存档管理」、邀请链接按钮、重连覆盖层、相关样式；帮助文案修正与补充。
- `scripts/e2e-save.mjs`：扩展为最终综合回归（邀请链接、存档管理、服务器重启重连、房主转移、删除、单人恢复）；截图输出。
- `scripts/test-server.mjs`：支持 `E2E_STATIC_DIR` 覆盖静态目录（开发期测试用）。
- `tests/persistence.test.js`：新增 3 项（存档管理协议、全灭自动重启、同身份接管）并修正测试客户端消息队列。
- `package.json` / `package-lock.json` / `index.html`：版本 1.20.0。
- 文档：`README.md`、`docs/DEPLOY_PUBLIC.md`、本报告、`docs/verification/*-v1.20.0.log`、`docs/screenshots/71-save-manager-v120.png`。
