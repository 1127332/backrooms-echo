# v1.28.0 验证记录

日期：2027-01-01（Asia/Shanghai）

本轮用户纠正了 v1.27 的方向：马尼拉房间不能靠传送门到达，必须在 LEVEL 0 内作为实体小房间出现；阈限回廊也必须在 LEVEL 0 内，从视频 2:01–3:00 的木格/镜像/故障长廊/双面传送门内容重做；LEVEL 0 墙面改成类似参考的统一方块。

## 1. 参考视频与范围

- 参考文件：`artifacts/video-bv1azsK6TEzw.mp4`（9:11，1106×720，Minecraft 沉浸式传送门/后室展示）。
- 抽帧：`artifacts/ref-201-300-sheet.png`、`ref-000-120-sheet.png`、`ref-100-200-sheet.png`。视频 2:01–3:00 显示：黄色墙纸走廊尽头的木框格子墙；选错格子穿过进入倒立镜像房；故障长廊用成对传送门形成“无限”循环；最后是一片双面传送门。
- 本轮只按用户指定重做 **马尼拉房间、阈限回廊、LEVEL 0 墙体观感**；没有宣称完成《Escape the Backrooms》其余全部层级、实体和谜题。

## 2. 马尼拉房间：LEVEL 0 实体小房间

- `shared/mapgen.js` 新增 `carveLobby0Extras()`，从出生点 (1,1) 沿主走廊向东，再沿第一条南向分支走到 (16,14) 北门；小房间内部是 **x=15..17, z=15..17 的 3×3 格**（12×12m），四周 5×5 墙环，唯一北门在 (16,14)。
- 房间是 LEVEL 0 同一张地图的一部分：不切换 `room.level`、不触发 portal 事件、不加载 LEVEL 0.2。`Room` 不要求服务器额外传送。
- 固定 5 个补给柜：两个杏仁水、一个电池、一个绷带、一份 M.E.G. 文件（docId 0）。容器靠墙摆放，需 E 先打开柜门。
- `shared/room.js` 每 tick 检查 `map.manilaRoom` 格范围：HP +1.2/s、理智 +2.2/s；hound/faceling/smiler 的感知、追踪、理智吸取循环均跳过房内玩家；已有追踪目标进入房间会被清除。首次进入提示“马尼拉房间 · 这里没有实体，生命与理智会缓慢恢复”。
- L0 的 `manila-door-*` 全部移除。旧 Level 0.2 的 `manila-return-*` 改为落到 L0 `l0-manila-arrive` 只到达锚点（radius 0.05，无目标），不会从大厅反向打开旧层。旧 L0.2/L0.3 开发预览标签从 `index.html` 移除；对应 LEVELS 数据仍保留为不参与正常流程的测试层。
- 单位测试与浏览器测试均验证：进入实体房间后 `level` 仍为 0，HP/理智恢复，toast 出现，没有马尼拉 portal。

## 3. 阈限回廊：LEVEL 0 同层内容

位置：主走廊第二条南向分支入口大厅（x=22..27, z=22..27），格子墙在入口大厅东侧。

1. **木格传送墙**：`portalGrid` 专用 3D 模型/Canvas 像素贴图，四列三行木框，共 12 个窗格；其中一格红色“错误格子”。模型坐标在入口大厅东墙前，玩家可走到。
2. **错误格子 → 倒立镜像房**：`liminal-grid-wrong`（kind mirror, gravity true）传送至 `liminal-mirror-arrive`（封在 x=30..33,z=22..27 的镜像房）。玩家 `gravityFlipped=true`，画面/控制翻转。
3. **镜像房出口**：`liminal-mirror-exit`（gravity false）恢复重力并进入 `liminal-loop-start`。
4. **故障长廊**：x=22..27,z=31 的 6 格单行走廊，四周重新封墙；`liminal-loop-end` 的目标是 `liminal-loop-start`，到达点为西端内侧朝东，玩家一直向东会在东端回到西端，形成原地无限循环。`preserveHeading=true`，沿用 v1.27 的同层客户端预测/视角保留规则。
5. **双面传送门**：长廊北侧凹位 (26,30) 有 `liminal-double-a` 与 `liminal-double-b` 两个相反目标；正面是带紫色/青色发光条的三维门板模型，背面在 x=30..33,z=30..33 的黑暗房间中。黑暗房间用 Voxel 附加黑色地板/天花/四壁与两盏紫色发光柱覆盖，仍属于 LEVEL 0。
6. 上述全部 `room.level` 保持 0，没有旧 L0.3 的等级切换/标题卡/门面加载。

## 4. LEVEL 0 墙纸与场景观感

- `lobbyWall` 重写为每 4 个纹理像素（对应 1m）分格的黄色墙纸方块：基础金黄、细菱形纹、像素内细噪声、每 1m 的细接缝；底部 y=13..15 为灰色踢脚线。旧的霉斑、油漆块、海报、通风口、深色木腰线全部不再使用。
- `surfaceBuilders.lobby` 只保留 `lobbyWall`；`lobbyFloor` 改为明亮的黄褐色格纹地毯，`lobbyCeiling` 改为米黄方格板，`lobbyCeilingLit` 改为白色灯板。
- 视觉截图见 `docs/screenshots/109-level0-uniform-v128.png`。
- 边界：碰撞/地图网格仍是 4m 格，**没有**把碰撞体改成 1m 体素；统一方块是墙面几何上的纹理分格与视觉观感。

## 5. 测试

- 单元测试：`node --test tests/*.test.js` **85/85**。
  - 更新/新增覆盖：L0 没有 manila portal；3×3 实体房间门/墙环/补给柜；从出生点 A* 可步行到房内；阈限木格/镜像/循环/双面传送门目标互指；封墙后故障长廊与镜像房只能经传送门到达；实体马尼拉恢复与猎手不锁定；旧 Manila 返回门目标存在。
  - 修复了测试/实现细节：L0 总杏仁水 5、电池 3、绷带 2、M.E.G. 文件 1 与实体房补给一致；A* 前封住随机迷宫与附录房间的漏口；legacy Level 0.2 返回目标改到 L0 锚点。
- 浏览器回归（最终构建，E2E_STATIC_DIR=dist）：
  - `e2e-v128`：通过。覆盖 L0 无马尼拉传送门、3×3 实体房补给/恢复/安全提示、木格→重力翻转镜像房→恢复重力→故障长廊循环→双面传送门→黑暗房间→从背面返回；同时校验 `portalGrid` 与两个 `portalPlane` 装饰模型进入 `game.decor`。
  - `e2e-v126`（碰撞/4 CRT/Mastermind/蜘蛛/L363）、`e2e-v127`（CPU 限速疾跑/触发盒/同层预测）、`e2e-v125`（双端网络诊断）、`e2e-single`（19 章全流程）、`e2e-multiplayer`、`e2e-v122`（LEVEL 188）通过。
  - `e2e-lowspec` 在测试改为选择普通抽屉里的杏仁水后通过；`e2e-save` 单项复跑通过（房主迁移短提示 MutationObserver 竞态仍偶发，见日志）。
  - 旧 `e2e-v123`、`e2e-v124` 中关于 L0 马尼拉传送门的断言已过时，本版不把它们放入聚合链；由 `e2e-v128` 取代。未重跑 guest-entry/killcams/touch/public-url 及整套 `npm run test:e2e` 串联。
- 视觉验证：`artifacts/v128-contact-sheet.png` / `docs/screenshots/115-v128-overview.png`，包括 L0 墙面、实体马尼拉、木格入口、倒立镜像房、循环长廊、黑暗双面传送门。

## 6. 构建与上线

- `npm run build` 成功；`dist/index.html` **1,278,207 B**；`play.html` / `后室回声_双击即玩.html` 各 **11,975,238 B**。
- 旧服务 pid 5852（v1.27）确认 `players:0` 后停止；新服务 pid **3648** 在 8787 运行；重启载入 **43** 个存档，`/api/health` 为 `{"ok":true,"name":"backrooms-echo","rooms":43,"players":0}`。
- 公网 <https://desktop-78mme3q.tail8be3c9.ts.net/> 返回 HTTP 200，页面含 `v1.28.0`、`v1.28 LEVEL 0 实体重做`，长度 1,238,838 字符；日志 `docs/verification/public-page-v1.28.0.log`。
- 玩家获取：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.28.0`；LEVEL 0 里不再显示旧 L0.2/L0.3 开发标签。

## 7. 尚未完成 / 需确认

- 用户提到的“按 Escape the Backrooms 全流程继续完善所有层级与实体/玩法”是远超本轮范围的大工程；本轮只完成了被明确指出的 LEVEL 0 马尼拉、阈限回廊和墙纸观感。其它层级/实体没有新增。
- 视频中的“透过传送门看到自己背影”、真正的实时双视角 Portal 透视、精确的门面随视角缩放没有实现；当前用木格模型、红色错误格、传送门触发盒、重力翻转、循环走廊、双面门板与黑暗房间做机制/视觉近似。
- 墙面仍是 4m 地图格碰撞；1m 方块分格是贴图/视觉层面，不是 1m 体素建模。
- 全局 `e2e-v123/v124` 未迁移，聚合链已移除；若需要保留这两个历史测试文件作为活的回归，需要下一轮按新 L0 结构重写。
