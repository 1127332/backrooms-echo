# v1.49.0 验证记录（Room 235 挂锁；实机 P6–P8/L0/L1 对照继续）

日期：2027-01-02（Asia/Shanghai）

本轮是长期全流程复刻目标（goal-78beddac）下的一个增量：按 B 站 P7 实机（235 房门上的挂锁、邮箱纸条、编号客房）修正 LEVEL 5 的 235 房流程。仍未完成全流程/全地图；其它层未动。

## 1. 实机核对

- 桌面 L0（196s）每 8s 抽帧：黄墙柱廊/隔断、梯子碎片、横梁 Q/E、通风管、手电房；当前 L0 有对应机制但布局未按视频重排。
- 桌面 L1（416s）每 12s 抽帧：停车库（黄黑柱/汽车/颜色密码电梯）→白色钥匙房（快速扭钥匙）→枢纽式隧道（终端/闸门）→无光区；当前 L1 只有停车库/四色车/电梯。
- B 站 `BV1F2496RE2n` P6–P8 整段下载并每 10s 抽帧（P7 参考图 `docs/reference/bili-p7-hotel-sheet-01.jpg` 等）：
  - P7 可见 235 门上挂锁、邮箱纸条、编号门（如 220）、镜面/浴室/卧室等客房，以及关闭房门可让实体进不来；
  - P6 是带柱/沙发/吧台的豪华大堂+长走廊，P8 是管道/红色阀门/蜂巢的暗锅炉房。
- 仍未看完 160 分钟全片；目前只抽帧 P6–P8 与桌面 L0/L1。

## 2. v1.49 改动

- LEVEL 5 的 235 号客房（e2）改为默认挂锁：
  - `makeTowerHotelMeta` 的 `sideDoors` 为 235 房设置 `locked=true`、`unlockTaskType='hotelcode'`；快照新增 `locked`。
  - 走廊三道 `hotelcode` keypad 改为 **1 道**，门码锁任务移到 235 门旁走廊格 `(21,23)`（`codeCells=[{x:center,z:23}]`）；答案固定为 `17564`（登记卡仍列出 17564/05938/89472 三候选）。
  - `Room._toggleSideDoor/_openSideDoor` 对 locked 门拒绝并提示；`_completeTask` 在 `hotelcode` 任务完成时解锁 `unlockTaskType` 匹配的门，并发出 `doorUnlocked` 事件/提示。
  - 客户端 HUD 对 locked 门显示“被挂锁锁住”，提示先输入旅馆门码；快照同步 locked 状态。
  - 配置任务改为 `[hoteltrade×1, portraitorder×1, hotelcode×1]`，流程变为：3 果冻→柜台换锅炉房钥匙→画像排序→235 挂锁门码 17564→235 解锁→出口通电（仍缺邮箱 LOOK UP 实际拼字谜题）。
- 上一轮 v1.48 的大堂（19×13、8 柱、4 沙发、4 扶手椅、吧台、4 盆栽）、3×3 客房、服务支路、锅炉房、真门铰链开合/关门躲实体均保留。

## 3. 验证与上线

- 单测 **113/113** 通过（`docs/verification/unit-v1.49.0.log`）：
  - hotel 用例改为 1 个 hotelcode 答案 17564、3 个任务；
  - 验证 235 门初始 locked，按 E 拒绝；完成 padlock 任务后 `locked=false`，再按 E 可开；
  - 保留门开关/门格/视线/寻路/挡门测试与 v1.24 744 张图循环覆盖。
- `e2e-single` 通过：`E2E_SINGLE_OK`（含 `captured enlarged grand hotel lobby`、`恐怖旅馆 cleared`）；`e2e-multiplayer` 结果见 `docs/verification/e2e-multiplayer-v1.49.0.log`（本轮最终跑）。
- 构建：`dist/index.html` **1,354,356 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,051,387 B**。
- 部署：旧 pid 8900 → 新 pid **25884**；`/api/health` `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,301,872** 字符，含 `v1.49.0`、`v1.49 235 房挂锁`。

## 4. 诚实边界

- 235 门码固定 17564；实机是邮箱纸条 LOOK UP 拼字揭示三选一挂锁码——邮箱拼字谜题、纸条/邮箱实体、随机三选一尚未做，235 门旁 keypad 仍是提示后直接输入。
- 只做了 LEVEL 5 的 235 房挂锁与既有大堂/客房/门系统；完整酒店的多厅室/多客房/浴室/镜面/更多编号门、P8 锅炉房管道阀门/蜂巢/温度计与电梯出口、Deathmoth/喷涂罐仍未做。
- Level 0 布局未按 L0 视频重排；Level 1 缺白色钥匙房/快速扭钥匙/枢纽终端隧道段；The Hub/The End/Level Fun/Level 37/Level 7/8/0.11/Level 421 等仍未重做。全流程覆盖远未完成，不能称全部一致。
- 未执行 git commit/push。
