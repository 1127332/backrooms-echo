# 《后室：回声》v1.13.2 红室 / 特殊层级 / 掉地板 / 房主重启本层验证报告

日期：2026-12-31

## 1. 新层级 L0.1 红室
- `LEVELS[14]`：`displayIndex:'0.1'`、`name:'红室'`、`subtitle:'LEVEL 0.1 · THE RED ROOM'`、`theme:'redroom'`、`mapSize:27`、`survivalLevel:3`、`environment:'死区'`、`danger:'死区 · 3 级'`；**无任务、无谜题、无敌对实体（hounds/smilers/facelings/partygoers/skinstealers/bacterias/clumps 全为 0）**；`noEscape:true`、`special:true`。
- 建筑布局走和 L1 仓库相同的带种子迷宫生成 → 同构的混凝土仓库房型；新 `redroom` 主题：`src/textures.js` 中 `THEME_LOOKS.redroom`、`surfaceBuilders.redroom`（把仓库墙/地板/天花板表面做成暗红血锈色 + 下半部随机霉斑的 `redRoomSurface` 包装）和 `THEME_PROPS.redroom`（mushroomCluster ×2 / moldColony ×2 / darkroomLamp ×2，权重表 6 项）；`src/voxel3d.js` 新增 `LOOKS.redroom`（暗红雾、低半球光、红点光）、`buildMushroomClusterModel`（多簇红伞蘑菇、白斑）、`buildMoldColonyModel`（12 团深绿霉斑）、`buildDarkroomLampModel`（黑立杆 + 红色灯罩 + 红晕）。
- `Game._prepareWorldExtras` 对 redroom 把装饰数提高到 18，并优先把墙角/死路（四面/三面墙的格子）打乱后排在前面，保证幽暗拐角长蘑菇和霉斑；三个主题道具轮换生成。实拍：`docs/screenshots/61-red-room-explore.png`（红墙暗灯走廊）、`62-red-room-mushrooms.png`（真实角落的一簇红伞蘑菇）。`capture-red-room.mjs` 在 Chrome WebGL 下检查：`game.level=14, tasks=0, monsters=0, powered=false, decor types=[mushroomCluster,moldColony,darkroomLamp], count=18, page errors=0`，HUD 显示 `LEVEL 0.1 / SPECIAL` 与“无路可逃”。
- 红室 `Room._tryInteract` 在出口位置只提示“无路可逃。红室没有出口——找墙穿过去，或等下一次地板裂开。”不会过层；`_checkPower` 对 `noEscape` 永远返回 false；`Game._nextObjective` 返回 null 并隐藏罗盘撤离点；`_objectiveLabel` = `无路可逃 · 红室死区`。

## 2. 主线移出 Level ! 与红室；开发者仍可单独进入
- `shared/config.js`：`LEVELS[7].special = true; displayIndex='!'`；新增 `MAIN_LEVELS / MAIN_LEVEL_INDICES / FINAL_MAIN_INDEX / nextMainLevelIndex()`。主线索引 = `[0,1,2,3,4,5,6,8,9,10,11,12,13]`（**13 层、13 种谜题**；原 L6 → 现在直接跳 L8，最后 L13 通关）。
- `Room._advanceLevel`：普通/撤离门/撞墙从主层只走到下一个 `MAIN` 层，L13 后胜利；从特殊层出去回到 `returnMainLevel`（掉落前所在的普通层），开发直开特殊层无返回值时随机落回一个主层；红室无法用出口。滑梯随机传送目标改为 `MAIN_LEVEL_INDICES`，不再是特殊层。
- 开发者模式：大厅 `level-tabs` 新增 `data-level="14"` 的 **L0.1 红室**，L7 tab 改为 `L! 回廊`；暂停面板 dev 下拉仍列全部 15 项（L!、L0.1 标注“特殊”），`startSingle(7|14)` / `Room.start(...,7|14)` 仍可玩。非开发者状态下，主线不会把 L! 或红室作为必经关卡。
- 单测更新：`puzzles.test.js` 断言 15 个等级对象、13 个主线、L7/L14 特殊、红室字段；`room.test.js` 的整轮协作通关改走主线索引（L6→L8）并在 L13 后胜利；`Level !` 专属测试仍从 7 进入。

## 3. 走路掉进危险层（全队一起）
- 客户端 `Game.updateLocal`：活着、真实移动 `moved>0.001`、且当前不是特殊层时，每 0.45 s 上报一次 `{t:'fall'}`；静止不报。
- 服务端 `Room._triggerFall`：4 s 冷却内最多判定一次，**单次成功率 1.8%**；成功后从所有 `special` 层（Level ! 与红室）中随机选一个 → `_enterSpecialLevel`：记住当前主层到 `returnMainLevel`，广播 `floorFall` event 及 `_toastAll("X 一脚踩空了地板——所有人一起掉进了…")`，`this.level` 设为特殊层并 `_loadLevel(false)`——**房间内所有玩家一起传送**（`_loadLevel` 会重置全员位置、生命等，不一定回到原主层）。在特殊层里再发 `fall` 被忽略，避免连锁掉落。测试 `v1.13.2 walking floor-fall drops the WHOLE party…`：高随机值失败；成功值选择红室、returnMainLevel 保留、全员在特殊层出生且存活。

## 4. 房主「重启本层」按钮
- 暂停面板 button-row 新增 `#restart-level-btn`（单人显示“重启本层”，联机显示“重启本层（仅房主）”；非房主隐藏/禁用）。点击后向 Room 发送 `{t:'restartLevel'}` 并关闭暂停面板。
- 服务端 `Room.handle('restartLevel')`：只接受 `hostId`，阶段为 `playing/failed` 时执行 `_loadLevel(true)` → **保持同一 `level`**（包括红室/L!），重置全员（alive=true、hp/sanity/battery=100、spawnProtection），重置/重生 `items`（全部 taken=false）、`tasks`、`monsters` 按地图重新生成；`resetInventory=true` 清空所有人 `inv`。特殊层的 `returnMainLevel` 保留（重启 L! 后从电梯仍回原主层）；`slidesUsed` 不重置（滑梯仍然是一次性）。`sent` toast “X 重启了本层：所有人复活，物资与实体刷新，随身物资清空。” 测试 `v1.13.2 host restart-level revives everyone…` 覆盖非房主被拒、等级不变、全员复活、库存清空、物件/实体刷新与提示。
- 这是额外的手动按钮；保留 v1.13.0 的“全员阵亡 2.4 s 后自动重开当前层”与失败页房主 retry 逻辑。

## 5. 最终验证（2026-12-31）
- `npm test`：**35 / 35** 通过（`docs/verification/unit-v1.13.2.log`）。新增 5 项：主线跳过特殊层+开发可开；红室无出口/无实体/无任务；走路掉落全队进特殊层；L! 出口返回掉落前主层；房主重启本层。
- `npm run test:e2e`：**8 套全过**（`docs/verification/e2e-v1.13.2.log`：WEBGL / STANDALONE / SINGLE / MULTIPLAYER / LOWSPEC / ESCAPE_RUN / ENTITIES_CANVAS / TOUCH）。`e2e-single` 已改为沿主线 13 层（L6→L8，跳过 L!）逐层真实点击解谜到 victory；`e2e-escape-run` 的 Level ! 出口断言改为离开 L7 进入任一主层（开发直开 L7 无 `returnMainLevel` 时随机返回主层）。真实 Level ! 冲刺 **22.7 s / 100 HP**（绕推床路线），开局声纹不变。
- 构建：**JS 957.25 kB**（gzip 275.58 kB），单文件 HTML **1056.6 kB**，external 0。
- WebGL 1440×900 均衡：L0 34.9 fps / 235 calls / 174,648 tris；L9–L13 中位 **32.3 / 36.3 / 37.7 / 41.1 / 44.2 fps**。Canvas 4× CPU 降速：L0 均衡 23.3 / 低配 29.7 fps；L9–L13 **25.4 / 29.5 / 24.5 / 21.5 / 25.2 fps**。
- 新截图：61-red-room-explore / 62-red-room-mushrooms。截图与上述日志随 ZIP 交付。

## 6. 已知边界与取舍
- **红室目前“无路可逃”**：没有常规出口；只能通过 2.5%/3.2 s 的撞墙或继续走动触发 1.8%/4 s 的地板掉落离开，或者由房主重启本层（仍在红室）/返回主菜单；没有专门的红室逃离道具。这与用户设定“无路可逃”一致，但可能让单人玩家感到困住——请确认是否要加“红室穿墙成功率更高”或“找到某面裂缝门”的逃生方式。
- **走路掉落是客户端移动判断 + 服务端概率**：服务端不验证玩家当时是否真的在移动（可被伪造的客户端消息触发）；正常游玩时只有按住方向键移动才会每 0.45 s 上报。掉落全队同传，不是只掉一个人。
- Level ! 出口现在返回掉落前的主层（从开发菜单直接进 L! 则随机主层），不再固定进入 L8；旧存档/旧预期请留意。
- 红室的蘑菇/霉斑/暗房灯是 WebGL 模型；Canvas 2D 后备用已有树/草垛/垃圾桶像素图别名，不是专属红室像素图。红室没有任务、没有可交互物；物品仍可拾取。
- 自定义快捷键面板、滑梯投票 UI、Tab 切换仍只有单测/先前的人工 E2E，未增加新的自动化点击；红室的 `noEscape` 与重启按钮 UI 点击尚未单独纳入 e2e（服务端逻辑有单测，红室开发者进入与截图已实测）。
