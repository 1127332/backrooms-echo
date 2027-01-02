# v1.29.0 验证记录（阶段 A1）

日期：2027-01-01（Asia/Shanghai）

本轮是 A 阶段第一项：把 LEVEL 0 的主线从原创九宫配电盘替换为《Escape the Backrooms》的官方流程。**只完成 A1，不等于阶段 A 或全流程完成。**

## 1. 实现

### 1.1 LEVEL 0 官方主线

- `shared/config.js` LEVEL 0：`tasks=[{type:'ladder',count:1},{type:'pitfalls',count:1}]`，`puzzle='balance'`，`keycard=true`，`ladderKey=true`，`ladderParts=4`，`exitKind='pipe'`，`exitName='通风管'`；描述改成 4 零件→梯子→钥匙→平衡→通风管。
- `ITEM_INFO.ladder_part`：客观物品，不占背包；`TASK_INFO.ladder`（组装点，无谜题）、`TASK_INFO.pitfalls`（平衡陷阱，balance 谜题）。
- `shared/mapgen.js`：
  - L0 生成 4 个 `ladder_part`（container 内，需开柜）。
  - `ladderKey` 存在时不再随机生成 `keycard`。
  - 梯子任务固定 `(20,1)`、平衡陷阱固定 `(22,1)`（主走廊）；任务生成改为优先使用 `TASK_INFO[type].puzzle`，没有该属性才用 config.puzzle；因此梯子为 `puzzle:null`，平衡陷阱为 `balance`。
- `shared/room.js`：
  - `objectives` 新增 `ladderParts/needLadderParts`；拾取 `ladder_part` 计数并给提示后缀。
  - `_taskLockReason()` 统一：梯子零件不足锁梯子；梯子未完成锁平衡陷阱；电视墙保留原 CRT 锁。交互与解题都返回同一原因。
  - 搭好梯子后 `hasKeycard=true` 并广播“拿到出口钥匙”；`needKeycard=true` 与任务完成、通电检查联动。
  - 出口最终由通风管 kind 配置交互/标签。
- HUD/UI：`#obj-ladder` 芯片（0/4 → 4/4）、objective 文本、dossier 物品统计；`Game._nextObjective` 指向未拾取的梯子零件。

### 1.2 balance 谜题

- `shared/puzzles.js`：新增 `createBalance(rand)`，6 段 Q/E 随机序列（不连续重复三次）；`expectedAnswer` 返回序列，`checkPuzzle` 逐位比较，长度/任意错误键拒绝；注册进 `PUZZLE_TYPES`。
- `src/puzzle-ui.js`：`_render_balance` 画横梁、指针、六段进度、Q/E 按钮；键盘 Q/E 与按钮都可输入；`_pressBalance` 按错归零、按满 6 段提交 `puzzle.sequence`；移动端可点按钮。CSS 增加 `.balance-game/meter/beam/needle/arrow/steps/keys`。
- 规则：横梁按当前段的左/右倾斜方向，Q 向左、E 向右；按错从第一段重新开始；按对推进；六段完成才通过。

### 1.3 留存的 v1.28 内容

实体马尼拉 3×3 小房间、阈限回廊木格/镜像/循环/双面门、统一 1m 视觉方块墙继续保留，仍作为 LEVEL 0 的支线，不参与官方主线顺序。

## 2. 测试

- 单元测试：`node --test tests/*.test.js` **86/86** 通过。
  - 新增 balance 六段 Q/E 生成、正确序列通过、单键错误/长度不足拒绝（20 个种子）。
  - L0 联合测试：4 块零件→梯子→钥匙→平衡→通电→出口；错误/距离过远平衡答案拒绝。
  - 地图测试：L0 任务数 2、梯子无 puzzle、平衡陷阱 balance、4 个 ladder_part、keycard 不随机刷；其它 23 层地图/接缝/出口/物品约束继续通过。
- 浏览器回归（最终构建）：
  - `e2e-single`：通过。真实用 E 打开补给柜/拾取 4 块梯子零件 → 梯子组装点交互 → 钥匙 → 平衡 UI 逐键点击 → 通风管 → 后续主线直到胜利；`puzzle-balance.png` 验证 UI 渲染。
  - `e2e-v128`（L0 Manila/Liminal/实体门）、`e2e-v125`（双端网络）、`e2e-v126`（L188 等）、`e2e-v127`（低理智/触发盒）、`e2e-v122`、`e2e-lowspec` 通过。
  - `e2e-multiplayer` 单项复跑通过（测试预置梯子完成，再通过真实联机 UI 解 balance，主机/客人 `tasks.done` 1→2、door/powered 同步；之前 20s 超时是短时页面可见性/焦点竞态，复跑通过）。
  - `e2e-save` 单项复跑通过（房主迁移短提示 MutationObserver 竞态仍偶发）。
- 旧 `e2e-v123/v124` L0 马尼拉传送门测试仍未迁移；聚合链已由 v128 取代。未重跑 guest-entry/killcams/touch/public-url 与整套串联。

## 3. 上线

- `npm run build`：`dist/index.html` **1,286,642 B**；`play.html` / `后室回声_双击即玩.html` 各 **11,983,673 B**。
- 旧 pid 3648（v1.28.0）确认 `players:0` 后停止；新 pid **24860** 在 8787 运行；重启载入 **46** 个存档；`/api/health` 为 `{"ok":true,"name":"backrooms-echo","rooms":46,"players":0}`。
- 公网 <https://desktop-78mme3q.tail8be3c9.ts.net/> 返回 HTTP 200，页面含 `v1.29.0` 与 `v1.29 阶段 A1`，长度 1,246,175 字符。
- 日志：`docs/verification/*-v1.29.0.log`（含 unit/e2e-single/v128/v125/v126/v127/v122/lowspec/multiplayer/save/build/public）；截图：`docs/screenshots/116-pitfalls-balance-v129.png`、`117-ladder-terminal-v129.png`。

## 4. 尚未完成（阶段 A 剩余）

- A2 Level 1 Habitable Zone（车库、四色车→电梯按钮、4 钥匙、Skin-Stealer、Floor 4/Hub 闸门）
- A3 The Hub（终端 3 次、itheardyou、Gate.exe、Smiler 灯光走廊）
- A4 Level 2 Pipe Dreams（管道跟随/连接）
- A5 Level 3 Electrical Station（9 保险盒/3 区、Hound、手电驱退）
- A6 Level 4 Abandoned Office（椅子/桌子/饮水机/书计数门码）
- 阶段 B–E（其余 25+ 关卡、实体、秘密层、五结局）全部未做。

因此本版只标记 **阶段 A1 完成**；总目标仍然 active，不能标记全流程完成。
