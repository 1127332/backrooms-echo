# v1.67.0 验证记录（The Hub 三台终端改为“找相同列”图案谜题）

日期：2027-01-02（Asia/Shanghai）

桌面 Level 1 第二张抽帧里（Hub 段），三台终端不是数字键盘，而是四列图案“找相同”的界面；本版只改这个谜题机制，不改 M.E.G. 电脑口令、Gate.exe 或灯光走廊流程。

## 1. 改动

- `shared/puzzles.js`：
  - 新增 `createMatchColumns(rand)`：随机生成 4 个目标符号（▲●■◆✚★），再生成 3 个各在不同位置不同的干扰列；打乱 4 列，记录唯一正确列的 `answer`；返回 `{type:'matchcolumns', target, options, answer, rows:4}`。
  - 注册 `matchcolumns` 到 `CREATORS`；`expectedAnswer` 返回 `puzzle.answer`；`checkPuzzle` 用 `Number(answer) === puzzle.answer` 校验。
- `shared/config.js`：
  - `TASK_INFO.hubterminal.puzzle` 由 `'keypad'` 改为 `'matchcolumns'`，复制文案改为“找出与上方目标完全相同的那一列”；三台终端仍各生成一个独立谜题。
  - **注意**：修正曾误改 Level 4 的全局 `puzzle` 字段，已恢复为 `keypad`；本版只改 `hubterminal` 的 TASK_INFO。
- `src/puzzle-ui.js`：
  - 新增 `_render_matchcolumns()`：显示目标符号行与 4 个竖向候选列按钮（`data-column`）；
  - `_chooseMatchColumn()`：正确列提交 `_complete(index)`；错误列短暂红边并提示重看；不新增数字键盘逻辑。
- `src/styles.css`：新增 `.match-columns/.match-target/.match-options/.match-option` 等样式。
- `scripts/e2e-single.mjs`：
  - `drivePuzzle` 新增 `matchcolumns` 分支：点击 `[data-column="${puzzle.answer}"]`；
  - 解决同层所有任务共用 `puzzle-hub-terminal` 截图导致新 UI 被后面的密码界面覆盖的问题：Hub 的 matchcolumns 任务使用 `puzzle-hub-matchcolumns` 截图，密码电脑仍用 `puzzle-hub-terminal`。
- 测试：
  - `tests/puzzles.test.js` PUZZLE_TYPES 新增 `matchcolumns`，并增加错误列被拒断言；
  - `tests/hub.test.js` 三台 hubterminal 断言改为 `puzzle.type === 'matchcolumns'`，仍用各自 `expectedAnswer` 完成；
  - 全量 **130/130** 通过。

## 2. 验证

- 单元测试 **130/130** 通过（`docs/verification/unit-v1.67.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `screenshot puzzle-hub-matchcolumns` 三次、`solved puzzle matchcolumns` 三次、`枢纽 cleared`；随后 `puzzle-hub-terminal` 仍为密码电脑）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`）。
- 截图：`docs/screenshots/172-hub-matchcolumns-v167.png`（目标四符号行、下方四列候选、错误/正确列高亮样式与提示）。
- 构建：`dist/index.html` **1,386,500 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,083,531 B**；外部 JS/CSS 引用 0。
- 部署：旧 pid 24036 → 新 pid **24360**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,328,168** 字符，含 `v1.67.0`、`v1.67 The Hub 终端找相同谜题`。

## 3. 诚实边界

- 新谜题是 4 个符号/4 列的简化“找相同”，不是参考里更长的多行图案/终端专属图形；符号集合（▲●■◆✚★）和 UI 美术为本版自制，不对应实机终端的精确图案。
- 只改三台 `hubterminal`；M.E.G. 电脑仍是 `itheardyou` 口令，Gate.exe 仍是直接交互，灯光走廊/尖啸者不变。参考里独立的“电闸滑块”尚未实现。
- 新谜题没有专门音效/过场动画；UI 为现有谜题弹窗内的新布局。
- Level 1 的白色房间群/完整 Hub 隧道、其它层与阶段 C–E 仍未完成；全流程远未完成。
- 本轮修改随后提交并推送到 GitHub `main`。
