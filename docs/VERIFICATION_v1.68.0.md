# v1.68.0 验证记录（The Hub 前哨配电闸：5 个开关）

日期：2027-01-02（Asia/Shanghai）

按桌面 Level 1 参考第二张（Hub 段）和 [The Hub Guide](https://escapethebackrooms.fandom.com/wiki/The_Hub_Guide) 的供电步骤：三台终端匹配后，进入前哨基地把配电箱的 **全部 5 个电闸** 扳上，才能用 M.E.G. 电脑。之前 Hub 只有“3 终端 → 电脑 → Gate.exe”，本版补上中间这一步。

## 1. 改动

- `shared/config.js`：
  - Hub `tasks` 新增 `{ type: 'hubpower', count: 5 }`，顺序变为 3×hubterminal → 5×hubpower → hubcomputer → hubgate（总任务 10）；
  - Hub 描述更新为“三台终端通过后，进入前哨基地扳上 5 个配电闸恢复供电，电脑才允许登录”；
  - `TASK_INFO.hubpower`：名称“前哨配电箱”，action“合上配电闸”，verb“扳上电闸”，detail“5 个配电闸全部合上后恢复前哨基地供电”，mount wall / mountY 0.62 / puzzle null。
- `shared/mapgen.js` Hub 任务放置：
  - `hubpower` 5 个任务格为 `(21,5),(22,5),(23,5),(24,5),(25,5)`，在基地南墙内侧（基地 x1..33,z1..5，南墙 z6）；每个任务按统一 wall 逻辑挂到南墙。
- `shared/room.js` `_taskLockReason`：
  - `hubpower` 未完成 3 台终端时返回 `先完成三台校准终端（N/3）打开前哨基地`；
  - `hubcomputer` 在终端完成后还要检查 5 个 hubpower 都完成，否则返回 `先合上前哨基地配电闸（N/5）`；
  - `hubgate` 仍需电脑完成，不变。
- `src/voxel3d.js`：`hubpower` 任务模型 alias 到现有 `breaker` 面板（每个任务一个墙装开关面板）。
- 测试 `tests/hub.test.js`：
  - 配置 tasks 增补 hubpower×5、总任务数 10、5 个格位断言；
  - 任务链测试新增：终端完成后电脑仍锁定且 lockReason 为 `先合上前哨基地配电闸（0/5）`；逐个 E 完成 5 个 hubpower 后电脑解锁；Gate.exe 后 tasks.done=10。
  - 全量单测 **130/130**。

## 2. 验证

- 单元测试 **130/130** 通过（`docs/verification/unit-v1.68.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 3 次 `solved puzzle matchcolumns`、5 次 `completed direct task hubpower`、`枢纽 cleared`）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`）。
- 构建：`dist/index.html` **1,387,535 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,084,566 B**；外部 JS/CSS 引用 0。
- 部署：旧 pid 24360 → 新 pid **14180**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,328,873** 字符，含 `v1.68.0`、`v1.68 The Hub 配电闸`。

## 3. 诚实边界

- 5 个配电闸目前是 5 个独立的 E 任务（每个挂一个 alias 的 breaker 墙面模型），不是参考里同一块“POWER MANAGER”五滑块屏幕；没有统一的 5 杆面板 UI、百分比/供电条或合闸后的灯光变化。
- 配电闸位于基地南墙 `(21..25,5)`；任务锁保证必须先完成 3 台终端才能扳闸、5 个全扳上才解锁电脑，但没有独立的前哨大门开启动画（基地既有通道仍可走）。
- 三台终端仍是 v1.67 的四符号/四列“找相同”简化版；密码电脑与 Gate.exe 未改；参考里的独立电闸滑块/精确终端美术/音效仍未做。
- 其它层与阶段 C–E 仍未完成；全流程远未完成。
- 本轮修改随后提交并推送到 GitHub `main`。
