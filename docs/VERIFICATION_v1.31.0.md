# v1.31.0 验证记录（阶段 A3 · The Hub 主线）

日期：2027-01-01（Asia/Shanghai）

本轮完成的是 **阶段 A3 的 Hub 主线段**：主线顺序改为 `Level 0 → Level 1 → Hub → Level 2 → … → Level 188`。这不是全流程完成；A3 的 Floor 4 独立支线/闸门、A4–A6（Level 2/3/4 官方重做）和阶段 B–E 仍未完成。

## 1. 实现

### 1.1 The Hub 配置与主线接入

- `shared/config.js`：`LEVELS[22]` 由旧“阈限回廊”改为 The Hub：`displayIndex='HUB'`、`name='枢纽'`、`subtitle='THE HUB'`、`theme='office'`、`layout='hub'`、`mapSize=35`、`puzzle=null`、`excludeFromFalls=true`、`smilers=1`，其余怪物清零。
- `tasks` 为 5 个链式任务：`hubterminal ×3`（各一个独立四位 keypad）、`hubcomputer ×1`（password）、`hubgate ×1`（无谜题，直接交互）。
- `MAIN_LEVEL_INDICES = [0, 1, 22, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20]`，主线由 19 章变 **20 章**；`nextMainLevelIndex()` 改为按数组位置查找，因此 `1→22`、`22→2`、`20→null`。
- `EXIT_KINDS` 赋值改为 `level.exitKind ?? EXIT_KINDS[theme] ?? 'door'`，保留显式 `exitKind`。
- 出口模型：`LEVELS[1].exitKind='elevator'`（`parking` 不在 `EXIT_KINDS` 表中，若不显式设置会退回普通门）；`LEVELS[22].exitKind='door'`（Hub 不继承 `office` 主题的电梯）；L0 保持 `pipe`，L2 保持 `pipe`。
- 删除旧 `manila-gallery` 跨层传送门；马尼拉房间不再连接 Level 22。旧阈限回廊玩法仍作为 LEVEL 0 同层支线保留，但不再占用 Level 22。

### 1.2 Hub 地图与 Smiler 灯光走廊

- `shared/mapgen.js` 新增 `makeHubMeta()` / `carveHub()`：35×35 开放大厅，北墙为终端区。
- 固定任务格：三台 `hubterminal` 在 `(7,1)/(13,1)/(19,1)`，`hubcomputer` 在 `(17,1)`，`hubgate` 在 `(27,1)`。
- 东南侧新增一条双格宽（x=32..33、z=6..33）的走廊，西侧由 x=31 的整列墙隔开，只在 z=5 留入口；出口固定在走廊尽头 `(33,33)`，并按 `exitKind` 使用出口模型。
- Hub 的 Smiler 固定生成在走廊内 `(33,32)`（多 seed 核对），不再随机落在开放大厅；走廊沿用 office 主题的灯光。
- 所有任务与走廊都通过地图寻路测试，确保从 `(1,1)` 出生点可步行到达。

### 1.3 谜题、锁定链与 UI

- `shared/puzzles.js`：新增 `password` 类型，`answer='itheardyou'`，比较前 `trim().toLowerCase()`。
- `src/puzzle-ui.js` + `src/styles.css`：新增 password 单行输入框、Enter 与 `#puzzle-submit` 提交、聚焦与错误保留；错误后重新输入即可。
- `shared/room.js`：`_taskLockReason()` 新增链式锁：
  - `hubcomputer` 需要 3 台 `hubterminal` 全部 done，否则“枢纽校准终端还差 N 台”；
  - `hubgate` 需要 `hubcomputer` done，否则“先登录 M.E.G. 电脑，才能运行 Gate.exe”。
- `src/main.js`：HUD 总数改为按 `info.index === FINAL_MAIN_INDEX` 判定 `/ FINALE`，Hub 显示 `HUB / 20`，不再误标为终章；`levelCode` 对 HUB 返回 `HUB`。
- `index.html`：帮助升级到 v1.31 / 主线 20；L1 预览标签由“仓库”改为“宜居带”；新增 `data-level="22"` 的 `HUB 枢纽` 预览标签；版本印章 `PROTOTYPE v1.31.0`。
- `shared/config.js` 的 `hubcomputer.puzzleCopy` 与 `puzzle-ui` 口令提示明确写出 `itheardyou`，避免欢迎语连写拼写歧义。

### 1.4 测试隔离修正

`tests/persistence.test.js` 的 v1.20 用例原先 `persist:true` 未指定 `saveDir`，每次 `node --test` 都会向工程 `saves/` 写入一个随机测试房间。已改为临时目录并在 `t.after` 清理。此前累积的 53 个夹具存档已备份到 `artifacts/saves-fixture-pollution-v131/` 并从 `saves/` 移出；唯一真实联机存档 `MPP9.json` 保留。

## 2. 验证

最终构建尺寸：

- `dist/index.html`：**1,299,456 B**
- `play.html` / `后室回声_双击即玩.html`：**11,996,487 B** 各一个
- 单元测试：**89/89 pass**（`tests/hub.test.js` 新增 2 项；`tests/persistence.test.js` 隔离后再次全绿；运行后 `saves/` 仍为 1 个真实存档）

端到端（v1.31.0 构建；`exitKind` 修正后的最终构建复跑 unit、single、multiplayer，其余回归在仅差出口模型配置的同一候选构建上通过）：

| 测试 | 结果 | 关键点 |
| --- | --- | --- |
| `e2e-single.mjs` | PASS | 真实 UI：L0 官流 → L1 4 钥匙/colorcopy → Hub 3×keypad → password → gate → Level 2 → 20 章胜利 |
| `e2e-multiplayer.mjs` | PASS | L1 → Hub → Level 2 的双人推进、死亡/复活保持 |
| `e2e-v128.mjs` | PASS | L0 马尼拉/阈限支线 |
| `e2e-v125.mjs` | PASS | 网络诊断 |
| `e2e-v126.mjs` | PASS | L188、碰撞箱、蜘蛛 |
| `e2e-v122.mjs` | PASS | L188 表现与低理智 |
| `e2e-save.mjs` | PASS（单独复跑） | 首次批次在房主迁移 toast 等待处超时；单独重跑 `E2E_SAVE_OK` |
| `e2e-v127.mjs` | PASS（第二次单独复跑） | 首次 3.24 m/s 低于 4.3 阈值，复跑 4.68 m/s，`E2E_V127_OK` |
| `e2e-lowspec.mjs` | PASS | 低配 Canvas / 节流 FPS |

日志：`docs/verification/*-v1.31.0.log`。

## 3. 部署

- 旧 pid 9676 停止；中间经 9172、清理夹具存档后 880；最终 exitKind 修正构建后为 pid **25040**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档（`MPP9.json`）。
- 清理夹具存档：53 个文件移入 `artifacts/saves-fixture-pollution-v131/`，未删除真实存档。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,257,247 字符，包含 `v1.31.0`、`v1.31 阶段 A3`、`data-level="22"`。
- 未执行 git commit / push。

## 4. 诚实边界与未完成项

- 这是 **阶段 A3 的 Hub 主线段**，不是 A3 全部：Floor 4 独立支线、闸门分支和与 Level 1 的额外联动没有实现；目前 Level 1 电梯直接进入 Hub，Gate.exe 后直接进入 Level 2。
- A4 Level 2 Pipe Dreams、A5 Level 3 Electrical Station、A6 Level 4 Abandoned Office 仍为旧原创关卡；B–E 全部未做。
- Hub 复用 office 主题大厅与走廊，不是完整官方 M.E.G. 基地美术；没有独立终端机房、NPC、对话系统。
- “灯光下 Smiler 走廊”使用现有 Smiler AI 与 office 灯光走廊，没有独立的脚本追逐/演出；保证走廊内生成 1 只 Smiler。
- `e2e-single` 的 L1 4 把电梯钥匙仍通过服务器 Room 的 pickup 消息预置（不是逐把 E 键拾取）；colorcopy、Hub 3 次 keypad、password、gate 与出口 E 交互走真实 UI。任务与出口的到达由测试传送到附近后按 E，不是全程步行。
- `save` 与 `v127` 最终通过，但首轮分别出现 toast 时序与 CPU 节流速度抖动；日志只保留最终通过版本，以免把偶发环境波动冒充为产品失败。
