# v1.65.0 验证记录（Level 0 手电筒拾取）

日期：2027-01-02（Asia/Shanghai）

按桌面 Level 0 抽帧里“这里面有一个手电筒”的线索，把原来开局自带的手电改为 Level 0 找到后才能使用。没有新增手电筒玩法之外的内容。

## 1. 改动

- `shared/config.js` `ITEM_INFO` 新增 `flashlight`（名称/描述/颜色，任务物品标记）；Level 0 描述补充“开局没有手电筒，先在起点柱廊左侧柜子找到”。
- `shared/mapgen.js`：
  - 在起点柱廊左侧墙边的柜子 `(1,3)`（wall [-1,0]）固定放置一个 `flashlight` 拾取物；由 `addSafeRoomItem` 生成可开柜容器。
  - 曼尼拉房间原有补给/文件不变。
- `shared/room.js`：
  - 玩家新增 `hasFlashlight` 状态，默认 true；`_loadLevel(resetInventory)` 时 Level 0 设为 false，非 Level 0 设为 true；非 L0 层总是自动拥有手电。
  - `_tryPickup`：`flashlight` 物品拾取后设置 `player.hasFlashlight = true`，不进入普通背包；toast 显示“按 F 开关手电”。
  - `state` 消息中 `wantFlash` 需要 `hasFlashlight` 才生效；update 中无手电时强制关闭 wantFlash/flash。
  - `you` 快照新增 `hasFlashlight`。
- `src/game.js`：`self.hasFlashlight` 初始/同步；`toggleFlash()` 在未找到手电时提示“还没找到手电筒 · 先在 Level 0 的房间里找一找”；`applyYou` 收到无手电状态时强制关闭光照。
- `src/voxel3d.js`：新增 `flashlight` 道具的 3D 模型（机身、灯头、镜片、黄色灯带/发光）。
- `src/textures.js`：新增 `item:flashlight` 2D 像素图标与 case 分支。
- `scripts/e2e-single.mjs`：在 F 键盘测试前用现有拾取流程从起点柜子拿到 `flashlight`，日志输出 `found flashlight; F enabled`。
- 测试：
  - 新增 `tests/flashlight.test.js`：Level 0 初始无手电、F 被拒；`(1,3)` 柜子存在且靠墙；拾取后 `hasFlashlight=true` 且可开灯/耗电；非 L0 层自动拥有。
  - 全量单测 **130/130**。

## 2. 验证

- 单元测试 **130/130** 通过（`docs/verification/unit-v1.65.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `carried objective item flashlight i5`、`found flashlight; F enabled`，随后 F 键手电测试通过）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`）。
- 构建：`dist/index.html` **1,382,530 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,079,561 B**；外部 JS/CSS 引用 0。
- 部署：旧 pid 24732 → 新 pid **18752**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,324,853** 字符，含 `v1.65.0`、`v1.65 Level 0 手电筒拾取`。

## 3. 诚实边界

- 手电筒放在 Level 0 起点柱廊左侧的普通柜子 `(1,3)`，不是抽帧里那间独立白色“手电筒房”；白色小房间/黄色楼梯未复刻。
- 新增的是单只手电筒拾取与 F 键门控，没有拾取动画/独立音效；从非 L0 层直接开始（或正常推进到非 L0）会自动拥有手电，不会要求重新寻找。
- 手电电量消耗仍是原有逻辑，只受 `hasFlashlight` 限制；2D fallback 图标为新增像素图，不改变其它道具。
- Level 0 的完整实机布局/主走廊/更多分支、Level 1/2 剩余细节、Level 5 完整酒店/P8 流程及其它层仍未完成；全流程远未完成。
- 本轮修改随后提交并推送到 GitHub `main`。
