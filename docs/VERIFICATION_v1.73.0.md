# v1.73.0 验证记录（The Hub 的 Gate.exe 终端窗口）

日期：2027-01-02（Asia/Shanghai）

桌面 Level 1 第二张抽帧（`docs/reference/l1-sheet-02.jpg`）显示：M.E.G. 终端登录后，画面出现一个老式 Windows 风格的 `Gate.exe` 窗口，旁边字幕是“我们运行一下”。此前本工程里的 `hubgate` 只要按 E 就直接完成，没有这层终端界面。本版把它改成真实可点击的 Gate.exe 窗口。

## 1. 改动

- `shared/puzzles.js`：
  - 新增 `createGateExe()`：`{type:'gateexe', file:'Gate.exe', target:true}`；
  - 注册 `gateexe` 谜题类型；`expectedAnswer` 返回 `true`；`checkPuzzle` 只接受布尔 `true`（`false`、字符串等被拒）；
  - `PUZZLE_TYPES` 因此新增一种机制（顺序在 `powergate` 后、`password` 前）。
- `shared/config.js`：
  - `TASK_INFO.hubgate.puzzle` 从 `null` 改为 `'gateexe'`；
  - 任务链、任务数量、Hub 位置和 `hubgate` 锁定条件都不变：3 终端 → POWER MANAGER → M.E.G. 电脑口令 `itheardyou` → Gate.exe。
- `src/puzzle-ui.js`：
  - 新增 `gateexe` META（`THE HUB / GATE.EXE`、标题“运行 Gate.exe”）；
  - 新增 `_render_gateexe()`：标题栏、`Gate.exe` 文件图标、文件信息、覆盖说明、进度条、运行按钮、状态行；
  - 新增 `_runGateExe()`：点击后按钮禁用，进度以约 160ms/步走到 100%，完成进度后提交 `true`；
  - `markSolved()` 对 `gateexe` 显示“Gate.exe 执行完成 · 闸门控制已覆盖”。
- `src/styles.css`：
  - 新增 `.gateexe-screen / .gateexe-titlebar / .gateexe-window / .gateexe-progress / .gateexe-run` 等旧 Windows/CRT 风格样式；
  - 按钮与进度标签上下独立成行，避免覆盖点击区域（e2e 已实测点击成功后跑完）。
- 测试与 e2e：
  - `tests/puzzles.test.js`：`PUZZLE_TYPES` 增加 `gateexe`，并验证 `false` / 字符串不是有效答案；
  - `tests/hub.test.js`：`hubgate.puzzle.type` 为 `gateexe`；直接按 E 不再完成；错误答案拒绝；`expectedAnswer(gate.puzzle)`（true）才完成；仍然只有全链完成后 `powered=true`；
  - `scripts/e2e-single.mjs`：新增 `gateexe` 驱动分支，点击真实 `.gateexe-run`；新增专用截图名 `puzzle-hub-gateexe`；`puzzleShots[22]` 的匹配/电闸截图逻辑不变。

## 2. 验证

- 单元测试：**130/130**（`docs/verification/unit-v1.73.0.log`）。
- 单机 e2e：`E2E_SINGLE_OK`（`docs/verification/e2e-single-v1.73.0.log`），实际日志包含：
  - `screenshot puzzle-hub-gateexe`；
  - `solved puzzle gateexe`；
  - `枢纽 cleared`。
- 联机 e2e：`E2E_MULTIPLAYER_OK`（`docs/verification/e2e-multiplayer-v1.73.0.log`），仍包含 v1.71 放绳救援回归。
- 构建：
  - `dist/index.html` **1,418,204 B**；
  - `play.html` / `后室回声_双击即玩.html` 各 **12,115,235 B**（`docs/verification/build-v1.73.0.log`）。
- 部署：
  - 旧 pid 26048 → 新 pid **14984**；
  - 公网 HTTP 200，页面 **1,357,206** 字符，含 `v1.73.0`、`v1.73 The Hub Gate.exe 终端`（`docs/verification/public-page-v1.73.0.log`）。
- 截图：`docs/screenshots/178-hub-gateexe-v173.png`（真实 Gate.exe 窗口、进度条与运行按钮）。
- 测试 harness 仍使用页面内虚拟 Pointer Lock，不抢真实鼠标。

## 3. 诚实边界

- 这是一个绘图式/可点击的 Gate.exe 终端界面，不是实际可执行文件、真实 Windows 桌面或官方 CRT 逐像素复刻；图标、标题栏和窗口内容为本项目重画。
- Gate.exe 仍是 Hub 北墙上的独立 `hubgate` 任务，不是与 `hubcomputer` 登入界面同一台电脑上的文件图标；任务顺序与锁链保持现有实现。
- 本版没有实现 Level 1 的 Floor 4 往返、Hub 中继闸门或 Gate.exe 后回到 Level 1 翻闸的官方完整链路；其它缺失层与全流程仍未完成，goal 保持 active。
