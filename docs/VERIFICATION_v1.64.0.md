# v1.64.0 验证记录（Level 0 平衡区改为参考梁格）

日期：2027-01-02（Asia/Shanghai）

v1.63 已把平衡陷阱从弹窗改成房间，但只做了一条独梁；桌面 L0 第二张抽帧显示官方平衡区是**横梁网格 + 方孔**。本版只把该房间的梁/坑布局改成梁格，保留 v1.63 的 Q/E 倾斜、踩空/失衡回入口、到对岸自动完成，不新增玩法。

## 1. 改动

- `shared/mapgen.js` `carveLobby0Extras`：
  - `balanceRoom` 新增 `beamCells`：在 9×9 房间 `x=3..11,z=20..28` 中，横梁位于 `(x-3)%2===0 || (z-20)%2===0` 的格；共 **65 个梁格**，其余 **16 格**（两个偏移都为奇数）是方孔坑。
  - `balanceRoom` 其余字段（`beamX:7, entryZ:19, goalZ:28, startCell:{x:7,z:19}`）不变，pitfalls 任务仍在 `(7,28)`。
- `shared/room.js` `_updateBalanceRoom(dt)`：站上梁的判定从 `cell.x === beamX` 改为查询 `beamCells`（没有 `beamCells` 的旧图回退到单体 `beamX`）。踩到方孔仍送回入口 `(7,19)`；Q/E 仍为 `tilt ∓0.55`；倾斜漂移/失衡/到终点自动完成的逻辑不变。
- `src/voxel3d.js` `_addBalanceRoom`：暗色坑底上不再只有一条长梁/护栏，而是按 `beamCells` 逐格生成 65 块横梁（每块约 0.94 格宽），方孔保持暗坑；纯视觉覆层，判定仍在 Room。
- 测试 `tests/balance-room.test.js` 更新：
  - 断言梁格数为 65、16 个坑格；
  - 断言 `(4,21)` 是坑格、`(7,21)` 是梁格；
  - 踩空测试从 `x=8,z=20`（现在该格是梁）改为 `x=4,z=21`（真正方孔）；
  - 沿梁走到对岸、Q/E、失衡重置测试保持通过。
- v1.63 的梯子视觉、Level 2 直管道、红室塌落地板纠错均保留。

## 2. 验证

- 单元测试 **128/128** 通过（`docs/verification/unit-v1.64.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `captured physical Level 0 balance room`、`completed direct task pitfalls`、`管道梦 cleared`）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`；日志含 `host balance room crossing synced to guest`、`host revived in poolrooms level`）。
- 截图：`docs/screenshots/170-l0-balance-grid-v164.png`（暗坑上 9×9 梁格/方孔；HUD 仍显示“通过平衡陷阱 0/1”）。
- 构建：`dist/index.html` **1,380,807 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,077,838 B**；外部 JS/CSS 引用 0。
- 部署：旧 pid 26472 → 新 pid **24732**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,323,469** 字符，含 `v1.64.0`、`v1.64 Level 0 平衡区梁格`。

## 3. 诚实边界

- 梁格是固定奇偶规律（65 梁格/16 坑格），不是官方房间的逐格复刻；方孔大小/梁宽/房间尺寸/护栏/材质仍是简化版。
- Q/E 仍是简化倾斜物理（0.58/秒漂移、2.2 秒方向翻转），不是官方精确的六段/按键序列；梁格只是把可走区域改为房间网格。
- 2D 低配 fallback 未加梁格覆层；WebGL 覆层不改变碰撞，Room 的 `beamCells` 判定才决定是否掉坑。
- v1.63 的其它诚实边界不变：梯子无独立动画/音效；Level 2 仍是两格宽直管道，无完整黑暗段/手电拾取；红室塌落点固定一处；L0 全层/其它层/阶段 C–E/全流程仍未完成。
- 本轮修改随后提交并推送到 GitHub `main`。
