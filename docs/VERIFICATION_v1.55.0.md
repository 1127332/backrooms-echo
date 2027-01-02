# v1.55.0 验证记录（Level 2 管道梦：蒸汽喷口周期伤害）

日期：2027-01-02（Asia/Shanghai）

长期全流程 goal 的增量。按 Level 2 实机/资料里的蒸汽喷口补上可躲避的周期危险；Level 2 的走廊、左侧 Level 3 出口、主廊死路与身后 Smiler 追击保持不变。

## 1. 改动

- `makePipeDreamsMeta` 新增 `steamVents`：主走廊上 5 个喷口 `x=12,20,28,36,44`，z 在两条管道道（mid/mid+1）之间交替；对应 5 个 `specialProps(type='steamVent')`。
- `src/voxel3d.js` 新增 `buildSteamVentModel` 并注册；`src/textures.js` 新增 2D 像素 fallback 并注册（低配可显示）。
- `shared/room.js` 新增 `_updateSteamVents()`，在 Room.update 中调用：
  - 周期 5 秒，其中前 1.5 秒为高温窗口；
  - 玩家站在喷口格内且 `spawnProtection<=0`，每 0.65 秒扣 6 生命/4 理智并 toast 提示，同时广播 `steamVent` 事件；
  - 走廊两格宽，切到另一条管道道或等窗口过去即可躲开；
  - 死亡/保护期/其他层不会受伤。
- 测试：`tests/pipedreams.test.js` 追加 v1.55 用例（5 喷口/实体、走廊格、热窗口掉血、非热窗口安全、切道不受伤）；`src` 2D/3D 实体 fallback 同时完成。

## 2. 验证

- 单测 **117/117** 通过（`docs/verification/unit-v1.55.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `枢纽 cleared`、`管道梦 cleared`）；`e2e-multiplayer` 通过（`docs/verification/e2e-multiplayer-v1.55.0.log`）。
- 构建：`dist/index.html` **1,365,834 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,062,865 B**。
- 部署：旧 pid 21480 → 新 pid **26592**；`/api/health` `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,311,409** 字符，含 `v1.55.0`、`v1.55 Level 2 蒸汽喷口`。

## 3. 诚实边界

- 喷口是固定周期 5s/1.5s 的统一循环，不是实机每个喷口独立节奏/声效/粒子；没有喷射动画（只有静态喷口实体 + 受击提示），客户端没有蒸汽烟雾粒子（仅有 steamVent 事件/提示）。
- Level 2 仍没有完整实机废弃公共/管理区、手电拾取与黑暗段细节；仍是两格管道走廊+侧出口。
- 其它层：The Hub 隧道仍为方块化骨架、Level 1 白色房间/完整枢纽隧道未做完、Level 0 全层布局未重排、Level 5 完整酒店/P8 暗锅炉房/Deathmoth 未做，The End/Level Fun/Level 37/Level 7/8/0.11/Level 421 与阶段 C–E 未完成；全流程远未完成。
- 未执行 git commit/push。
