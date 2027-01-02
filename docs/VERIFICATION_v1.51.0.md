# v1.51.0 验证记录（LEVEL 5 锅炉房隔墙与设备，按 P8 参考）

日期：2027-01-02（Asia/Shanghai）

长期全流程复刻 goal 的增量。按 B 站 P8 实机（暗锅炉房、管道、红阀轮、红罐、白色温度计、绿色出口灯）把 LEVEL 5 锅炉房从 9×4 空矩形扩为 13×5 带隔墙的 S 形区域，并新增固定设备实体；仍未完成 P8 完整流程与暗明暗/蜂群玩法。

## 1. 改动

- `makeTowerHotelMeta` 的锅炉房边界改为 `x=15..27,z=37..41`；`carveTowerHotel` 清空后加两道错位隔墙：`x=19,z=37..40` 与 `x=23,z=38..41`，形成 S 形路线；入口仍是主走廊 `x=21,z=36→37`。
- 新增固定 `specialProps`：4 个 `boilerPipe`、1 个 `boilerTank`、2 个 `valveWheel`、3 个 `gauge`；出口格在选完 exit 后追加 1 个 `exitLamp` 绿色出口灯。
- `src/voxel3d.js` 新增 5 个 3D 模型（管道/红罐/红阀轮/白色温度计/绿色出口灯）并注册 `PROP_BUILDERS`；`src/textures.js` 新增对应 2D 像素 fallback。
- 出口仍由“最远可达格”选出；seed 424242 现在为 `(15,37)`，在锅炉房内且可达（路径 70 > 43）。接缝仍为服务支路 `(12,15)/(28,26)`；门、任务、果冻、补给、大堂、走廊均不变。
- 酒店测试新增通过条件（锅炉房 bounds 动态），未改变 LEVEL 5 任务链。

## 2. 验证

- 单测 **113/113** 通过（`docs/verification/unit-v1.51.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；含 `captured boiler room with tank/valves/gauges`、`恐怖旅馆 cleared`），并新增实拍 `artifacts/v151-hotel-boiler.png`（归档 `docs/screenshots/158-hotel-boiler-v151.png`）。
- `e2e-multiplayer` 通过（日志 `docs/verification/e2e-multiplayer-v1.51.0.log`）。
- 构建：`dist/index.html` **1,360,043 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,057,074 B**。
- 部署：旧 pid 25344 → 新 pid **22428**；`/api/health` `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,306,812** 字符，含 `v1.51.0`、`v1.51 锅炉房隔墙与设备`。

## 3. 诚实边界

- 实机 P8 是暗混凝土/管道蜂巢锅炉房：当前仍沿用 hotel188 的明亮酒店墙纸/红地毯/吊灯，没有 zonal 光照、雾、黑暗、混凝土主题；只是加了隔墙和设备模型。
- 温度计/阀轮/罐体/管道是固定视觉实体，未接可交互读数/开阀/蜂巢/母飞蛾/Deathmoth/喷涂罐流程；绿色出口灯只是标记，不是交互终端。
- 出口仍是“任务全完成后到最远格使用”，未实现实机锅炉房的温度计找蜂巢→绕路→最终电梯的完整顺序。
- 完整酒店多厅室/多客房/邮箱真实模型、Level 0 布局、Level 1 白色钥匙房/扭钥匙/枢纽隧道、The Hub/The End/Level Fun/Level 37/Level 7/8/0.11/Level 421 等仍未重做；全流程远未完成。
- 未执行 git commit/push。
