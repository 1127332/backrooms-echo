# v1.71.0 验证记录（Level 0 平衡梁放绳救援）

日期：2027-01-02（Asia/Shanghai）

v1.70 已把平衡陷阱的窄梁、按住 Q/E、下层落点和楼梯回程补齐；原视频 P1 里还有一段明确的联机机制：走到通风管一侧的人可以把绳子放进坑里，掉到下层的人抓住绳子爬回来。本版补上这件原视频里的功能。

## 1. 参考

- B 站 P1「（1）level0教学关卡」，`BV1F2496RE2n`，`cid=41330609159`，195.14 秒，已在 v1.70 下载并复核：
  - 2:10–2:24：对岸有绳子；玩家放绳，掉下去的队友按 F 沿绳爬回来；
  - 2:36–3:00：单人踩空后走下层楼梯，也可回到通风管一侧。
- Fandom [Level 0](https://escapethebackrooms.fandom.com/wiki/Level_0) 也提到对岸有 Rope，可用来救掉下去的队友。

## 2. 改动

### 2.1 服务器权威状态

- `shared/room.js`：
  - `objectives.pitRopeLowered`（默认 false）随房间存档保存；
  - 新增 `_balanceRopeState(player)`：
    - `nearTop`：Level 0、`pitfalls` 已完成、玩家距离对岸终点 `(7,28)` 不超过 2.4m；
    - `atLower`：玩家在下层房间 `x=13..20,z=20..28`，且距落点 `(14,27)` 不超过 2.4m；
  - 新增 `_tryBalanceRope(player)`：
    - 对岸玩家再次按交互：切换 `pitRopeLowered`，广播提示并发送快照；
    - 下层落点玩家在绳子已放下时：交互后把玩家送回上层终点 `(7,28)`；如果梯子已完成而 `pitfalls` 尚未完成，也会自动完成任务；否则只同步位置；
    - 下层玩家在绳子未放下时：不发位置变化，只提示等上层放绳或走楼梯；
  - `interact` 消息新增 `rope:true` 通道，`_tryInteract` 头部调用 `_tryBalanceRope`；
  - `you` 快照新增 `ropeCanLower`、`ropeCanClimb`、`ropeLowered`，只对当前玩家有效；
  - 绳子不新增 Team 任务，不改变 Level 0 的 2 个任务和电梯/出口供电逻辑。
- 对存档的影响：`objectives` 本来就在 `ROOM_FIELDS` 中，`pitRopeLowered` 随其序列化/恢复；旧存档没有该字段时按 false 处理。

### 2.2 客户端提示与交互

- `src/game.js`：
  - `self` 新增 `ropeCanLower/ropeCanClimb/ropeLowered`，从 `you` 快照读取；
  - `tryInteract()` 在普通任务前先处理绳子：对岸玩家按 E 发 `{t:'interact', rope:true}`，下层玩家按 E 发同一消息；
  - `_computeHint()` 优先显示：
    - 下层且绳子已放下：`E 抓住绳子 · 按 E 爬回通风管一侧`；
    - 对岸：`E 放下绳子` / `E 收回绳子`，并说明下层队友可按 E 爬回。
  - 未放绳时下层没有“抓绳”提示，仍然可以走楼梯。
- HUD 用的仍是现有 `#interact-prompt`，没有增加新的常驻面板。

### 2.3 3D 绳子视觉

- `src/voxel3d.js`：
  - 在通风管一侧终点附近生成盘绳（多个 Torus 叠圈）；
  - `objectives.pitRopeLowered` 为 true 时盘绳隐藏，终点边缘显示一段向下垂入坑的绳子（绳身 + 绳结）；
  - 绳子不参与物理碰撞和服务器判定，只是可读的状态指示。

### 2.4 测试

- 新增 `tests/pit-rope.test.js`：
  1. 对岸玩家已完成 `pitfalls` → 下层队友未放绳时不能爬 → 对岸 E 放绳 → 下层队友 E 后回到 `(7,28)`；再验证可收回再放下。
  2. 未完成过梁任务时，即使站在终点也没有 `nearTop` 放绳提示；绳索提示只在 Level 0 提供。
- `scripts/e2e-multiplayer.mjs` 新增真实联机场景：
  - host 已在通风管一侧、guest 放到下层落点；
  - host 按 E 放绳 → guest 看到 `ropeCanClimb` → guest 按 E → guest 回到上层并继续通关；
  - 日志：`host balance room crossing synced to guest`、`pit rope lowered by host; guest climbed back to the vent side`、`E2E_MULTIPLAYER_OK`。
- 单机 e2e `e2e-single` 仍通过：下层楼梯/完成 `pitfalls`/出口流程未受绳子影响。

## 3. 验证

- 单元测试：**131/131**（`docs/verification/unit-v1.71.0.log`）。
- 单机 e2e：`E2E_SINGLE_OK`（`docs/verification/e2e-single-v1.71.0.log`）。
- 联机 e2e：`E2E_MULTIPLAYER_OK`（`docs/verification/e2e-multiplayer-v1.71.0.log`），含 `pit rope lowered by host; guest climbed back to the vent side`。
- 构建：
  - `dist/index.html` **1,412,209 B**；
  - `play.html` / `后室回声_双击即玩.html` 各 **12,109,240 B**（`docs/verification/build-v1.71.0.log`）。
- 部署：
  - 旧 pid 17144 → 新 pid **22008**；
  - 公网 HTTP 200，页面 **1,351,920** 字符，含 `v1.71.0`、`v1.71 Level 0 平衡梁放绳救援`（`docs/verification/public-page-v1.71.0.log`）。
- 测试 harness 继续使用 v1.70 的页面内虚拟 Pointer Lock；无头 Chrome 不会调用系统 `ClipCursor` 去抢真实鼠标。

## 4. 诚实边界

- 绳子不是可拾取物品，也不进 12 格物品栏：走到对岸且 `pitfalls` 完成后，对岸玩家即可按 E 放绳；这与原视频里对岸出现绳子/放绳的流程接近，但没有做“拾起绳子”这一步。
- 交互键是 E，不是原版的鼠标左键/F；没有抛物线、绳长物理或逐步拉绳动画，也没有“按住不放把人拉上来”的持续输入。下层爬绳是服务器把玩家送到上层终点，属于瞬时救援。
- 只有一根共享绳子、一个 `pitRopeLowered` 状态；绳子放下的位置固定在对岸终点附近；下层必须在落点 `(14,27)` 附近才能抓绳。上层玩家不在终点附近时，绳子的放/收不生效。
- 下层仍是单层引擎的同高度密封房间（v1.70 边界不变）；绳子视觉只是状态提示，不参与碰撞。
- 其它层、官方完整 Level 0 地图、其余实体与全流程仍未完成。
