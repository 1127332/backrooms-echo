# v1.56.0 验证记录（The End 90 秒熄灯阶段）

日期：2027-01-02（Asia/Shanghai）

长期全流程 goal 的增量。给 The End 补上实机差异里的约 90 秒熄灯计时；24/32/48 盒按人数缩放仍未做，其他布局/熄灭视觉也未做。

## 1. 改动

- `LEVELS[26]` 新增 `endBlackout: 90`，更新 The End 描述（归档后进入 90 秒熄灯，之后正门才通电）。
- `Room.objectives` 新增 `endBlackoutNeed / endBlackoutRemaining / endBlackoutStarted`。
- `_checkPower()`：在原有任务/资源 ready 且尚未 powered 时，若 `endBlackoutNeed>0`：
  - 第一次进入时设置 `endBlackoutStarted=true`、`endBlackoutRemaining=90`，toast “灯光熄灭 · 在黑暗中撑过 90 秒，图书馆出口才会解锁”，返回 false（出口保持锁定）；
  - 只要剩余 >0 继续返回 false；归零后才 powered=true。
- `Room.update(dt)`：`endBlackoutStarted && !powered && remaining>0` 时按 dt 递减，归零时 `_checkPower(true)` 并发送快照。
- `src/main.js` 目标栏新增：`灯光熄灭 · 撑过剩余 N 秒，图书馆正门才会解锁`。
- `scripts/e2e-single.mjs` 在 level 26 完成全部任务后等待 `endBlackoutStarted`，测试中直接把 `endBlackoutRemaining=0` 并 `_checkPower(true)` 跳过 90 秒（与 Motion 100 秒同样处理），随后继续 `终章 cleared`。
- 新单测/更新：theend.test 断言归档后 `powered=false`、`endBlackoutStarted=true`、remaining=90；将 remaining 设为 0.1 后 `room.update(0.2)` 归零并 `powered=true`；co-op helper 增加 endBlackout 跳过。

## 2. 验证

- 单测 **117/117** 通过（`docs/verification/unit-v1.56.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `skipped The End 90s blackout for e2e`、`终章 cleared`）；`e2e-multiplayer` 通过（`docs/verification/e2e-multiplayer-v1.56.0.log`）。
- 构建：`dist/index.html` **1,367,049 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,064,080 B**。
- 部署：旧 pid 26592 → 新 pid **11128**；`/api/health` `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,312,379** 字符，含 `v1.56.0`、`v1.56 The End 90 秒熄灯`。

## 3. 诚实边界

- 目前只实现了 90 秒计时锁出口 + 目标栏倒计时；没有熄灯期间的黑暗画面/灯全灭效果、没有新增追逐实体或事件演出、没有专门音效；模式与 Motion King 计时相似但无独立 Boss。
- 24/32/48 盒按人数缩放未实现（仍是固定 8 盒）；The End 仍是无尽图书馆开放大厅简化版，没有完整书架迷宫/VHS 实体/前台 PC 交互细节。
- The Hub 隧道、Level 1 白色房间/完整枢纽隧道、Level 0 全层、Level 5 完整酒店/P8 暗锅炉房/Deathmoth、Level Fun/37/7/8/0.11/Level 421 与阶段 C–E 未完成；全流程远未完成。
- 未执行 git commit/push。
