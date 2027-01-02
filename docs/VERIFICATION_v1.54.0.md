# v1.54.0 验证记录（The Hub 改为 M.E.G. 基地 + 地下公路隧道 + 编号门）

日期：2027-01-02（Asia/Shanghai）

长期全流程 goal 的增量。按实机/资料（The Hub 是地下公路隧道，两侧编号门，一侧 M.E.G. 基地）把原来的开放大厅改为基地+隧道+编号门布局；3 终端→itheardyou→Gate.exe→灯光走廊流程保留。

## 1. 改动

- `makeHubMeta` 新增：base（x1..33,z1..5）、隔墙 x=10/29 与门洞 z=3、南下两格通道 x=17..18,z6..12、公路隧道 x=1..30,z=12..16（30×5）、6 个 tunnelDoors（北侧 x=5/12/22,z=11；南侧 x=8/16/25,z=17；3×3 alcove）、灯光走廊仍为 x=32..33,z=6..33（wallX=31 全程实墙、entranceZ=5 开放）。
- `carveHub` 从 openHall 改为：北侧基地房区（3 终端/电脑/Gate.exe 坐标仍是 (7,1)/(13,1)/(19,1)/(17,1)/(27,1)）+ 基地隔墙/门洞 + 南下通道 + 30×5 隧道 + 6 个侧房 alcove + 右侧灯光出口走廊。出口仍为 (33,33)，Smiler 仍在灯光走廊。
- 新增 6 个真实 `sideDoors`（kind='hubDoor'，label 编号门 03/07/12/04/09/15），门格初始墙，E 打开后进入 3×3 小房间；与 v1.47 铰链门/关门逻辑共用。
- Hub 单测新增：tunnel/base 结构、6 扇 hubDoor、隧道地面可达、编号门初始墙、基地隔墙门洞连接任务房与出口走廊。

## 2. 验证

- 单元测试 **116/116** 通过（`docs/verification/unit-v1.54.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `entered 枢纽 level`、`枢纽 cleared`）；`e2e-multiplayer` 通过（`docs/verification/e2e-multiplayer-v1.54.0.log`）。
- 构建：`dist/index.html` **1,364,233 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,061,264 B**。
- 部署：旧 pid 22312 → 新 pid **21480**；`/api/health` `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,310,022** 字符，含 `v1.54.0`、`v1.54 The Hub 隧道与基地`。
- 截图归档：`docs/screenshots/159-hub-v154.png`（`artifacts/game-level22-explore.png`；当前到达点位于基地内部）。

## 3. 诚实边界

- Hub 仍是 office 主题方块化空间，没有实机的地下公路真实宽度/高度、公路标线/车辆/照明排布、编号门牌贴图/门后内容；6 扇编号门后只是空 3×3 alcove，尚未放拾取/线索/实体。
- M.E.G. 基地只是北侧三个隔墙房间，没有实机完整基地/安全门/更多终端/装饰；hub 的 Gate.exe 流程、终端/电脑 puzzle 机制仍为旧实现。
- 其它层仍未逐层重做：Level 0 全层开放柱廊布局、Level 1 白色房间群/完整枢纽隧道与 P2 后段、Level 5 完整酒店多厅室/客房/P8 暗锅炉房/Deathmoth、Level Fun、Level 37、Level 7/8/0.11、Level 421 等；阶段 C–E 与全流程覆盖远未完成。
- 未执行 git commit/push。
