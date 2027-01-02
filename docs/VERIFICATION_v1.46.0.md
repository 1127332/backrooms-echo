# v1.46.0 验证记录（真门 + 可用客房，LEVEL 5 起）

日期：2027-01-02（Asia/Shanghai）

用户反馈上一版“门只是墙壁贴图、房间没有真正做好”。本轮把 LEVEL 5 恐怖旅馆从“墙贴图门洞”升级为**可交互门 + 可进入、带家具和物品的真实房间**，并把这套门系统做成通用能力，后续其它层可以复用。主线仍为 **28 章**，本次不新增层。

## 1. 问题与目标

- 旧版 LEVEL 5 走廊虽然从空厅改成了走廊，但：
  - 走廊里的门大多是 `hotel188` 墙面随机生成的“门/门牌”贴图，不能打开、后面没有房间；
  - 客房只是墙上开一个洞，没有真正的门；房间内部只有果冻柜，其他家具没有；
  - 6 间房里只有 3 间有内容。
- 目标：门必须能交互、能开、关闭时封住房间；房间必须真的可进入、有床/衣柜等实体家具、有可搜索的物品；不允许再靠贴图假装有房间。

## 2. 实现

### 2.1 真实门系统（复用并扩展现有 `sideDoors`）

- `shared/mapgen.js`：
  - LEVEL 5 的 6 间客房改为 **3×3 格（12×12 米）**；客房入口的门格**不再清空**，初始为实墙。
  - `makeTowerHotelMeta()` 新增每间房的门数据：`wallX/wallZ`（指向房间内部的法线）、门号 `201/203/205/202/235/207`、`panelX/panelZ`（走廊侧门面坐标）、家具 `specialProps`。
  - `generateMap()` 的 `towerhotel` 分支创建 6 个 `sideDoors` 条目：`kind:'hotelRoom'`、`label:'201 号客房'` 等、`hint`、`room:{x,z,w:3,h:3}`。
  - 客房家具：每间固定有 `bed`、`wardrobe`、`bedsideLamp`、`armchair` 各 1 件，共 24 件；位置在 `makeTowerHotelMeta` 中按 3×3 布局固定生成。
  - 3 间房放 3 份飞蛾果冻：`(17,14)=201`、`(17,19)=203`、`(25,30)=207`；另外 3 间放原本随机散落的补给（总数不变）：`(17,30)=205` 绷带、`(25,14)=202` 杏仁水、`(25,19)=235` 电池。
  - 三段 keypad 移到 `(21,12)/(21,23)/(21,33)`（仍是走廊东墙，wallX=1）。
  - `hotelMeta.supplyCells` 加进 `safeExtras` 的扣减，保证总物品数仍等于配置值。
  - 酒店/旅馆类 `hotel188` 墙体随机池移除 `hotel188WallDoor` 与 `hotel188WallNumber`（权重改为 wall 62 / painting 18 / glass 20），不再在墙上随机贴假门、假门牌。
  - LEVEL 5 配置增加 `noThemeProps: true`，关闭随机主题杂物；保留手动放置的家具 `specialProps`。
- `shared/room.js`：
  - `_tryInteract()` 现在对**所有层**先检查附近侧门（旧逻辑只在 `escapeRun` 检查）；`interact` 消息支持 `doorId`，服务器验证该门未开且玩家到 `panelX/panelZ` 的距离 ≤ `PLAYER.INTERACT_RANGE + 0.8` 后才打开。
  - `_nearbySideDoor()` 用门面板坐标（`panelX/panelZ`）而不是门格中心，且 reach 由 +2.0 调整为 +0.8（更符合实际站位）。
  - `_openSideDoor()`：把 `map.grid[door.cellZ][door.cellX]` 从 1 改为 0；发出 `sideDoorOpened` 事件（带 doorId/label）；对带 label 的房门提示“推开了 201 号客房，门后是一间客房。”
- `src/game.js`：
  - `_nearbySideDoor()` 改为**按视线选门**：计算门面方向与玩家前向点积，要求 `facing >= 0.15`，按 `facing*1.8 - distance*0.25` 评分。解决 201/202 隔走廊正对时“看着 201 却提示/打开 202”的问题。
  - 交互时发送 `{ t:'interact', doorId: sideDoor.id }`。
  - HUD 提示读取 `door.label` 与 `door.hint`（“推开房门 · 201 号客房”），不再一律“走廊侧门/空储物室”。
- 渲染：
  - `src/voxel3d.js`：`_buildSideDoors()` 现在支持 x 法线墙与 z 法线墙，使用 `panelX/panelZ` 定位，按 `-wallX*π/2` 旋转门面；新增 3D 家具模型 `bed`、`wardrobe`、`bedsideLamp`、`armchair` 并注册到 `PROP_BUILDERS`。
  - `src/textures.js`：新增同名的 2D 像素家具 sprite（低配 fallback），并移除酒店墙面的随机假门/门牌。
- `scripts/e2e-single.mjs`：在第 5 层增加真实浏览器验证：走到 201 门前 → 断言门关闭且门格是墙 → 截图 → 按 E → 等待服务器开门（door.opened=true 且 grid cell=0）→ 截图 → 进入房间拍家具 → 再继续原有果冻/任务流程。

### 2.2 结果

- 6 间 3×3 客房全部在初始状态封闭，只有打开对应门后才能步行进入。
- 201/202 等相对的门，按 E 现在打开玩家正对的那一扇（server 校验 doorId 与距离）。
- 墙上不再有随机假门/假门牌贴图；真实门是门框 + 门板 + 把手的 3D 对象，打开后门格消失形成门洞。
- 每间房有床、衣柜、床头灯、扶手椅；3 间有果冻柜，3 间有补给柜。

## 3. 验证

- 单元测试：**113/113** 通过（`docs/verification/unit-v1.46.0.log`）。
  - 新增 `tests/hotel.test.js` v1.46 用例：6 扇 `hotelRoom` 门初始关闭、门格为墙、房间初始不可达、按 E 逐扇打开后 grid 变 0、所有房间/果冻可达、再次按 E 无害。
  - 更新 hotel 地图用例：3×3 房间、6 门、门号 235、24 件家具、6 份房间物品（3 果冻 + 3 补给）、门打开后可通行；确认接缝仍只落在服务支路。
  - 更新 `tests/mapgen.test.js` 通用可达性测试：物品/任务/怪物的可达性按“sideDoors 打开后”的网格验证（关闭门是实墙）。
  - `v1.24` 744 张图（31 层 ×24 种子）循环对覆盖仍然全部通过。
- 构建：`npm run build` 成功；`dist/index.html` **1,345,762 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,042,793 B**。
- `e2e-single` 通过（日志含 `opened real 201 号客房 with E; door cell is now walkable`、`entered furnished hotel room 201`、`恐怖旅馆 cleared`、`E2E_SINGLE_OK`）；`e2e-multiplayer` 通过。
- 本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`。

## 4. 部署与公网

- 旧 pid 20320 → 新 pid **25344**（`node server/index.js`，8787）。
- `/api/health`：`rooms:1, players:0`；`saves/` 仍 1 个真实存档。
- 公网 <https://desktop-78mme3q.tail8be3c9.ts.net/>：HTTP 200，页面长度 **1,294,671** 字符；包含 `v1.46.0`、`v1.46 真门与可用客房`、`data-level="24"`。
- 归档：`docs/verification/*-v1.46.0.log`、`docs/verification/public-page-v1.46.0.log`、`docs/verification/seam-coverage-v1.46.0.log`；截图 `docs/screenshots/148-hotel-door-closed-v146.png`、`149-hotel-door-open-v146.png`、`150-hotel-room-inside-v146.png`、`151-hotel-corridor-v146.png`。

## 5. 诚实边界（仍未完成）

- 这是“真实房间/门系统”的第一层完整落地，**不是全地图复刻完成**：
  - 门是“关闭=墙格，打开=墙格移除”的二元门，没有铰链开合动画、门扇碰撞细节或门后缓冲；按 E 即开。
  - 客房门没有接入门锁谜题：235 号房目前和别房一样按 E 可开，没有按实机“输入 Room 235 门码/挂锁”再开的流程；三段 keypad 仍是走廊机关。
  - 家具（床、衣柜、床头灯、扶手椅）目前是实体模型/装饰，没有可交互抽屉、可躺床、灯光开关；只有果冻柜和补给柜能搜索。
  - 还没有邮箱 LOOK UP 谜题、Deathmoth 蜂群/喷涂罐/雌蛾、完整锅炉房内部与温度计蜂巢流程。
  - 其它层仍是旧简化地图：The Hub（地下公路隧道 + 两侧编号门 + M.E.G. 基地）、The End、Level Fun、Level 1 等没有按实机画面重做；后续会把本轮的 sideDoors + 瞄准选门 + 房间内容模板逐层套用。
  - 阶段 C–E、Level 7/8/0.11/188 两访、The End 人数缩放/90 秒熄灯、Motion 独立 King、37 真实游泳等仍未做。
- 未执行 git commit/push。
