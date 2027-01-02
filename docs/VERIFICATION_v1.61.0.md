# v1.61.0 验证记录（Level 5 锅炉房双阀轮任务）

日期：2027-01-02（Asia/Shanghai）

长期全流程 goal 的增量。P8 参考帧里的锅炉房有阀轮、红色罐体和温度计；此前这些只是装饰。本轮把锅炉房现有的两只阀轮做成真实可交互的主线任务，并接到已有的“飞蛾果冻 → 柜台换锅炉房钥匙”链条上。注意：这是为补足锅炉房可交互性做的近似，不声称逐帧还原官方的压力/阀门谜题。

## 1. 改动

- `shared/config.js`：
  - Level 5 `tasks` 新增 `{ type: 'boilervalve', count: 2 }`，总任务数从 9 变 11；酒店出口仍要求全部任务完成。
  - `TASK_INFO` 新增 `boilervalve`：floor mount、`puzzle: null`、文案“锅炉房两只阀轮都要转动；先拿锅炉房钥匙，再逐一操作”。
  - 关卡描述更新：说明锅炉房两只可转动阀轮与“先换到锅炉房钥匙”。
- `shared/mapgen.js`：
  - `makeTowerHotelMeta` 新增 `boilerValveCells: [{x: center-3,z:39}, {x: center+1,z:41}]`，本层 43×43 即 `(18,39)`、`(22,41)`，与已有 `valveWheel` props 位置对应。
  - 任务生成分支 `hotelMeta && definition.type === 'boilervalve'` 按 count 顺序取这两个格位；tasks 仍走统一任务输出/wall 修正逻辑，`puzzle=null`。
- `shared/room.js`：
  - `_taskLockReason`：`boilervalve` 任务在 `objectives.hasHotelKey === false` 时返回“先用 3 份飞蛾果冻在柜台换锅炉房钥匙”。
  - 已有 `hoteltrade` 完成任务会设置 `objectives.hasHotelKey = true`（v1.35 已有逻辑），因此阀门任务在交易完成后解锁；两次阀门均通过现有 `interact + taskId` 直接完成。
  - 出口通电 `_checkPower` 会自然等待全部 11 个任务完成；没有改动门/怪物/物品/出口位置。
- 测试：
  - `tests/hotel.test.js` v1.35 / v1.50 的任务列表与完成链更新：总任务 11、类型末尾为 `boilervalve×2`、格位 `(18,39)/(22,41)`；完成 235 门码后 powered 仍为 false，两个阀轮都完成后 powered 才 true。
  - 新增 v1.61 用例：锅炉阀轮需先有锅炉房钥匙，拿钥匙后两只直接任务均可完成。
  - `tests/mapgen.test.js` 等既有测试通过；其余测试不涉及 Level 5 任务数。
- `scripts/e2e-single.mjs` 无需结构修改：既有 while 任务循环会逐个执行 `boilervalve` 直接任务；最终日志出现两次 `completed direct task boilervalve`，随后 `恐怖旅馆 cleared`。

## 2. 验证

- 单元测试 **123/123** 通过（`docs/verification/unit-v1.61.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含两次 `completed direct task boilervalve`、`恐怖旅馆 cleared`）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`）。首次运行在 Level 0 的 `game.local.y > 0.25` 跳跃复制检查（脚本第 453 行）出现既有 3 秒时序超时；该处早于 Level 5 且与本轮改动无关，原样重跑后通过（`docs/verification/e2e-multiplayer-v1.61.0.log`）。
- 截图：`docs/screenshots/164-level5-boiler-valves-v161.png`（e2e 的暗色锅炉房画面，HUD 显示“转动锅炉阀轮 ×2”与 0/2 进度；阀轮本体沿用已有 `valveWheel` 装饰模型）。
- 构建：`dist/index.html` **1,374,580 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,071,611 B**；离线单文件外部 JS/CSS 引用 0。
- 部署：旧 pid 5504 → 新 pid **2392**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,318,221** 字符，含 `v1.61.0`、`v1.61 Level 5 锅炉阀轮任务`。

## 3. 诚实边界

- 这两个阀轮是 **两次直接按 E 的任务**，不是需要调压/看表的顺序谜题；没有新的压力数值、温度计交互、阀门转动动画或独立音效，也没有切断蒸汽/喷气的物理效果。
- 阀轮任务是本版为了补足锅炉房可交互性做的近似设计，不声称与官方 P8 的阀门/压力流程逐帧一致；已有 `valveWheel` props 仍只是装饰，任务点在其格位附近。
- 锅炉房入口没有新增物理门：玩家仍可在拿到锅炉房钥匙前走进锅炉房，但两只阀轮任务会保持锁定，不能被完成。即“换钥匙”限制的是阀门任务，不是入口碰撞。
- 锅炉房仍是 WebGL 暗色覆层 + 点光（v1.60），2D fallback 未加暗色；Deathmoth 仍是 1 只、通用 hunter AI（v1.59），没有蜂群/巢穴/喷涂罐。
- Level 5 仍缺多厅室酒店、更多编号客房/浴室/镜面、完整 P8 锅炉房流程/电梯；Level 0、Level 1 剩余段、The Hub 细节、Level Fun/37/7/8/0.11/421 与阶段 C–E 仍未完成，全流程远未完成。
- 未执行 git commit/push。
