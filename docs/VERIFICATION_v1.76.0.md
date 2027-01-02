# v1.76.0 验证记录（新增 Floor 4 中转层与 Level 1 ↔ Hub 往返流程）

日期：2027-01-02（Asia/Shanghai）

## 1. 参考与现状

- [Escape the Backrooms Habitable Zone walkthrough](https://escapethebackrooms.wiki/levels/escape-the-backrooms-habitable-zone) 与 [Garage walkthrough](https://escapethebackrooms.wiki/levels/escape-the-backrooms-garage)：Level 1 的 Floor 4 是小型混凝土区域，左侧有通往 The Hub 的门，闸门需在 Hub 用 M.E.G. 电脑运行 Gate.exe 后回到 Floor 4 解锁，再穿过 Smiler 区域到 Level 2。
- 此前 v1.75 的主线是 `Level 1 → Hub → Level 2`；v1.74 的绿色门禁拨片被放在 Hub 隧道里。这版补上真正的 Floor 4 地图/门/闸门，并把绿色拨片移回 Floor 4。
- 参考视频：B 站 `BV1F2496RE2n` P2（Level 1）与桌面 L1 抽帧显示 Hub 的楼层通路和 Gate.exe；本版不改 Gate.exe 终端界面本身。

## 2. 改动

### 2.1 新关卡 Floor 4（索引 31）

- `shared/config.js`：
  - 新增 `LEVELS[31]`：`displayIndex:'1F4'`、名称“停车库四层”、`subtitle:'LEVEL 1 · FLOOR 4'`、`theme:'power'`、`layout:'floor4'`、`mapSize:31`；
  - 任务 `[{ type:'huboverride', count:1 }]`；出口名“Level 2 闸门”；配置一只 Smiler、基本补给；
  - Hub tasks 恢复为 6 个（3 终端、POWER MANAGER、电脑、Gate.exe）；绿色 `huboverride` 现在只在 Floor 4。
  - Hub 描述改为 Gate.exe 后“乘出口回到 Floor 4，按绿色拨片”；`TASK_INFO.huboverride` 改为 “Floor 4 门禁拨片”。
- `shared/mapgen.js`：
  - 新增 `makeFloor4Meta` / `carveFloor4`：31×31 的混凝土开放层，中央 `x=15,z=5..25` 隔墙，唯一一扇真实的 The Hub 门在 `(15,15)`；门后一格 `(16,15)` 是通往 Hub 的跨层传送格；Level 2 闸门/出口固定在 `(29,29)`；
  - 新任务 `huboverride` 位于 `(29,27)`（出口内侧、可挂墙）；
  - 新真实侧门 `floor4-hub-door`：门格 `(15,15)`，`kind:'floor4Hub'`，初始关闭，按 E 打开；门格是 Portal 入口，`floor4-hub` 目标 `targetLevel:22`，走正常的 Hub 起始点；
  - Floor 4 出口强制在 `(29,29)`，不随机漂移。
- `shared/room.js`：
  - 新增运行期持久字段 `hubGateCompleted`，`start()` 重置，`_completeTask` 在 `hubgate` 完成时设 true，跨 Hub/Floor 4 保留，并写入 `ROOM_FIELDS` 存档；
  - `_taskLockReason` 的 `huboverride` 改为检查 `hubGateCompleted`，提示“先去 The Hub 运行 Gate.exe，才能按下 Floor 4 门禁拨片”；
  - `_advanceLevel` 主线分支：Level 1 → 31；Hub（Gate 已完成）→ 31；Floor 4 → Level 2。静态 `nextMainLevelIndex`/`MAIN_LEVEL_INDICES` 不变，Floor 4 是第 32 个关卡的数据但作为 1 的中转层，不在 28 个主线章节列表里计数。
  - Hub Gate.exe 完成后不再把出口直接送到 Level 2；玩家必须回 Floor 4 解锁闸门。
- `src/voxel3d.js`：现有 `huboverride` 绿色墙装模型现在在 Floor 4 出口内侧；Hub 隧道不再有该拨片。
- 旧 v1.74 的 Hub 拨片代码/测试被迁移到 Floor 4；Hub 任务数回到 6，`tests/hub.test.js` 已同步。

### 2.2 测试与 e2e

- `tests/floor4.test.js`（新增 3 条）：
  1. Level 31 配置/地图：31×31、Hub 门 `(15,15)`、传送格 `(16,15)`、出口 `(29,29)`、拨片任务 `(29,27)`、Portal 目标 Hub；
  2. 初始拨片锁定；打开真实 Hub 门并走进传送格后进入 Hub；Gate 完成后重新加载 Floor 4 时拨片解锁，按 E 后 `powered=true`；
  3. `_advanceLevel` 的路由序列是 `L1 → F4 → Hub → F4 → L2`（用原 `_loadLevel` 的 stub 验证目标）。
- `tests/room.test.js` 的完整合作通关测试改为动态路线 `[1,31,22,31,2,...]`，首次 Floor 4 通过 Portal 进 Hub，Gate 完成后再回 Floor 4 完成拨片。
- `tests/puzzles.test.js`：LEVELS 数量 31 → 32，主题/名称列表新增 Floor 4。
- `scripts/e2e-single.mjs`：
  - 主线顺序加 31 两次：`[0,1,31,22,31,2,...]`；
  - 首次 Floor 4 真实打开 `floor4-hub-door`、等门打开、走到 door 后的 Portal 格进入 Hub；第二次 Floor 4 正常解 `huboverride` 后出口到 Level 2；
  - 日志含 `Floor 4 hub door entered The Hub`、`entered 停车库四层 level` 两次、`completed direct task huboverride`、`E2E_SINGLE_OK`。
- `scripts/e2e-multiplayer.mjs`：为保持复活/观战回归聚焦，Floor 4→Hub 的 Portal 跳转由服务端驱动（实际 Hub 门/门格已在单机 e2e 验证）；Hub Gate 后回 Floor 4、完成 `huboverride`、再进 Level 2；`E2E_MULTIPLAYER_OK`。

## 3. 验证

- 单元测试：**133/133**（`docs/verification/unit-v1.76.0.log`）。
- 单机 e2e：`E2E_SINGLE_OK`（`docs/verification/e2e-single-v1.76.0.log`）。
- 联机 e2e：`E2E_MULTIPLAYER_OK`（`docs/verification/e2e-multiplayer-v1.76.0.log`）。
- 构建：
  - `dist/index.html` **1,435,060 B**；
  - `play.html` / `后室回声_双击即玩.html` 各 **12,132,091 B**（`docs/verification/build-v1.76.0.log`）。
- 部署：
  - 旧 pid 20940 → 新 pid **16680**；
  - 公网 HTTP 200，页面 **1,373,251** 字符，含 `v1.76.0`、`v1.76 Floor 4 中转层`（`docs/verification/public-page-v1.76.0.log`）。
- 截图：`docs/screenshots/180-floor4-arrival-v176.png`（真实到达 Floor 4 的第一人称画面，HUD 显示 LEVEL 1F4）。
- 测试 harness 仍使用页面内虚拟 Pointer Lock，不抢真实鼠标。

## 4. 诚实边界

- Floor 4 是自制的 31×31 混凝土开放层加一道隔墙，不是官方完整 Floor 4 逐格地图；Hub 门后走 Portal 到 Hub 的正常起点，没有做官方门坐标/到达动画或完整 Hub 走廊。
- Hub 返回 Floor 4 后出生在该层普通起点，不是官方精确出口；闸门是普通 Exit door，没有独立闸门模型/抬起动画。
- `huboverride` 仍是直接 E 的墙上拨片；没有机械拉杆/闸门联动动画或音效。Level 1 的其它 Floor 4/Smiler 细节仍简化。
- `MAIN_LEVEL_INDICES`/`MAIN_LEVELS` 保持 28 个主线章节，Floor 4 不在 HUD 的 `/28` 计数里（HUD 索引显示 1F4）；这是为尽量不破坏既有章节编号而做的折中。
- 其它层、官方全流程与实体仍未完整覆盖，goal 保持 active。
