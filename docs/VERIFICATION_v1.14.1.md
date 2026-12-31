# v1.14.1 验证记录：客人卡在「开始探索」遮罩页与 Pointer Lock 兜底

日期：2027-01-01

## 1. 从微信实况画面确认到的现象

用户转发的两段微信视频（10 秒、1 分 10 秒）中，好友的 Windows 笔记本用 Edge 打开了《后室：回声》。对 1 分 10 秒视频逐帧查看后确认：

- 开头好友在房间 `UQZ3` 的大厅里：好友名 `流浪者67`（卡片带「你」标记、无房主徽章），另一名玩家 `探索者781` 是房主；好友左下角显示「等待房主开始探索…」。
- 约 4 秒后房主开始游戏，好友端出现「点击下方按钮，开始探索。」遮罩页；此后约 55 秒画面一直停在该页，没有进入走廊。
- 该遮罩页在好友（客人）端显示了 **「重启本层（仅房主）」** 按钮。按设计这个按钮只应显示给房主。
- 约 61 秒后好友回到主菜单，重新填入 `UQZ3` 并点「加入房间」，视频结束时按钮显示「连接中…」。主菜单版本徽标为 `PROTOTYPE v1.14.0`。
- 视频音轨为全静音（ffmpeg volumedetect：平均/最大 -91 dB），因此只能依据画面判断；不能确认好友是否说过话。

用户随后确认：实际问题源于**微信内置浏览器**不满足游戏运行条件（鼠标锁定/WebGL 等），**不是窗口焦点问题**。本轮代码修复针对的是视频画面中真实存在的两个客户端缺陷；即使根因是浏览器选择，这两个缺陷仍值得修复。

## 2. 代码层确认的两个缺陷

### 2.1 客人端能看到房主专属的重启按钮

- `src/main.js` 的 `showPauseOverlay()` 会在非房主时执行 `restartLevelBtn.hidden = true`，点击处理函数也会拒绝非房主。
- 但 `src/styles.css` 的 `.btn { display: inline-flex; }` 覆盖了浏览器默认的 `[hidden] { display: none; }`，所以 `hidden` 属性对 `.btn` 不生效；好友的画面因此出现了「重启本层（仅房主）」。
- 客人点击它只会被处理函数直接返回，看起来就是“点了没反应”。这不是画面错觉，是真实的 UI 状态泄露。

### 2.2 进入关卡完全依赖 Pointer Lock 成功

- `resumeFromPause()` 原来仅调用 `game.requestPointerLock()`；遮罩页只有在 `pointerlockchange` 且成功锁定后才由 `onPointerLockChange()` 隐藏。
- 如果 `requestPointerLock()` 被浏览器拒绝、因策略/扩展/内核限制失败，或者 Promise 长时间不 settle，遮罩页就会永久停留；仅有的 `pointerlockerror` 提示是一条会消失的 toast。
- 在微信内置浏览器等环境不支持锁定鼠标时，玩家无法依靠「进入探索」进入游戏。

## 3. 修复内容

1. **`src/styles.css`**：新增全局 `[hidden] { display: none !important; }`，让语义隐藏不再被 `.btn` 的作者样式覆盖。
2. **`src/game.js`**：
   - `requestPointerLock()` 返回 Promise，让调用方能识别拒绝；
   - 新增 `dragLook` 模式和画布左键拖动视角；
   - 新增 `setDragLook()`，通过 `body.look-fallback` 与 `is-dragging-look` 控制提示和光标；
   - 失焦、暂停、`setControlActive(false)` 时结束拖动。
3. **`src/main.js`**：
   - `resumeFromPause()` 发起锁定时启动 **550ms** 宽限计时；Promise 拒绝、`pointerlockerror` 或超时仍未锁定，就调用 `activateDragLookFallback()`：关闭遮罩、启用操作、切换拖拽视角并显示提示；
   - 如果之后 Pointer Lock 才成功，`onPointerLockChange()` 会取消兜底并回到正常第一人称鼠标视角；
   - 拖拽模式下 `Esc` 可以打开暂停菜单；再次点击「继续探索」会重试 Pointer Lock，失败则继续兜底；
   - 暂停文案会标明当前为拖拽视角。
4. **`index.html`**：新增顶部提示条 `#look-fallback-hint`；版本徽标改为 `v1.14.1`。
5. **`package.json` / `package-lock.json`**：版本升至 `1.14.1`；新增 `npm run test:e2e:guest-entry`。

## 4. 验证结果

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 单元测试 `npm test` | **36 / 36 通过** | `docs/verification/unit-v1.14.1.log` |
| 新增回归 `scripts/e2e-guest-entry.mjs` | **通过**：客人看不到重启按钮；Pointer Lock 明确拒绝和永久挂起两种路径都能进入；拖拽转动视角；Esc 可暂停再继续 | `docs/verification/e2e-guest-entry-v1.14.1.log` |
| `e2e-webgl` 首次全量运行 | 在与用户 2 人在线房间并发时仅 3.4 fps，未达 ≥20 fps 门槛，套件在性能项中止 | `docs/verification/e2e-v1.14.1.log` |
| `e2e-webgl` 单独复测（房间空闲） | **通过**：L0 1440×900 均衡 **35.9 fps**；L9–L13 中位 40.9 / 37.3 / 35.5 / 38.8 / 34.1 fps | `docs/verification/e2e-webgl-v1.14.1-retry.log` |
| 其余全套 e2e | 全量运行在 WebGL 项中止；单独补跑时 `test:e2e:standalone` 通过，`test:e2e:single` 进行到一半时用户确认问题已解决（微信内置浏览器），为不占用游戏 GPU 停止剩余套件。**因此 v1.14.1 没有一次完整全绿的全套 e2e 记录。** | 后台任务输出 |
| 公网固定地址 | `https://desktop-78mme3q.tail8be3c9.ts.net/` 仍正常返回页面，HTML 中已包含 `v1.14.1` 与拖拽提示条；Tailscale Funnel/端口 8787 配置未改 | 2027-01-01 抓取结果 |

说明：本次改动只触及输入/遮罩/样式和版本号，没有改 WebGL 渲染管线；WebGL 单测复测恢复到平时水平（35.9 fps），说明首次 3.4 fps 是与在线房间共用 GPU 的测量环境问题。

## 5. 给玩家的操作建议

- **优先使用 Microsoft Edge 或 Google Chrome 直接打开** `https://desktop-78mme3q.tail8be3c9.ts.net/`；不要用微信内置浏览器玩。
- 页面是 v1.14.1 后，主菜单右侧档案卡显示 `PROTOTYPE v1.14.1`。旧页面不会自动热更新，需刷新（Ctrl+F5）。
- 联机房间在开始后不允许新玩家中途加入；如果刷新或换浏览器，请房主退回主菜单重新创建房间，再把新的 4 位房间码发给好友。
- 若浏览器仍然拒绝锁定鼠标，v1.14.1 会自动进入“拖拽视角”并显示顶部黄框提示：按住鼠标左键拖动观察四周，WASD 移动，Esc 暂停。按 `V` 可切到低配以提升弱显卡上的流畅度。

## 6. 未完成或未验证的事项

- 未在好友那台电脑上直接复现微信内置浏览器的具体报错（无法远程读取他的浏览器控制台）；根因为用户反馈。
- 拖拽视角是兜底方案，手感与正常锁定鼠标的第一人称视角不同。
- v1.14.1 发布时未重新生成 `交付/` 目录中的 v1.14.1 ZIP 和校验和；固定公网页面已更新，旧 v1.14.0 交付文件保留不动。
