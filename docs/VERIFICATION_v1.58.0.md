# v1.58.0 验证记录（Level 1 白色附楼：走廊 + 办公室 + 书架间）

日期：2027-01-02（Asia/Shanghai）

长期全流程 goal 的增量。按桌面 Level 1 实机抽帧里“白色钥匙房附近还有白色房间/书架/办公桌”的线索，在 v1.53 白色钥匙房东侧扩建一片可选白色附楼。四把电梯钥匙、四色车颜色密码、扭钥匙锁与电梯出口流程均保持不变。

## 1. 改动

- `shared/mapgen.js` `makeGarageLayout` / `carveGarage`：
  - 新增白色走廊：x=22..30,z=26..28（9×3），从钥匙房东墙 z=26..28 打开连接（钥匙房 x=21 东侧原墙格 x=22 被清开）。
  - 新增两间 5×5 白色房：`whiteOffice`（x=24..28,z=20..24）与 `whiteLibrary`（x=24..28,z=30..34）；各自外围墙、真实门格保持墙。
  - 走廊北/南边界 z=25/29 除门格外补墙，东端 x=31 补墙；办公室南门格为 `(26,25)`，书架间北门格为 `(26,29)`。
  - 新增 `whiteRooms`（4 个区域：keyRoom/whiteCorridor/whiteOffice/whiteLibrary）与 `whiteRoomDoors` 元数据；`seamForbidden` 纳入全部白色区域，防止随机缝合走廊打通门格。
  - `specialProps` 在四辆彩车后追加 10 个白色房家具：书架 `shelf`×5、办公桌 `desk`×2、办公椅 `officeChair`×1、书堆 `bookStack`×2（沿用现有 3D/2D 道具资源）。
- `shared/mapgen.js` `generateMap`：garage 布局新增两扇真实 `sideDoors`：
  - `whiteroom-office-door`，kind=`whiteRoom`，cell `(26,25)`，wallZ=-1，label 白色办公室；
  - `whiteroom-library-door`，kind=`whiteRoom`，cell `(26,29)`，wallZ=1，label 白色书架间。
  - 两扇门初始格为墙，按 E 由 Room 铰链门状态机打开；与 `keyroom-door` 共用开关门逻辑。
- `src/voxel3d.js`：
  - 新增 `_addWhiteRooms(game, world)`，仅对 `map.garage.whiteRooms` 在 WebGL 世界叠加浅色地面/天花板/墙面覆层；墙面板按 `openings` 在走廊口与门洞处留空，不改变碰撞。
  - `_buildSideDoors` 对 `kind='keyRoom'/'whiteRoom'` 使用白色门框/门板/凹板材质，替代原来的棕色木门素材。
- `shared/room.js`：白色门开门 toast 区分“门后是一间白色的房间”，不再误报为客房。
- `shared/config.js`：更新 Level 1 描述，补充钥匙房东侧白色走廊/办公室/书架间。
- `scripts/e2e-single.mjs` Level 1 段：通过 Room 交互打开 `keyroom-door`、`whiteroom-office-door`、`whiteroom-library-door`，进入白色走廊并截图 `level1-white-annex`；该附楼为可选探索，不加入出口必需任务。
- 测试：
  - `tests/keyroom.test.js` 新增地图级用例：4 个白色区域、2 扇 whiteRoom 门、门格初始为墙、走廊/墙体边界、办公室/书架间封锁与开门后逐间可达。
  - `tests/keyroom.test.js` 新增 Room 级用例：通过 `interact + doorId` 逐扇打开三扇门，断言铰链门状态 open、墙格清空、寻路按顺序解锁。
  - `tests/mapgen.test.js` 更新 specialProps 断言：前 4 个仍为四色车，且存在 shelf/desk 与 2 扇 whiteRoom 门。

## 2. 验证

- 单元测试 **120/120** 通过（`docs/verification/unit-v1.58.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `entered Habitable Zone garage`、`captured Level 1 white annex`、`恐怖旅馆 cleared`）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`；`docs/verification/e2e-multiplayer-v1.58.0.log`）。
- 浏览器截图：`docs/screenshots/160-level1-white-annex-v158.png`（白色走廊内看向东侧，可见浅色墙/地、白色门框与打开的办公室/书架间）。
- 构建：`dist/index.html` **1,371,225 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,068,256 B**；离线单文件外部 JS/CSS 引用 0。
- 部署：旧 pid 17980 → 新 pid **13032**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,315,795** 字符，含 `v1.58.0`、`v1.58 Level 1 白色附楼`。

## 3. 诚实边界

- 白色附楼目前只是“一条 9×3 走廊 + 两间 5×5 房”，不是实机完整白色房间群/办公室套间/白色走廊网络；家具为装饰道具，可穿过且不可交互，没有抽屉/钥匙/文件拾取。
- WebGL 使用纯色浅色覆层与白色门框模拟白墙，没有实机墙纸纹理、真实室内灯光分组、专属环境音或更丰富的门窗细节；2D 低配 fallback 仍使用 parking 主题墙/地贴图（只新增了家具 sprite），未实现 2D 白色覆层。
- 附楼完全可选：没有新增谜题、资源保底或实体；电梯出口仍只要求四把钥匙、颜色密码与扭钥匙，附楼不参与主线任务。入口通过已有关闭/开启的白色钥匙房门进入，没有新增更复杂的门锁链。
- Level 1 其余实机段仍未完成：完整白色房间群、电梯/枢纽隧道终端与 Gate 流程的细节（目前 Hub 仍有旧终端/电脑/Gate 机制）、P2 后段、更多楼层等。
- The Hub 仍为方块化基地+隧道，Level 0 全层、Level 5 完整酒店/P8 暗锅炉房/Deathmoth、Level Fun/37/7/8/0.11/Level 421 与阶段 C–E 仍未完成；全流程远未完成。
- 未执行 git commit/push。
