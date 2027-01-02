# v1.60.0 验证记录（Level 5 锅炉房暗混凝土覆层）

日期：2027-01-02（Asia/Shanghai）

长期全流程 goal 的增量。P8 实机里的锅炉房是暗混凝土工业空间，而 v1.51 的锅炉房此前仍沿用 `hotel188` 明亮酒店墙纸/地毯。本轮只加 WebGL 视觉覆层与一盏绿色点光，不改动现有酒店任务、门、碰撞、Deathmoth 或出口位置。

## 1. 改动

- `shared/mapgen.js` `makeTowerHotelMeta`：
  - `hotel.boiler` 增加 `dark: true`、`entranceX: center`（本层 mapSize 43 时为 21）；几何范围仍为 x=15..27,z=37..41。
  - 其它生成逻辑（走廊入口、错位隔墙、红罐/阀轮/仪表/出口灯 props、Deathmoth 固定点、房间/门/任务/物品）不变。
- `src/voxel3d.js`：
  - `_buildWorld` 在 `_addWhiteRooms(game, world)` 后调用新方法 `_addBoilerRoom(game, world)`。
  - `_addBoilerRoom` 只在 `map.hotel.boiler.dark` 时执行：
    - 覆盖锅炉房矩形地面/天花板为深色混凝土材质；
    - 四周叠加暗色墙面板，**北墙在 `boiler.entranceX` 留口**（走廊入口），并按 `map.exit` 所在边与 cell 留出**出口墙格**（本种子出口在 `(15,37)` 西墙，doorWallX=-1，因此西墙 z=37 不覆盖）；
    - 对 x=center±2 的两列错位隔墙（x=19,z=37..40；x=23,z=38..41）叠加暗色墙体立方，盖住原酒店墙纸；
    - 在房间中心加一盏 `PointLight(0x87b39a, 6, 15, 2)` 绿色工业补光。
  - 背景仍使用 `hotel188` 的雾/环境光配置；只替换锅炉房可见材质，不改变全局主题、碰撞或 2D fallback。
- `shared/config.js` Level 5 描述改为“南端暗混凝土锅炉房（WebGL 暗色覆层）”；版本/帮助页同步 v1.60。
- 测试：
  - `tests/hotel.test.js` 新增 `v1.60 Level 5 boiler room has a dark shell with entrance and exit gaps`：断言 `boiler.dark=true`、`boiler.entranceX=corridor.x=21`、出口在 `(15,37)` 且 `doorWallX=-1`、走廊入口/出口所在格可走。
  - 全部既有 121 项测试保持通过。

## 2. 验证

- 单元测试 **122/122** 通过（`docs/verification/unit-v1.60.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `captured boiler room with tank/valves/gauges`、`captured Level 5 Deathmoth in boiler room`、`恐怖旅馆 cleared`）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`；`docs/verification/e2e-multiplayer-v1.60.0.log`）。
- 截图：
  - `docs/screenshots/162-level5-boiler-dark-v160.png`：锅炉房现在呈暗色地面/墙面/天花板，红色罐体、阀轮/仪表/管道可见；不再显示酒店墙纸和红地毯。
  - `docs/screenshots/163-level5-deathmoth-dark-v160.png`：Deathmoth 仍位于暗色锅炉房内，飞蛾与红罐可见。
- 构建：`dist/index.html` **1,373,550 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,070,581 B**；离线单文件外部 JS/CSS 引用 0。
- 部署：旧 pid 25388 → 新 pid **5504**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,317,604** 字符，含 `v1.60.0`、`v1.60 Level 5 锅炉房暗混凝土`。

## 3. 诚实边界

- 本轮只是 **WebGL 覆盖材质 + 一盏点光**，没有独立锅炉房环境光/雾/阴影组；环境光仍来自 `hotel188`，2D 低配 fallback 仍是酒店墙纸/红地毯配色，未加暗色覆层。
- 没有实机 P8 的完整暗混凝土材质纹理、喷气、蜂巢、积水/油污、可交互温度计/阀门/电梯流程；阀门、温度计、管道仍是装饰 props。
- 没有新增 Deathmoth 蜂群/巢穴/喷涂罐或新 AI；v1.59 的单只 Deathmoth 固定出生点与 hunter AI 不变。
- 暗色覆层以矩形房间/隔墙 cell 为基准，未重排 P8 的完整几何；出口只在对应墙格留空，其它边缘与角落仍为简化方块。
- Level 5 仍缺多厅室酒店、更多编号客房/浴室/镜面、完整 P8 锅炉房流程；Level 0、Level 1 剩余段、The Hub 细节、Level Fun/37/7/8/0.11/421 与阶段 C–E 仍未完成，全流程远未完成。
- 未执行 git commit/push。
