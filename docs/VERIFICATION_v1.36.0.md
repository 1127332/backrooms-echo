# v1.36.0 验证记录（阶段 B1b · Level 5 恐怖旅馆画像墙）

日期：2027-01-02（Asia/Shanghai）

本轮补完上一版 Level 5 的官方缺口之一：**旅馆画像墙的“从年轻到老排序”**。至此恐怖旅馆主线包含 3 份飞蛾果冻 → 柜台换钥匙 → 画像排序 → 三段门码 17564 / 05938 / 89472 → 出口通电。仍不是完整官方 Level 5：完整客房/走廊迷宫、锅炉房内部与更多旅馆分支未做。

## 1. 实现

- `shared/config.js`：
  - `LEVELS[24].tasks` 改为 `[hoteltrade×1, portraitorder×1, hotelcode×3]`。
  - 新增 `TASK_INFO.portraitorder`：`name='旅馆画像墙'`、`action='按年龄排序五幅画像'`、`verb='排列画像'`、`mount='wall'`、`puzzle='ordering'`，`puzzleCopy` 明确顺序“童年→少年→青年→中年→老年”。
- `shared/mapgen.js`：
  - `makeTowerHotelMeta()` 增加 `portraitCell={x:Math.floor(size/2),z:1}`（43×43 时为 `(21,1)`，北墙）。
  - 任务循环为 `portraitorder` 分配固定格；对 ordering 谜题覆盖：
    - `kind='portrait'`；
    - `items/secret=['童年','少年','青年','中年','老年']`；
    - `clues` 四条相邻关系：童年<少年<青年<中年<老年（“<”表示更年轻）。
- `src/puzzle-ui.js`：
  - `_render_ordering()` 根据 `puzzle.kind==='portrait'` 把标签从“档案”改为“画像”，线索显示“画像 X 比 画像 Y 年轻”，按钮显示“画像 童年/少年/…”；其它层的档案排序 UI 不变。
- 任务锁/出口：
  - `portraitorder` 无额外锁；但出口通电仍要求 `objectives.tasks.done==5`，所以必须完成柜台、画像墙与三段门码。
- 帮助/版本：
  - `index.html` 的 v1.35 段说明画像墙已补齐，并新增 v1.36 B1b 段；版本印章 `PROTOTYPE v1.36.0`。
  - `package.json` / `package-lock.json` 升至 `1.36.0`。

## 2. 验证

- 单元测试：**97/97 pass**。
  - `tests/hotel.test.js` 更新为 5 个任务：`hoteltrade, portraitorder, hotelcode×3`；
  - 画像 task `puzzle.type='ordering'`、`kind='portrait'`、`secret=['童年','少年','青年','中年','老年']`；
  - Room 测试中倒序 `['老年','中年','青年','少年','童年']` 被拒绝，正确 `secret` 后 `portrait.done=true`；
  - 柜台 + 画像 + 三段门码全部完成后 `objectives.tasks.done=5`、`powered=true`。
- 最终构建 `e2e-single.mjs`：PASS，日志包含 `opening puzzle terminal: portraitorder · ordering`，之后继续三次 `hotelcode`、`恐怖旅馆 cleared`、Level Fun → … → 21 章胜利、`E2E_SINGLE_OK`。
- 最终构建 `e2e-multiplayer.mjs`：PASS（脚本终止于 Level 2，不进入旅馆），`E2E_MULTIPLAYER_OK`。
- 本轮未重复运行 `v128/v125/v126/v122/save/v127/lowspec`；其上一版本记录仍有效，本轮只改 Level 5 任务列表/画像 UI/帮助与版本。

构建尺寸：

- `dist/index.html`：**1,315,292 B**
- `play.html` / `后室回声_双击即玩.html`：**12,012,323 B** 各一个

## 3. 部署

- 旧 pid 7136 停止，新 pid **19064**。
- `/api/health`：`ok:true, rooms:1, players:0`；`saves/` 1 个真实存档 `MPP9.json`。
- 公网入口：<https://desktop-78mme3q.tail8be3c9.ts.net/>，HTTP 200，页面长度 1,269,781 字符，包含 `v1.36.0`、`v1.36 阶段 B1b`、`画像墙`。
- 日志：`docs/verification/unit-v1.36.0.log`、`build-v1.36.0.log`、`e2e-single-v1.36.0.log`、`e2e-multiplayer-v1.36.0.log`。
- 未执行 git commit / push。

## 4. 诚实边界

- 画像墙复用 `ordering` 交互与样式，只改了“档案/画像”标签与线索文字；没有独立画像美术/过场。
- 画像顺序固定为“童年→少年→青年→中年→老年”，没有官方动态排序/多房间画像分布。
- Level 5 仍不是完整官方旅馆：无完整客房/走廊迷宫，无锅炉房内部，无更多 Moth Jelly 交换/对话。
- 阶段 B 其它项（Level Fun 官方桌下躲藏/滑梯去 Poolrooms、Afterparty、37、!、The End、94、6 等）与 C–E 仍未做；总目标 active。
- `e2e-single` 的 3 份飞蛾果冻仍用 Room open/pickup 预置；柜台、画像 ordering、三段 keypad 均为真实 UI。
