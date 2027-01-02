# v1.53.0 验证记录（Level 1 白色钥匙房 + 快速扭钥匙）

日期：2027-01-02（Asia/Shanghai）

长期全流程 goal 的增量。按桌面 Level 1 实机（白色钥匙房/快速扭钥匙）在现有车库南侧加入 7×7 白色钥匙房、真实侧门与 `keyturn` 任务；仍未做完 Level 1 的完整白色房间/枢纽隧道/P2 流程。

## 1. 改动

- `makeGarageLayout` 新增 `keyRoom`：`x0=15,z0=25,x1=21,z1=31`，门格 `(18,24)`、房间侧法线 `(0,1)`，任务格 `(18,28)`。
- `carveGarage` 在车库地面之外围出 7×7 房间（外圈墙、内部地板），门格保持墙；生成期增加真实 `sideDoor(id='keyroom-door', kind='keyRoom', label='白色钥匙房', hint=...)`，需 E 开。
- Level 1 任务配置变为 `elevator×1 + keyturn×1`；新增 `TASK_INFO.keyturn`（floor mount，puzzle null）与 `TASK_INFO` 文案。
- `Room._tryInteract` 的 `keyturn` 机制：每次 E 增加 `turnProgress`；相邻两次间隔超过 1.2 秒则重置；连续 6 次（≤1.2s 间隔）完成；每次服务和客户端都发进度 toast/事件。电梯颜色密码任务仍需完成，两个任务都完成后电梯才通电。
- 车库任务总数 2；地图任务点/出口不变（电梯 task 仍是 `tasks[0]`）；L1 e2e 直接任务求解器支持 keyturn 连续 E 6 次。
- 单测/映射：`tests/keyroom.test.js` 新增 2 项；`tests/mapgen.test.js` L1 段扩展；`tests/room.test.js` co-op helper 加 keyturn 连续转动；`hub.test` 等未受影响。

## 2. 验证

- 单元测试 **116/116** 通过（`docs/verification/unit-v1.53.0.log`）：
  - L1 配置 2 任务、keyRoom/真实门、门格为墙、关门时扭锁任务不可达、开门后可通行；
  - Room：E 开门→0.6s 摆动完成→进入钥匙房→快速 5+1 次完成→暂停 2s 序列重置、任务完成但 powered 仍为 false（颜色密码未完成）；
  - 旧有 114 项（含 L0 大厅、L5 门/邮箱/锅炉房、v1.24 循环等）全部通过。
- `e2e-single`：`E2E_SINGLE_OK`（日志含 `completed direct task keyturn`、`恐怖旅馆 cleared`）；`e2e-multiplayer` 通过（`docs/verification/e2e-multiplayer-v1.53.0.log`）。
- 构建：`dist/index.html` **1,362,305 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,059,336 B**。
- 部署：旧 pid 22340 → 新 pid **22312**；`/api/health` `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,308,446** 字符，含 `v1.53.0`、`v1.53 Level 1 白色钥匙房与扭钥匙`。

## 3. 诚实边界

- 钥匙房是车库南侧的 7×7 房间，仍沿用 parking 主题/车库材质；没有实机完整白色房间群/白色走廊、门后机关动画、钥匙旋转模型/音效，也没有完整的白色房间到枢纽隧道的顺序（目前只是与颜色密码一起作为 L1 出口条件）。
- 尚未做桌面 L1 视频里的完整枢纽隧道（终端密码/稳压闸/Gate.exe/电梯）、更多白色房间/钥匙、以及无光区；Level 0 全层布局、Level 5 完整酒店/P8 暗锅炉房、The Hub/The End/Level Fun/Level 37/Level 7/8/0.11/Level 421 与阶段 C–E 仍未完成，全流程远未完成。
- 未执行 git commit/push。
