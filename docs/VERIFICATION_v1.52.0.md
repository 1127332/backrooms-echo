# v1.52.0 验证记录（Level 0 起点开放柱廊大厅，按桌面 L0 视频）

日期：2027-01-02（Asia/Shanghai）

长期全流程复刻 goal 的增量。按用户桌面 `level0教学关卡` 视频的起点（黄墙开放大厅+立柱）改 L0 出生区域，保留全部既有流程与支线。仍未重排 L0 全层/全部道具。

## 1. 改动

- `carveLobby0Extras`（Level 0 专用）新增：在出生点左上区域 `clearRect(grid,1,1,12,10)` 开出 12×10 黄墙开放大厅，并在 `(4,4),(8,4),(4,8),(8,8)` 放置 4 个真实墙格柱子。
- 原有主顶部长走廊 `x=1..24,z=1`、Manila 实体房间（x14..18,z14..18）、阈限回廊/镜像房/故障长走廊、红室门与迷宫支路全部保持。
- 4 块梯子零件、梯子组装、钥匙、六段 Q/E 平衡梁、通风管出口流程不变；`ladder` 站 `(20,1)`、`pitfalls` 站 `(22,1)` 仍可通过顶部长廊到达。
- 新增单测：验证大厅地面格（2,2/6,5/10,7/3,9/9,2）可走、4 个柱格为墙、梯子站可达、出口路径仍 > map.size。

## 2. 验证

- 单测 **114/114** 通过（`docs/verification/unit-v1.52.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `collected four ladder pieces`、`ladder built; exit key taken`、`level 0 ladder, key, balance pitfalls and vent opened`、`恐怖旅馆 cleared`）；`e2e-multiplayer` 通过（`docs/verification/e2e-multiplayer-v1.52.0.log`）。
- 构建：`dist/index.html` **1,360,508 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,057,539 B**。
- 部署：旧 pid 22428 → 新 pid **22340**；`/api/health` `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,307,064** 字符，含 `v1.52.0`、`v1.52 L0 起点开放柱廊大厅`。

## 3. 诚实边界

- 本轮只改了 L0 起点大厅（12×10+4 柱）；L0 实机视频里的整体开放柱廊/隔断布局、更多房间/走廊、道具与灯位还没有逐段重排；仍保留工程原有迷宫支线/Manila/阈限等非实机 1:1 结构。
- 实机 L0 视频只抽帧看过（每 8s），未逐帧看完；Level 1 白色钥匙房/快速扭钥匙/枢纽隧道仍未做；Level 5 的完整多厅室/多客房/P8 暗锅炉房/Deathmoth 仍未做；The Hub/The End/Level Fun/Level 37/Level 7/8/0.11/Level 421 等其它层与阶段 C–E 未完成。
- 全流程覆盖远未完成，goal 保持 active。
- 未执行 git commit/push。
