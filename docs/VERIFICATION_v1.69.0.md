# v1.69.0 验证记录（The Hub 统一 POWER MANAGER 五电闸面板）

日期：2027-01-02（Asia/Shanghai）

v1.68 把供电步骤拆成了 5 个独立 breaker 任务；参考第二张里其实是同一块 **POWER MANAGER** 屏幕上的 5 根竖向电闸。本版把它收束成 1 个 `hubpower` 任务 + `powergate` 谜题界面，流程不变：3 台终端 → POWER MANAGER → 电脑 → Gate.exe。

## 1. 改动

- `shared/config.js`：
  - Hub `tasks` 的 `hubpower` 由 count 5 改为 **count 1**；Hub 总任务为 3+1+1+1=**6**；
  - `TASK_INFO.hubpower` 改 action `在 POWER MANAGER 合上五个配电闸`、detail 同步；`puzzle: 'powergate'`。
- `shared/mapgen.js`：Hub 的 hubpower 任务格从 `(21..25,5)` 改为单个 `(23,5)`（基地南墙内侧）；其它终端/电脑/Gate 格位不变。
- `shared/puzzles.js`：
  - 新增 `createPowerGate()`：`{type:'powergate', levers:[0,0,0,0,0], target:[1,1,1,1,1], count:5}`；
  - 注册 `powergate`；`expectedAnswer` 返回 target；`checkPuzzle` 要求长度 5 且每一项都等于 target（全扳上）。
- `src/puzzle-ui.js`：
  - 新增 `_render_powergate()`：标题 `POWER MANAGER`、进度条、5 根 `power-lever` 电闸按钮；
  - `_togglePowerLever()` 逐根切换上下，`_updatePowerGate()` 更新进度条/状态；5 根全上时 `_complete([1,1,1,1,1])`；
  - META 新增 `powergate` 专用标题“恢复前哨基地供电”。
- `src/styles.css`：新增 `.powergate/.powergate-bar/.power-levers/.power-lever` 等样式。
- `scripts/e2e-single.mjs`：
  - `drivePuzzle` 新增 `powergate` 分支：依次点击 5 根 `.power-lever`；
  - Hub 的 powergate 任务单独用 `puzzle-hub-powergate` 截图，matchcolumns 仍用 `puzzle-hub-matchcolumns`，密码电脑仍用 `puzzle-hub-terminal`。
- 测试：
  - `tests/hub.test.js`：Hub 配置 tasks 的 hubpower=1、总任务 6、格位 `(23,5)`、puzzle.type=`powergate`；终端后电脑仍锁且 lockReason `先合上前哨基地配电闸（0/1）`；用 `expectedAnswer(powergate)` 解开后电脑解锁；最终 tasks.done=6。
  - `tests/puzzles.test.js`：PUZZLE_TYPES 增 `powergate`，并断言 `[1,1,1,1,0]` 被拒。
  - 全量单测 **130/130**。

## 2. 验证

- 单元测试 **130/130** 通过（`docs/verification/unit-v1.69.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 3 次 `solved puzzle matchcolumns`、`opening puzzle terminal: hubpower · powergate`、`screenshot puzzle-hub-powergate`、`solved puzzle powergate`、`枢纽 cleared`）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`）。
- 截图：`docs/screenshots/173-hub-powergate-v169.png`（专用标题、POWER MANAGER 进度条、5 根竖向电闸，初始 0/5）。
- 构建：`dist/index.html` **1,391,025 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,088,056 B**；外部 JS/CSS 引用 0。
- 部署：旧 pid 14180 → 新 pid **20252**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,332,005** 字符，含 `v1.69.0`、`v1.69 The Hub POWER MANAGER`。

## 3. 诚实边界

- POWER MANAGER 是谜题弹窗内的 5 根简化竖杆 + 进度条，未做参考里精确的电源百分比数字、红色/绿色供电灯、合闸后的 Hub 灯光变化或独立 3D 面板模型；物理世界仍用 breaker 墙面模型作为交互点。
- 三台终端仍是 v1.67 的四符号/四列简化版；电脑口令、Gate.exe 未改。没有参考里的完整 Hub 基地机房/电梯动画。
- Level 1 白色房间群/Hub 隧道、其它层与阶段 C–E 仍未完成；全流程远未完成。
- 本轮修改随后提交并推送到 GitHub `main`。
