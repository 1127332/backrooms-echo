# v1.74.0 验证记录（The Hub 绿色门禁拨片）

日期：2027-01-02（Asia/Shanghai）

桌面 Level 1 第二张抽帧（`docs/reference/l1-sheet-02.jpg` 左下列）在 Gate.exe 之后还显示一个**绿色门锁/拨片**，字幕是“我们按一下打开这个门锁”。v1.73 的 `hubgate` 在 Gate.exe 完成后就直接通电，缺这一步实体拨片。本版把 Hub 的最终开门拆成：Gate.exe 运行成功 → 到隧道东墙按下绿色拨片 → 出口通电。

## 1. 改动

- `shared/config.js`：
  - Hub `tasks` 在 `hubgate` 后新增 `{ type:'huboverride', count:1 }`；Hub 总任务 6 → **7**，顺序仍为 3 终端 → POWER MANAGER → 口令电脑 → Gate.exe → 绿色门禁拨片；
  - Hub 描述更新为 Gate.exe 后到隧道东墙按绿色拨片；
  - 新增 `TASK_INFO.huboverride`：名称“前哨门禁拨片”、动词“按下绿色拨片”、墙挂 `mountY:1.05`、无谜题直接 E。
- `shared/mapgen.js`：
  - Hub 新任务位置固定在 `(30,14)`，即公路隧道东端；相邻东墙为墙，任务自动挂墙，和 6 扇编号侧门/电脑/终端不重叠。
- `shared/room.js`：
  - `_taskLockReason` 新增 `huboverride`：`hubgate` 未完成时返回“先运行 Gate.exe，才能按下前哨门禁拨片”。
  - Gate.exe 完成后不再自动 `powered`：因为 Hub 仍有未完成任务，只有拨片也被按下才由 `_checkPower` 通电。
- `src/voxel3d.js`：
  - 新增 `huboverride` 墙上模型：深绿底板、亮绿拨片、发光指示与下方把手；与终端的 Gate.exe 屏幕区分。
- 测试：
  - `tests/hub.test.js`：任务数 7；地图任务数 7；新增拨片格位 `(30,14)`，无 puzzle；锁提示；Gate.exe 后 `powered=false`、拨片解锁；按 E 后 `tasks.done=7`、`powered=true`。
  - 现有 puzzles 测试仍通过；单测 **130/130**。
- e2e：
  - `e2e-single` 经过 Gate.exe 后自动顺序处理 `huboverride`，日志有 `opening puzzle terminal: huboverride · undefined`、`completed direct task huboverride`、`枢纽 cleared`；完整 `E2E_SINGLE_OK`。
  - `e2e-multiplayer` 回归通过（`E2E_MULTIPLAYER_OK`）。

## 2. 验证

- 单元测试：**130/130**（`docs/verification/unit-v1.74.0.log`）。
- 单机 e2e：`E2E_SINGLE_OK`（`docs/verification/e2e-single-v1.74.0.log`）；包含 Gate.exe 与拨片两步。
- 联机 e2e：`E2E_MULTIPLAYER_OK`（`docs/verification/e2e-multiplayer-v1.74.0.log`）。
- 构建：
  - `dist/index.html` **1,419,257 B**；
  - `play.html` / `后室回声_双击即玩.html` 各 **12,116,288 B**（`docs/verification/build-v1.74.0.log`）。
- 部署：
  - 旧 pid 14984 → 新 pid **11068**；
  - 公网 HTTP 200，页面 **1,357,963** 字符，含 `v1.74.0`、`v1.74 The Hub 绿色门禁拨片`（`docs/verification/public-page-v1.74.0.log`）。
- 测试 harness 仍使用页面内虚拟 Pointer Lock，不抢真实鼠标。
- 说明：v1.74 第一次单机 e2e 在 Level 5 某客房门处超时（与本轮 Hub 改动无关）；重跑 `E2E_SINGLE_OK`，日志保留第二次通过记录。

## 3. 诚实边界

- 这是 Hub 本地流程里的绿色墙上拨片，不是官方 Level 1 的 Floor 4 闸门，也没有实现 Floor 4 往返；Hub 的 Gate.exe → 拨片 → 灯光走廊仍是本项目简化链路。
- 拨片是直接 E 任务，视觉模型为本项目重画；没有按压动画、机械联动/音效。
- Hub 的“隧道”是简化隧道，绿色拨片贴在东墙 `(30,14)`；未做官方隧道全部细节与 Gate.exe 后回 Level 1 的部分。
- 其它层与全流程仍未完成，goal 保持 active。
