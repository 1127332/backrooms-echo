# v1.57.0 验证记录（The End 录像带按人数缩放）

日期：2027-01-02（Asia/Shanghai）

长期全流程 goal 的增量。官方/社区资料确认 The End 需要收集 **单人 24、双人 32、3–4 人 48** 盒录像带（本版对 5–6 人按 48 封顶）。本轮把地图柜位扩为 48 个，由 Room 在进入 The End 时按队伍人数保留相应数量并设置目标；v1.56 的 90 秒熄灯阶段保留。

## 1. 改动

- `shared/config.js` `LEVELS[26]`：
  - `vhsTapes: 48`（地图/上限），新增 `vhsSolo: 24`、`vhsDuo: 32`、`vhsFull: 48`；
  - 描述更新为 24/32/48 按人数缩放 + 90 秒熄灯；`endBlackout: 90` 保留。
- `shared/mapgen.js` `makeTheEndMeta`：VHS 柜位扩为东西两侧 `z=4..27` 的 48 个位置（每 z 西侧 `{x:1,z}`、东侧 `{x:size-2,z}`），任务格仍为 `(19,1)`，地图尺寸 39、无怪物、出口位置不变。
- `shared/room.js` `_loadLevel`：
  - 在 items 映射后计算 `this.vhsNeed`：`party <= 1 → 24`、`party === 2 → 32`、否则 `48`（5–6 人封顶 48）；
  - 过滤 `type === 'vhs'` 的 items，只保留前 `vhsNeed` 盒（单人 24、双人 32、3+ 人 48），柜体随被裁剪的 item 一并移除；
  - objectives 的 `needVhsTapes = this.vhsNeed || config.vhsTapes || 0`；前台锁文案/归档/90 秒熄灯逻辑沿用 v1.56。
- 测试：
  - `tests/theend.test.js` 更新为 48 个地图柜位、48 个唯一坐标、首尾 `(1,4)`/`(37,27)`、单人需求 24；
  - 新增用例：1/2/3/4/6 人队伍分别 needVhsTapes 与 VHS item 数量为 24/32/48/48/48；
  - 原有“归档后 90 秒熄灯→倒计时归零通电”断言保留，solo 归档测试改为 24 盒。
- e2e：`scripts/e2e-single.mjs` The End 段改为收集单人全部 VHS（不再等待固定 8），并保留 90 秒熄灯跳过；日志/截图名同步。未改 e2e 流程中其它层级。

官方/社区依据：
- <https://escapethebackrooms.fandom.com/wiki/The_End>：The End 目标为 24 tapes（single player）、32 tapes（2 players）、48 tapes（3 or 4 players）。
- <https://igamemag.com/escape-the-backrooms-codes/>：The End 收集数量为 24 solo / 32 two players / 48 three or more。

## 2. 验证

- 单元测试 **118/118** 通过（`docs/verification/unit-v1.57.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `collected all solo VHS tapes; The End front desk unlocked`、`skipped The End 90s blackout for e2e`、`终章 cleared`）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`；`docs/verification/e2e-multiplayer-v1.57.0.log`）。
- 构建：`dist/index.html` **1,367,755 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,064,786 B**；离线单文件外部 JS/CSS 引用 0。
- 部署：旧 pid 11128 → 新 pid **17980**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,312,849** 字符，含 `v1.57.0`、`v1.57 The End 录像带按人数缩放`。

## 3. 诚实边界

- 人数在进入 The End 加载关卡的那一刻确定；玩家在层内中途加入/离开/阵亡不会动态重算 `vhsNeed` 或补回/移除 VHS。正常“大厅组队 → 开始”流程按开局队伍人数生效。
- 48 个是地图预置柜位上限；单人/双人会把多余 VHS 连同柜体过滤掉，不是保留全部 48 个空柜后重新分布；未做不同人数下的柜位密度/位置重排。
- 5–6 人“按 48 封顶”是本版选择（资料只确认到 3–4 人 48）；未找到 5–6 人独立官方数值。
- 90 秒熄灯仍只有计时锁出口 + HUD 倒计时，没有灯全灭视觉、追逐实体、独立音效；The End 仍是无尽图书馆开放大厅简化版，没有完整书架迷宫、前台 PC UI 细节与 VHS 播放内容。
- The Hub 隧道仍是方块化骨架；Level 1 白色房间群/完整枢纽隧道、Level 0 全层布局、Level 5 完整酒店/P8 暗锅炉房/Deathmoth、Level Fun/37/7/8/0.11/Level 421 与阶段 C–E 仍未完成；全流程远未完成。
- 未执行 git commit/push。
