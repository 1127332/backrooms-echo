# v1.72.0 验证记录（Level 1 白色钥匙房与真实钥匙门）

日期：2027-01-02（Asia/Shanghai）

桌面 Level 1 抽帧（`docs/reference/l1-sheet-01.jpg` 末行）显示：玩家进入“钥匙房”后，需**快速转动门上的钥匙**，这扇门才会打开。此前本工程已有“连续快速按 E 6 次”的 `keyturn` 任务，但任务在房间中部、通往白色附楼的开口是敞开的，因此玩家可以绕过钥匙任务直接进入白色走廊/办公室/书架间。本版把任务移到真正的锁门前，并把白色附楼入口改成必须通过这道门的真实铰链门。

## 1. 改动

### 1.1 地图与真实钥匙门

- `shared/mapgen.js`（`makeGarageLayout`）：
  - `keyRoom.taskCell` 从 `{18,28}` 移到 `{21,27}`，即在白色钥匙房东墙的出口门前；
  - 新增 `keyturn-door`：`kind:'keyRoom'`，门格 `(22,27)`，`wallX:1,wallZ:0`，`locked:true`，`unlockTaskType:'keyturn'`；门外/门内提示都说明要连续快速按 E 转钥匙 6 次；
  - `whiteCorridor` 的室内范围从 `x0=22` 改为 `x0=23`，西侧入口只保留 `z=27`；白色附楼入口的三格开口 `(22,26..28)` 全部封闭，其中 `(22,27)` 是这扇真门。
- `shared/mapgen.js`（garage sideDoors 构造）：
  - 白色侧门对象新增 `locked / unlockTaskType / lockMessage` 字段，`keyturn-door` 初始为锁定，其余办公室/书架间门仍解锁；
  - `whiteRoomDoors` 仍保持两扇 `kind:'whiteRoom'` 的办公室/书架间门，不改变既有测试计数。
- `shared/config.js`：
  - `TASK_INFO.keyturn.mount` 从 `floor` 改为 `wall`，`mountY:1.12`；任务因此贴在钥匙门旁，而不是房间中央地面。
- `src/voxel3d.js`：
  - `buildTaskModel('keyturn')` 新增黄铜钥匙/锁孔模型；转钥匙完成后任务模型随任务移除，门保持打开。
- `shared/room.js`：
  - `_completeTask` 在 `keyturn` 第 6 次完成后，除通用解锁逻辑外，若 `keyturn-door` 尚未打开则调用 `_openSideDoor` 自动开门；
  - 仍然保留真实门的 `opening → open` 铰链动画和碰撞格：第 6 次转动前 `(22,27)` 是墙，直接按 E 会被锁住；转动完成后格子变为可走。

### 1.2 测试与 e2e

- `tests/keyroom.test.js` 更新为 3 个用例：
  1. 钥匙任务是锁着的 `keyturn-door` 任务，任务/门/走廊坐标正确；
  2. 钥匙房门打开后，走廊仍被钥匙门挡住；直接按 E 开锁门不能绕过；慢速转动重置；6 次快速转动后门解锁、格变可走，再通过 `opening → open` 打开；只有此时才能到达白色走廊；
  3. 白色办公室/书架间仍各有独立真实门，钥匙门打开后可逐间进入。
- `scripts/e2e-single.mjs`：
  - 先打开白色钥匙房外门，再通过真实交互完成 `keyturn`（`game-task-prompt-keyturn`、`completed direct task keyturn`）；
  - 等待 `keyturn-door.opened === true` 后才打开办公室/书架间门并进入白色附楼拍照。
- 旧的 mapgen/room 测试中相关断言同步更新；全量单测 **130/130**。

## 2. 验证

- 单元测试：**130/130**（`docs/verification/unit-v1.72.0.log`）。
- 单机 e2e：`E2E_SINGLE_OK`（`docs/verification/e2e-single-v1.72.0.log`），日志含：
  - `opening puzzle terminal: keyturn · undefined`；
  - `completed direct task keyturn`；
  - `captured Level 1 white annex`。
- 联机 e2e：`E2E_MULTIPLAYER_OK`（`docs/verification/e2e-multiplayer-v1.72.0.log`），仍包含 v1.71 的 `pit rope lowered by host; guest climbed back to the vent side`。
- 构建（`docs/verification/build-v1.72.0.log`）：
  - `dist/index.html` **1,413,410 B**；
  - `play.html` / `后室回声_双击即玩.html` 各 **12,110,441 B**。
- 部署：
  - 旧 pid 22008 → 新 pid **26048**；
  - 公网 HTTP 200，页面 **1,352,832** 字符，含 `v1.72.0`、`v1.72 Level 1 白色钥匙门`（`docs/verification/public-page-v1.72.0.log`）。
- 测试仍通过页面内虚拟 Pointer Lock 运行，不抢真实鼠标。
- 截图：`docs/screenshots/177-level1-keyturn-v172.png`（白色钥匙门上的黄铜钥匙与“转动钥匙”提示）。

## 3. 诚实边界

- 这是 Level 1 白色附属区入口的一个真实门锁链，不是完整 Level 1 地图重做；Level 1 的车库、四色车、四把钥匙、电梯、白色房间群布局仍是既有简化版本，其它区域未与本轮一起重排。
- 钥匙是门上的任务模型，不是可拾取/可放入物品栏的钥匙；玩家仍是连续按 E 6 次，没有原版的逐圈旋转动画、音效或钥匙物理。
- 钥匙门只在第 6 次转动完成后自动打开；办公室/书架间仍有各自独立门。没有官方全部白色走廊房间、家具交互或完整 Floor 4/Hub 支线。
- 其它层、官方全流程与全部实体仍未完成，goal 保持 active。
