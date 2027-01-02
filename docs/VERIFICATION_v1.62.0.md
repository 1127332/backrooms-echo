# v1.62.0 验证记录（Level 5 锅炉房物理挂锁门）

日期：2027-01-02（Asia/Shanghai）

长期全流程 goal 的增量，同时补齐 v1.61 记录里“锅炉房没有物理门”的边界：走廊与锅炉房之间现在有一扇真实的挂锁铰链门，柜台用 3 份飞蛾果冻换到锅炉房钥匙后解锁，再按 E 才能进入。

## 1. 改动

- `shared/mapgen.js`：
  - `carveTowerHotel` 将锅炉房入口格 `(boiler.entranceX, boiler.z0) = (21,37)` 设为墙；出口不再依赖可达性随机选择，而在 `towerhotel` 布局中强制为锅炉房 `(boiler.x0,boiler.z0)=(15,37)`，避免封门把出口移出锅炉房。
  - `generateMap` 的 hotel 布局新增真实 `sideDoors` 项 `boiler-door`：
    - `kind='boilerDoor'`、cell `(21,37)`、wallZ=1、`panelZ=doorWorld.z-1.992`（面向走廊）；
    - `locked:true`、`unlockTaskType:'hoteltrade'`、自定义 `lockMessage='锅炉房被挂锁锁住了 · 先用 3 份飞蛾果冻在柜台换锅炉房钥匙'`、label `锅炉房`。
  - seam 禁区加入锅炉房矩形与阀门格；锅炉房门格不再可能被随机缝合走廊绕开/清开。
  - 修正入口墙格写入坐标（`meta.boiler.entranceX`，不是 `meta.entranceX`），并移除调试日志。
- `shared/room.js`：
  - 锁定门提示优先使用 `door.lockMessage`；锅炉门不再误报“先输入旅馆门码”。
  - `_completeTask` 的解锁逻辑从仅 `hotelcode` 推广为通用：“任何 `locked && unlockTaskType === task.type` 的侧门都会解锁”，因此 `hoteltrade` 解锁锅炉门、`hotelcode` 仍解锁 235 号房门。
  - 开门 toast 对 `boilerDoor` 使用“门后是一间暗色的锅炉房。”
- `src/game.js`：客户端锁定门交互提示优先显示 `sideDoor.lockMessage`，不再对所有锁门写死 235 门码提示。
- `scripts/e2e-single.mjs`：
  - 在 201 号客房门按 E 前等待 `controlActive`（修复截图/传送后指针锁尚未恢复导致 E 未发送的测试时序问题，非服务端门逻辑问题）。
  - Level 5 任务全部完成后，实际把玩家移到 `boiler-door` 面板前，通过 Room `interact + doorId` 打开门并等待 `door.opened && grid[door]=0`，截图 `v162-boiler-door-open`、日志 `opened real boiler door after hotel trade`，然后才离开本层。
- 测试：
  - `tests/hotel.test.js` 更新：开店门后的可达性网格包含所有 sideDoors；v1.60 测试改为“入口初始墙 + 门锁 + 开门后可达出口”。
  - 新增 v1.62 用例：`boiler-door` 初始锁定且格子为墙；未交易前 E 被拒；收 3 份果冻并完成 hoteltrade 后门解锁；E 开门后状态 open、格子为 0、锅炉房阀门任务从出生点可达。
  - `tests/mapgen.test.js` 的 exit 距离断言改为“打开所有门后”的可达网格，不要求锁门在初始网格中可达。
  - 全量单测 **124/124**。

## 2. 验证

- 单元测试 **124/124** 通过（`docs/verification/unit-v1.62.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `opened real 201 号客房 with E`、两次 `completed direct task boilervalve`、`opened real boiler door after hotel trade`、`恐怖旅馆 cleared`）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`；`docs/verification/e2e-multiplayer-v1.62.0.log`）。
- 截图：`docs/screenshots/165-level5-boiler-door-open-v162.png`（锅炉房门已打开，HUD 显示“关上门 锅炉房”与 11/11 任务目标，门后为暗色锅炉房）。
- 构建：`dist/index.html` **1,375,963 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,072,994 B**；离线单文件外部 JS/CSS 引用 0。
- 部署：旧 pid 25384 → 新 pid **22228**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,319,235** 字符，含 `v1.62.0`、`v1.62 Level 5 锅炉房挂锁门`。

## 3. 诚实边界

- 锅炉门是通过 `hoteltrade` 任务解锁的实体门，玩家在交易前无法穿过入口格；但锅炉房内两只 `boilervalve` 仍是直接按 E 的近似任务，不是调压/看温度计的顺序谜题（v1.61 边界不变）。
- 门/门框沿用通用铰链门模型，没有独立锅炉房金属门美术/音效；开门后仍可用 E 关闭并恢复墙格。
- 锅炉房仍是 WebGL 暗色覆层 + 点光（v1.60），2D fallback 仍为酒店主题；Deathmoth 仍是 1 只通用 hunter AI（v1.59），没有蜂群/巢穴/喷涂罐。
- Level 5 仍缺多厅室酒店、更多编号客房/浴室/镜面、可交互温度计/仪表、喷气/蜂巢与完整 P8 流程；Level 0、Level 1 剩余段、The Hub 细节、Level Fun/37/7/8/0.11/421 与阶段 C–E 仍未完成，全流程远未完成。
- 本轮还修复了 e2e 的 pointer-lock 时序（201 门步骤）；产品逻辑未绕过真实 E 交互。
- 本轮随后按用户明确要求提交并推送到 GitHub；`交付` 目录旧文件清理情况见仓库操作记录。
