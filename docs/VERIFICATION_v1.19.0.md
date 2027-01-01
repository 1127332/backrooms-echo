# v1.19.0 验证报告：自动存档与继续游戏

日期：2027-01-01  
版本：`1.19.0`  
需求：联机玩时增加自动存档。范围为联机完整房间 + 单人存档，自动保存，并已在当前 8787 服务启用。

## 1. 实现摘要

### 联机自动存档（服务器磁盘）

- 新增 `shared/room-save.js`：`serializeRoom / restoreRoom / remapPlayerId / isRoomSave`。保存整张房间快照，而不是只保存层号；包含 `map`（网格、物品、任务、侧门、障碍、出生点、种子）、`level / phase / elapsed / hostId`、`items / tasks / objectives`、`sideDoors`、`slides / slideVotes`、`monsters`（位置、模式、路径、Level ! 标记等）、玩家（id、name、resumeKey、位置/朝向、HP/理智/电量、存活、背包、保护时间、冷却等）、`floorFallLevelBangCount`、`returnMainLevel` 等。
- 服务器（`server/app.js`）在 `persist: true` 时（`server/index.js` 默认启用）：
  - 每 `autosaveMs`（默认 2000 ms）对仍有人连接的进行中房间写盘；
  - 在 `level` 切换、拾取、开容器、解谜、开侧门、滑梯/掉层、`failed` 等事件时立即写盘；
  - 在玩家离开/断线时立即写盘并保存其续玩槽位；
  - 服务关闭时再写一次；
  - 存档目录默认 `backrooms-echo/saves/`，每个房间一个 `<房间码>.json`；采用 `.tmp` 写入再 rename 的原子替换。
- 玩家离开/断线时用新的 `Room.detachPlayer()` 把玩家从实时模拟中移出，但房间仍保留（`phase` 不变），其完整玩家状态存入 `reservedPlayers`。没有在线玩家的房间会暂停：tick 循环跳过 `clients.size === 0` 的房间，避免离开期间实体继续追/计时继续走。
- 恢复：每个浏览器在 `localStorage['backrooms.playerKey.v1']` 有本地身份；接上服务器的 `join` 请求带上 `playerKey`。服务器在 `playing/failed` 房间中查找同 key 的在线或离线槽位，找到即恢复，重映射旧玩家 id 到新 WebSocket id（hostId、怪物目标、物品 `takenBy`、任务 `doneBy`、滑梯票、entry 的 by 等）。房间所有玩家都离开后，服务器重启会自动从 `saves/` 载入房间，等原浏览器回来。
- 恢复时只给回来的客户端补发当前 `level`（当前层、地图、物品、任务、怪物、目标、计时、出生点），不重置其他在线玩家。若回来的是死亡观察者，会补发 `death` 事件（带 `resumed` 标记，不重播击杀镜头）；失败房间会补发 `failed` 事件。
- 原房主离线时，第一个恢复的人成为房主（房间无 `hostId` 时设置为当前连接）。
- 玩家 id 增加了每进程随机前缀（`p<tag>_<n>`），避免服务器重启后新 id 与磁盘里的旧 id 冲突。
- **离线期间换层**：每个续玩槽记录离开时的层号（`savedLevel`）。如果队友离线期间房间推进到了新层，他回来时不会使用旧地图坐标，而是在新层起点满状态复活（满血/理智/电量、保留背包），与当前在线玩家的换层规则一致；若层没变则精确恢复原位置。

### 单人自动存档（浏览器 localStorage）

- `LocalSession` 增加 `{ savedRoom }` 构造：由 `restoreRoom` 重建 Room，直接排队当前 `level`、快照、`you` 消息，不重新从关卡起点开始。
- 主菜单新增两个按钮：`继续联机 · 房间 XXXX`（有 `backrooms.lastOnlineRoom.v1` 时显示）和 `继续单人 · Lx`（有单人存档时显示）。HTML 位置在地面页的加入房间表单下方，CSS 为 `.continue-btn`。
- 单人每 3 秒自动保存；`level`、拾取、开容器、解谜、侧门、滑梯、掉层、`failed` 等事件后约 0.65 秒内保存（事件 dirty 标记 + 防抖）；`beforeunload` / `pagehide` 立即保存。存档键为 `backrooms.soloSave.v1`，格式与联机房间相同。过关（`won`）会清除单人存档；再次点击“开始单人探索”会覆盖旧存档。
- 实测最大存档体积：Level !（300×300 地图）约 **197 KB**，L13（39×39）约 **16 KB**，远小于常见 localStorage 配额。
- 单人继续按钮读取已保存快照并校验格式；损坏的存档会保留原文件并给出提示，不会崩溃。

### 接入 / 排除

- `.gitignore`、`.dockerignore`、`scripts/package-release.py` 均加入 `saves`，存档不会进入 Git、Docker 镜像或交付 ZIP。
- `scripts/test-server.mjs` 支持透传选项；现有 E2E 服务器默认仍为 `persist: false`，不会在测试时污染真实 `saves/`。

## 2. 验证

### 2.1 单元 / 协议测试

`node --test tests/*.test.js`：**61 / 61 通过**（原 58 项 + 3 项新增；日志 `docs/verification/unit-v1.19.0.log`）。

新增 `tests/persistence.test.js`：

- **房间快照往返**：两名玩家、L0、打开/拿走一个容器物品、修改血量与位置、标记怪物目标、任务完成人、滑梯票、掉层计数；经 `JSON.stringify(JSON.parse(...))` 后用 `restoreRoom` 恢复，断言阶段/层/玩家/背包/物品/地图网格/怪物/计数一致；再验证 `remapPlayerId` 更新 hostId、怪物 targetId、物品 takenBy、任务 doneBy、滑梯票等引用。
- **联机落盘 + 服务器重启恢复**：使用真实 WebSocket 与启用持久化的 `createGameServer({ persist: true, saveDir: 临时目录 })`：创建/加入/开始，修改房主血量/位置/背包和容器物品，等待自动保存文件出现；断开双方，确认房间仍保留且有两个续玩槽位，保存文件存在；关闭服务器（写盘），在同一端口用同一 `saveDir` 新建服务器；确认房间已加载，再用相同 `playerKey` 重新加入房主和客人：`welcome.resumed=true`，`level` 中物品仍为已拿，玩家 HP/位置/背包保持，旧连接 id 被替换，房主为第一个恢复者。
- **离线期间换层**：房主离线并被存入续玩槽，其余人推进到下一层；房主用原 key 回来后，房间层数已变，新位置为新层起点、HP/理智回满并复活、背包保留，`savedLevel` 更新。

### 2.2 浏览器 E2E

**`scripts/e2e-save.mjs` 通过**（最终通过日志 `docs/verification/e2e-save-v1.19.0.log`）。使用真实浏览器和真实 `createGameServer({ persist: true })`：

- 联机：两个独立浏览器上下文用 UI 创建/加入房间并由房主开始；在服务端设房主 HP 61 / 背包杏仁水 2、客人 HP 88 / 绷带 1。等待自动保存文件（默认 300 ms 间隔，测试值）出现并读到 HP 数据；关闭两个页面后确认两个玩家都成为续玩槽；关闭服务器，并在相同端口、相同存档目录重新启动；新页面打开后 `继续联机` 按钮可见，房主点击后 HP/背包/位置恢复（新 id）；客人点击后 HP/背包恢复，房间两人都在、hostId 为恢复后的房主。
- 单人：开始探索，修改 HP 57 / 背包杏仁水 2 / 位置 +0.25 m，触发 dirty 后等待 localStorage 出现保存；刷新页面，`继续单人 · L0` 按钮可见；点击后进入游戏，HP 57、杏仁水 2、位置保持。
- 本轮实测日志：联机存档文件约 11 KB；房主恢复为 `hp=61`、客人 `hp=88`、单人恢复 `hp=57, inv=2, x=-63.75`。一次中间运行在关闭两个页面后等待续玩槽时超时（当时测试等待为 4 秒），同一代码重跑通过；等待阈值随后放宽到 10 秒，产品逻辑未因此改动。

**`scripts/e2e-multiplayer.mjs` 通过**（日志 `docs/verification/e2e-multiplayer-v1.19.0.log`）：现有双人联机主流程（建房、加入、开始、物品、移动、谜题、过层、倒下、观战等）在存档改动后无回归。

### 2.3 验证范围说明

按“用最少算力”的要求，本次只重跑了存档相关测试和双人联机回归，**没有重跑 v1.18 的整套 12 项 E2E，也没有重跑 WebGL/Canvas 性能基准**。存档改动不涉及渲染性能。上一版 v1.18.0 的完整记录仍在 `docs/VERIFICATION_v1.18.0.md`。

## 3. 构建与当前部署

- `npm run build`（v1.19.0，含新按钮与存档逻辑）成功：web `dist/index.html` **1,111,764 B**（build-single 记 1085.7 kB）；离线单文件 `play.html` / `后室回声_双击即玩.html` **11,808,795 B**（11532.0 kB）；MP3 仍为 8,022,779 B 的懒加载资源。
- 当前 8787 服务重启后监听 pid **20880**（旧 v1.18.0 服务 pid 4964；首次 v1.19.0 部署 pid 20476，随后为加载离线换层修正再重启一次），`/api/health` 返回 `{"ok":true,"rooms":0,"players":0}`；启动时已创建 `saves/` 目录，确认 `persist` 生效。两次重启前 `rooms` 均为 0。
- 公网 `GET https://desktop-78mme3q.tail8be3c9.ts.net/`：HTTP 200，Content-Length **1,111,764**，包含 `PROTOTYPE v1.19.0` 和 `continue-online-btn` 标记。具体记录见 `docs/verification/public-page-v1.19.0.log`。
- 本次没有在有活跃房间时重启；重启前 `/api/health` 的 `rooms` 为 0。

## 4. 使用方式与已知限制

- **联机继续**：玩家关闭后有存档的联机房间（`playing` 或 `failed`）时，页面会保留房间码和浏览器身份；刷新后点「继续联机 · 房间 XXXX」即可。也可以手动输入原房间码，服务器同样按 `playerKey` 认领。
- **同一浏览器**：身份保存在 localStorage；换电脑、换浏览器或清除站点数据后不能认领原角色（会得到“房已开始，暂时无法加入”）。目前没有账号/云同步。
- **服务器端存档**：`saves/` 是普通 JSON 文件，不加密；删除对应文件会删除该房间存档。当前没有自动清理/数量上限，可手动删除旧的 `saves/*.json`。容器/Render/Railway 等部署需要持久卷。
- **房间暂停**：没有任何客户端的房间不推进模拟。若有人在线继续，其他离线玩家保持离线槽位，等他们用同一浏览器回来。
- **死亡/失败恢复**：数据层已保存并支持补发恢复消息；本轮浏览器 E2E 只覆盖了存活玩家的恢复。死亡观察者、失败房间的 UI 恢复未单独在浏览器中验证（服务器/单元测试覆盖了状态持久化和字段重映射）。
- **旧版本正在进行的房间**：v1.18.0 进程没有存档逻辑，升级重启时旧进程内的房间不会落盘；当前部署时没有活跃房间（已确认）。
- 当前线上服务使用新的 v1.19.0 客户端；刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.19.0`。

## 5. 主要改动文件

- `shared/room-save.js`（新）
- `shared/room.js`：`detachPlayer`、`_buildLevelMessage`、`addPlayer(..., resumeKey)`
- `server/app.js`：`persist/saveDir/autosaveMs`、磁盘读写、恢复、续玩槽、自动保存、暂停无客户端房间、每进程随机连接 id、`savedLevel` 及离线期间换层后的新层起点/满状态恢复
- `server/index.js`：启用 `persist: true`
- `src/net.js`：`getOrCreatePlayerKey`、`LocalSession({ savedRoom })`
- `src/main.js`：继续按钮、单机自动保存/恢复、联机 playerKey/最近房间、resumed death 不发击杀镜头
- `index.html` / `src/styles.css`：继续联机/单人按钮与样式
- `scripts/test-server.mjs`、`scripts/e2e-save.mjs`
- `tests/persistence.test.js`
- `.gitignore` / `.dockerignore` / `scripts/package-release.py`：排除 `saves/`
- 文档：`README.md`、`docs/DEPLOY_PUBLIC.md`、本报告
