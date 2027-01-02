# v1.70.0 验证记录（Level 0 平衡陷阱、红室唯一入口、官方式物品栏与理智值）

日期：2027-01-02（Asia/Shanghai）

本版直接回应用户指出的三个问题，并额外查清/修复了无头测试会让真实鼠标瞬移的问题：

1. 红室只能由我们做的 Level 0 塌陷地板进入，随机踩空不能再送红室；
2. 平衡陷阱按原视频重看后改为窄梁 + 按住 Q/E + 失败落入下层楼梯间，不再重置回入口；
3. 隐藏常驻血条/快捷栏，按 I 打开 12 格物品栏，右侧显示脑图标与理智条。

## 1. 参考复核

- B 站 P1「（1）level0教学关卡」，`BV1F2496RE2n`，`cid=41330609159`，195.14 秒；本轮下载到 `artifacts/reference/bili/p1-level0.mp4` 并复核：
  - 1:50–2:06：带方孔的横梁深坑房，人在梁上用 Q/E 保持平衡；
  - 2:10–2:24：对岸有绳子，可救掉下去的队友；绳子需要按住鼠标左键/按 F 操作；
  - 2:36：单人踩空后直接落到下层；
  - 2:38–2:58：下层是更开阔的黄色房间，沿箭头找楼梯；
  - 3:00：白色楼梯间回到通风管一侧。
  - 也可参考 Fandom [Level 0](https://escapethebackrooms.fandom.com/wiki/Level_0) 的 “second layer” 说明。
- 官方物品栏/理智值：
  - [TheGamer](https://www.thegamer.com/escape-the-backrooms-sanity-drain-restore-almond-water-guide/)：打开物品栏，看屏幕右侧的脑图标；脑上方有理智条，理智下降时脑会变形/损坏，空理智即死亡；
  - [Game Rant](https://gamerant.com/escape-the-backrooms-how-restore-sanity/)：同样说明打开物品栏后看右侧脑图标；
  - 操作键 I、物品栏 12 格来自官方攻略/维基的公开说明。这里的脑图标、格子美术和交互是本项目重画，不是官方贴图。

## 2. 改动

### 2.1 红室：随机踩空不再进入

- `shared/room.js` `_triggerFall()`：
  - 删除“达到 `FLOOR_FALL_LEVEL_BANG_LIMIT` 后强制 `RED_ROOM_INDEX`”的分支；
  - 候选目的地过滤掉 `RED_ROOM_INDEX`；当前没有其它合格的随机落层目标时，随机踩空直接不发生；
  - 只有 `_checkRedFall()` 检查 `map.redFall` 时调用 `_enterSpecialLevel(RED_ROOM_INDEX, 'redfloor', ...)`。
- `tests/room.test.js`：旧的“随机踩空进红室/Level !”断言替换为“任何随机 roll 都不能离开当前层、不能进红室”；红室入口仍由 `tests/redfall.test.js` 覆盖。
- 结论：除刻意踩 Level 0 塌陷地板/读档/开发入口外，游戏内红室没有第二条入口。

### 2.2 Level 0 平衡陷阱

- `shared/mapgen.js`：
  - `beamCells` 每格带 `h`/`v` 标记（东西向梁/南北向梁），65 个梁格、16 个方孔；
  - 新增密封的 8×9 下层房间 `balanceRoom.lower`：`x=13..20,z=20..28`，落地格 `(14,27)`，楼梯出口 `(19,20)`，周围整圈墙 `x=12..21,z=19..29`，不会从上层迷宫直接走进去；这些格子也加入 reserved，不再生成物品/任务。
- `shared/room.js`：
  - `balance` 协议新增 `down`（按下/松开）；`_balanceInput(player, key, down)` 只记录按住状态，不再用“点一下 ±0.55”的旧实现；
  - `_updateBalanceRoom()`：
    - 梁格内按离梁中心线的距离判定：只允许 `<0.45m` 的窄带（渲染梁宽 0.72m），不是整格 4m 都能站；
    - 按住 Q 向左倾、按住 E 向右倾（目标 ±0.78），松开/同时按两个时 0.48/s 的单向失稳累积；倾斜超过 ±1.0 就掉下去；
    - 踩出梁带、踩到方孔、倾斜超限都调用 `_dropToPitLower()`，玩家落到 `(14,27)`，保留主任务进度；
    - 站到下层楼梯格 `(19,20)` 调用 `_sendSnapshots` 前把玩家送到上层 `(7,28)`（通风管一侧）；梯子已完成则自动完成 `pitfalls`，所以单人也可走原视频的下层路线；
    - 不再有“回到房间入口 `(7,19)`”的重置函数。
  - 下层楼梯格只在 Level 0 的 `balanceRoom.lower` 里，顶层梁区仍是单层地板；这是引擎单层限制下的同高度密封房间近似，不是严格双层高差。
- `src/game.js`：
  - Q/E 改为 `keydown` 发 `down:true`、`keyup` 发 `down:false`；
  - 窗口失焦、打开物品栏/暂停、切换控制时主动释放 Q/E，避免服务端一直认为按着某个倾斜键；
  - 如果按键在进入梁区前就按住，进入时同步一次按住状态。
- `src/voxel3d.js`：
  - 3D 梁格只画 0.72m 宽的横梁/竖梁，不再是 4m 大板；
  - 新增 `_addPitLowerRoom()`：给下层房间加暗色地板/天花板覆层、三根柱子、北墙楼梯，位置与服务器落点/楼梯一致。
- `src/main.js`：平衡提示改为“按住 Q 向左 / E 向右抵抗失稳”。

### 2.3 官方式物品栏与理智值

- `index.html`：
  - 新增 `#inventory-modal`：左侧 `#inventory-grid` 12 格，右侧 `#inventory-sanity-bar` + 脑 SVG + 状态文字；
  - HUD 增加一个小的 `I 物品栏` 入口（可点击，便于触屏）；
  - 帮助页加入 I 键与物品栏说明。
- `src/styles.css`：
  - `.hud .vitals` 与 `.hud .hotbar` 隐藏，常驻血条/体力/手电/快捷栏不再显示；
  - 新增深色物品栏、12 格、SANITY 条、脑图标及低理智开裂/失真样式；
  - 保留旧 DOM 节点供逻辑/测试读取，但不在默认画面显示。
- `src/main.js`：
  - 新增 `renderInventory()`：按持有数量填充 12 格（五种补给 + 手电筒，其余为空），显示按键、图标、名称、数量；补给按钮可点击使用；
  - 新增 `updateInventorySanity()`：把 SANITY 条宽度、`aria-valuenow`、脑图标 `data-stage` 与状态文字同步到真实 `sanity`；
  - I / Esc 打开关闭；打开时停止游戏控制、释放指针锁定；关闭时恢复指针锁定/拖拽视角；
  - 不再在常驻 HUD 显示理智值；只有物品栏显示理智。
- 单测补的是服务器权威逻辑与落层链；物品栏 DOM/交互由 `e2e-single` 实际打开并断言 12 格、填充数、理智条宽度与脑状态。

### 2.4 无头测试 Pointer Lock 修复（鼠标瞬移/隐形框的原因）

- 根因：Playwright 的 `headless: true` Chrome 在游戏取得 Pointer Lock 时，仍走 Windows `ClipCursor`。它没有可见窗口，但系统光标会被限制到隐藏窗口的矩形里，锁定/释放时还会被瞬移；e2e 在跑全流程时不断进出 Pointer Lock，于是用户看到鼠标瞬移/过不去。
- 最小复现（原始记录在 `docs/verification/pointer-lock-repro-v1.70.0.log`）：
  - 原生 headless Pointer Lock 期间：`clip = 23,102–733,572`，光标从 `1136,1221` 被移到 `378,337`；
  - 释放后：`clip` 恢复全屏，光标跳到 `18,97`。
- 修复：新增 `scripts/virtual-pointer-lock.mjs`，在 e2e context 里用页面内虚拟 `pointerLockElement` / `pointerlockchange` 模拟锁定，不调用原生 `requestPointerLock`；`e2e-single.mjs` 和 `e2e-multiplayer.mjs` 都接入。
- 验证：
  - 虚拟锁探针：页面 `pointerLockElement` 为 `probe`、`document.hasFocus()` 为 true，但系统 `clip` 始终 `0,0–2160,1440`，光标保持 `18,97`；
  - 完整 `e2e-single` 期间采样 `GetClipCursor`，从开始到结束都没有出现非全屏 clip（`docs/verification/pointer-lock-clip-v1.70.0.log`）；
  - e2e 仍可正常完成；`E2E_SINGLE_OK`、`E2E_MULTIPLAYER_OK`。
- 注意：这个修复只改测试浏览器，不改变玩家浏览器里的真实 Pointer Lock 行为；玩家游戏里仍可能因浏览器窗口获得/失去 Pointer Lock 而出现正常的指针锁定/释放。

## 3. 验证

- 单元测试：**129/129**（`docs/verification/unit-v1.70.0.log`；旧 130 条里两条随机红室测试合并为一条）。
- 单机 e2e：`E2E_SINGLE_OK`（`docs/verification/e2e-single-v1.70.0.log`）：
  - `inventory modal: 12 slots + brain sanity meter`；
  - `balance fall landed in lower section at (14,27)`；
  - `lower stair completed the balance task without resetting to the entry`；
  - `puzzle-hub-matchcolumns` / `puzzle-hub-powergate` / 全流程其它段保持通过。
- 联机 e2e：`E2E_MULTIPLAYER_OK`（`docs/verification/e2e-multiplayer-v1.70.0.log`）；含 `host balance room crossing synced to guest`、`host revived in poolrooms level`。
- 构建（`docs/verification/build-v1.70.0.log`）：
  - `dist/index.html` **1,408,470 B**；
  - `play.html` / `后室回声_双击即玩.html` 各 **12,105,501 B**。
- 部署：
  - 旧 pid 20252 → 新 pid **17144**；
  - `/api/health`：`{"ok":true,"name":"backrooms-echo","rooms":1,"players":0,"uptimeSeconds":0}`；`saves/` 1 个真实存档；
  - 公网 HTTP 200，页面长度 **1,348,665** 字符，含 `v1.70.0`、`v1.70 LEVEL 0 平衡陷阱与官方物品栏`（`docs/verification/public-page-v1.70.0.log`）。
- 截图：
  - `docs/screenshots/174-inventory-sanity-v170.png`：I 打开的 12 格物品栏 + 脑图标/理智条；
  - `docs/screenshots/175-l0-balance-narrow-beams-v170.png`：窄梁/深坑房的真实画面；
  - `docs/screenshots/176-l0-pit-lower-v170.png`：踩空后落入的下层房间；
  - 另有探针/对照图在 `artifacts/mouse-recording/`，仅作证据，不进游戏包。

## 4. 诚实边界

- 下层房间是同一平面上的密封 8×9 房间，不是真正的上下两层几何；没有严格的竖向坠落动画、下层大体量迷宫或绳子救援（多人队友被拉回来）。原视频里的 Q/E 手感、镜头晃动与下层的开放布局仍是近似。
- 平衡梁的梁格数量/位置按抽帧重建，不等于官方原地图的逐格布局；Q/E 物理是自制的按住倾斜模型，不是官方内部参数。
- 物品栏是 12 格结构 + 右侧脑图标/理智条的官方**结构**近似；脑图标、格子外观和状态字是本项目重画。目前只有五种补给 + 手电筒会占格，没有官方全部可携带物品种类，也不是逐像素复刻。
- 随机踩空当前没有合格的落层目标，因此不会把玩家送进任何特殊层；这是“红室只能由塌陷地板进入”的直接结果。
- Level 1 白色房间群/完整 Hub 隧道、其余层、绳子救援与全流程覆盖仍未完成。

## 5. 本轮相关文件

- `shared/room.js`、`shared/mapgen.js`、`shared/config.js`
- `src/game.js`、`src/main.js`、`src/voxel3d.js`、`src/styles.css`、`index.html`
- `tests/balance-room.test.js`、`tests/room.test.js`
- `scripts/e2e-single.mjs`、`scripts/e2e-multiplayer.mjs`、`scripts/virtual-pointer-lock.mjs`
- `scripts/e2e-single.mjs` 新增物品栏/下层路线断言；`docs/verification/` 与 `docs/screenshots/` 归档见上。
