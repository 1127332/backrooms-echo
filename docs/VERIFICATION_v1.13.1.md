# 《后室：回声》v1.13.1 Level ! 还原与撤离点实体化验证报告

日期：2026-12-31 · 回应用户：上一版 Level ! 是 12 m 宽的三车道路障大厅、撤离只是墙前按 E、警报没有压迫感，不像后室原型。

## 1. 这版改了什么

### Level ! 视觉与空间
- **真直廊**：`shared/mapgen.js` escapeRun 现在只有 **1 格宽（4 m）**、**37×37 地图**、东西向约 140 m 的医院长廊；原先 3 格宽（12 m）车道、封两道的网格路障全部删除。`map.start` 仍是 (1,1)（经 L 形支路接到主廊，确保老测试坐标成立），实际起跑在 `map.escapeSpawn`（第 7 格中道，+24 m，朝东）。
- **障碍物**：`map.escapeObstacles` 8 件（推床 / 平车 / 药车），是**半格宽矩形碰撞体**而不是整格墙块：每件偏一侧，留约 2 m 可侧身挤过，迫使玩家左右闪避而不封死单格走廊。`Game._walkableAt` = `isWalkableWorld(grid)` + 障碍矩形检查；`_buildEscapeDressing` 生成 3D 推床/平车/药车（钢架、垫子、枕头、护栏、脚轮、输液杆）。真实跑测的路线脚本也改为绕到每件障碍的空侧。
- **EXIT 灯牌**：吊顶每 6 格左右一块红色 `EXIT` 灯牌（CanvasTexture，自带红光晕）；`LOOKS.run` 调暗为暗红黑（雾 0x230305、密度 .028、半球光 .62、曝光 .92）。
- **门**：左右各 2 扇侧门保持（每种子随机 1 扇画巨大发光红叉 → 房间内 6 只笑魇，其余为空储物室）。红叉门截图 `55/56` 已按新单格走廊重拍。
- **CC0 幽灵贴图**：保留 v1.13.0 的统一四帧 `fly.png` 公告板（非笑魇追击者，见 `docs/THIRD_PARTY_ASSETS.md`）；截图 `54` 重拍。

### 警报声
- 依据后室 Level ! 的公开设定（长直医院走廊、红色 EXIT 灯、超大声且持续的紧急警报、隔段出现的门）：[Bilibili 专栏](https://www.bilibili.com/opus/661915685117493305)、[后室沙盒 Mini](https://brsandbox-mini.wikidot.com/collab:level-exclamation)、[Backrooms Wiki 存档](http://web.archive.org/web/20221206232031/https:/backrooms.fandom.com/wiki/Level_!)。
- `AudioEngine.setAlarm`：每 **1.35 s** 一次“旋转医院警报”，由 0.38 s Sawtooth 大扫频（360↔1020 Hz）+ 0.3 s Square 反向扫频 + Saw 低频抖动（82–96 Hz）+ 46 Hz 次低频 + 高频/带通噪声叠加；交替升/降调。原版只是 .036 增益的温和双音，这版是 .095/.085 级别的多层堆叠＋次低频；**这是按合成器增益判断，未做真人分贝/听感测量**。
- `#alarm-layer`：红色暗角 + 115° 扫光条纹，`is-alarm` 时以同样 1.35 s 步进闪烁。`main.js` tick：`level===7 && screen==='playing' && phase==='playing' && !paused` 时同时开声与开层，离开/暂停/失败立即关。

### 撤离点 = 实物门 / 电梯 / 管道
- `LEVELS[].exitKind`（`EXIT_KINDS`）：pool→pipe，office/run/mall/ward→elevator，其余→door；`Game._createDoorState` 带 `kind`；HUD 的交互提示从 `Game._computeHint` 按 kind 显示「进入撤离电梯 / 钻入排水管道 / 推开撤离门」，**仍然要走到实际出口前按 E**（不是任意墙），但看见的是电梯/管道/门。
- Voxel `_buildExitProp`（`_syncDoor` 每帧更新开合与灯光）：
  - **电梯**：0.42 m 钢立柱 ×2 + 横梁 + 两扇 1.32 m 滑动钢门 + 黑门洞 + 顶部指示灯条（锁住红/解锁绿）+ 呼梯按钮盒 + 上方 EXIT 牌 + 绿/红光晕。通电后两扇门向外滑开，门洞亮起。
  - **管道**：直径 2.6 m 的法兰圆管口（Torus 圈 + 10 颗螺栓 + 灰色管壁 + 深色内盘 + 出口牌 + 光）；解锁后内盘/光晕转绿。
  - **门**：钢框 + 红色门板 + 把手/观察窗 + EXIT 牌 + 光晕；解锁变绿。
- 旧 `getSpriteTexture('exit')` 贴图平面不再用于 WebGL 出口。
- 证据截图：`docs/screenshots/57-level7-elevator.png`、`58-exit-pool-pipe.png`、`59-exit-office-elevator.png`、`60-exit-courtyard-door.png`（另 `26-level-bang.png` 更新为单格直廊真实开局）。截图由 `capture-bang-v13.mjs` / `capture-exits.mjs` 在真实 Chrome WebGL 下产生。

## 2. 验证（最终一轮）

- `npm test`：**30 / 30** 通过（`docs/verification/unit-v1.13.1.log`）。v1.13 单测 `v1.13 Level ! …` 已更新：size 37、中心行可走、中心±1 行为墙（单格宽）、`map.escapeObstacles.length >= 6`、开红叉门新增 6 只 smiler。
- `npm run test:e2e`：**8 套全过**（`docs/verification/e2e-v1.13.1.log`）。真实键盘 Level ! 绕 8 件障碍的路线：**22.4 秒 / 100 HP / 体力几乎耗尽（0–1）**，随后进入 L8 状态回满；开局声纹仍 `{hound:2, partygoer:6, skinstealer:1, clump:1}`；站立不动仍会 20 秒内被抓（单测）。e2e-escape-run 已改为按 `map.escapeObstacles` 生成侧绕路点（25 个路点）。
- 单人流跑通 13 谜题 + 14 层（新 Level ! 和全部撤离出口）；双人 / 低配 / 触屏 / standalone / Canvas 实体冒烟全套通过。
- 构建：JS **950.56 kB**（gzip 273.38 kB），单文件 HTML **1049.8 kB**，external 0。
- WebGL 1440×900 均衡：L0 **47.7 fps** / 137 calls / 162,962 tris；L9–L13 中位 **44.9 / 44.9 / 39.8 / 41.8 / 43.0 fps**。
- Canvas 4× CPU 降速：L0 均衡 26.6 fps / 低配 30.4 fps；L9–L13 **25.2 / 33.1 / 30.8 / 26.0 / 32.7 fps**。

## 3. 已知边界

- **警报/暗红闪烁未做人耳试听或分贝测量**；“压迫感”是合成参数与多层堆叠的编辑判断，请实际戴耳机在游戏中确认是否过响/仍不够响。可以继续调 `src/audio.js` 的 `setAlarm` 增益、频率与 `_alarmTimer` 周期。
- **Canvas 2D 后备**的撤离点仍是旧 exit 贴图（未同步门/电梯/管道 3D 模型与动画）；新 Level ! 装饰、推床实体的 3D 外观只对 WebGL 生效（Canvas 碰撞仍会经过障碍矩形）。
- **障碍碰撞只在客户端** `Game._walkableAt` 生效；服务端仍只用网格（反作弊允许此类位置，不会阻断正常游玩）。
- 分玩家层级仍未实现（沿用 v1.13.0：全队同层，过层者切入 1.9 s 观战 + 雷达切入点）。
- 旧有的未做项（声纹方向字幕、tutorial 等）见 v1.12.2 / v1.13.0 报告；本轮没有扩大范围。

## 4. 交付

- ZIP `交付/后室回声_v1.13.1_十三谜题修订版.zip`（Python zipfile，UTF-8 中文条目 + `testzip()==None`）。
- `交付/SHA256SUMS.txt` 覆盖 ZIP、单文件 HTML、说明、本报告与当前鞋码 ZIP。
