# v1.50.0 验证记录（LEVEL 5 邮箱 LOOK UP + 235 随机挂锁码）

日期：2027-01-02（Asia/Shanghai）

长期全流程复刻 goal 下的增量。按 B 站 P7 实机（235 门挂锁、邮箱纸条 LOOK UP、编号客房）补上 LEVEL 5 的邮箱线索流程，使 235 门码不再固定 17564 而是由本局谜题揭示。

## 1. 本轮改动

- 大堂新增 **6 个邮箱任务** `hotelmailbox`（固定在大堂北墙，x=13/14/15/27/28/29,z=1），纸条依次 **L、O、O、K、U、P**；每完成一个，服务端 toast 显示当前字母和进度。
- 六张纸条拼出 LOOK UP 后（`objectives.hotelLookUp=true`），服务端 toast 显示“天花板上的 235 房挂锁门码是 `<lockCode>`”，然后才允许 235 门旁 keypad（`_taskLockReason` 在邮箱未完成时返回“先从大堂 6 个邮箱拼出 LOOK UP 线索”）。
- `makeTowerHotelMeta(size, rand)` 从 17564 / 05938 / 89472 中用本局种子随机选出 `lockCode`，写入 `puzzle.answer`；235 门挂锁仍需 `hotelcode` 任务完成后解锁。门码不再固定 17564。
- 任务配置：`hoteltrade×1, portraitorder×1, hotelmailbox×6, hotelcode×1`（共 9 个任务）。
- HUD 对 235 挂锁门提示“先抽完大堂 6 个邮箱拼出 LOOK UP，再到门边输入天花板给出的门码”。
- 之前 v1.47 铰链门、v1.48 19×13 大堂/柱/沙发/吧台、v1.49 235 挂锁保留。

## 2. 验证

- 单元测试 **113/113** 通过（`docs/verification/unit-v1.50.0.log`）：
  - 邮箱任务字母 L O O K U P、6 个 cell/wall 方向；`codeTask.puzzle.answer === map.hotel.lockCode` 且属于三候选；
  - 流程：3 果冻→柜台→画像→邮箱未完成时 235 keypad 被锁→完成 6 邮箱（hotelLetters=6/hotelLookUp=true）→输入错误码拒绝→输入 lockCode 成功→235 门解锁；任务总数 9。
  - 门的开/关/关门封路/阻挡视线/站门口拒绝关门等原有用例仍通过。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `captured enlarged grand hotel lobby`、`恐怖旅馆 cleared`）。第一次运行在 L0 developer-mode 流程出现一次偶发“No available item ladder_part”，重跑通过；该问题与本轮酒店改动无关。
- `e2e-multiplayer` 结果见 `docs/verification/e2e-multiplayer-v1.50.0.log`（本轮最终跑）。
- 构建：`dist/index.html` **1,356,184 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,053,215 B**。
- 部署：旧 pid 25884 → 新 pid **25344**；`/api/health` `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,303,195** 字符，含 `v1.50.0`、`v1.50 邮箱 LOOK UP`。

## 3. 诚实边界

- 邮箱目前是“E 抽纸条 + toast 字母”的任务，不是实机里一整排可看见纸张摆动的邮箱模型/UI 笔记本；LOOK UP 揭示直接通过 toast，而不是天花板块/本子界面。
- 235 三选一码由本局种子决定；实机可能随重开/难度变化并配合更多线索，未逐项对齐。
- 完整酒店仍未完成：多厅室/多走廊、浴室/镜面/更多编号客房（如 220）、Deathmoth 蜂群/喷涂罐、P8 锅炉房管道/红阀/蜂巢/温度计/电梯完整流程都还没做。
- Level 0 布局重排、Level 1 白色钥匙房/快速转钥匙/枢纽隧道段、The Hub/The End/Level Fun/Level 37/Level 7/8/0.11/Level 421 等其它层与全流程覆盖仍未完成；参考视频未看完 160 分钟全片。
- 未执行 git commit/push。
