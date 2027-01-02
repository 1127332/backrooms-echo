# v1.30.0 验证记录（阶段 A2 · LEVEL 1 Habitable Zone）

日期：2027-01-01（Asia/Shanghai）

本轮只完成阶段 A2 的 LEVEL 1；Floor 4 闸门与 The Hub 联动属于 A3，**尚未完成**，不能把 v1.30 当作全流程版本。

## 1. 实现

### 1.1 LEVEL 1 地图与实体

- `shared/config.js` LEVEL 1：`name='宜居带'`、`subtitle='LEVEL 1 · HABITABLE ZONE'`、`theme='parking'`、`layout='garage'`、`tasks=[{type:'elevator',count:1}]`、`puzzle='colorcopy'`、`elevatorKeys=4`、`exitKind='elevator'`。实体覆盖为 Skin-Stealer ×1、Smiler ×1，去掉 Hound/Faceling/Scratcher/Bone Thief（并修正 `EXTRA_ENTITY_SQUADS[1]`）。
- `shared/mapgen.js` 新增 `makeGarageLayout()` / `carveGarage()`：
  - 在 `carveParking` 基础上于四个角落各建一个 4×4 侧房（5×5 墙环+一个入口）；每个侧房柜子里固定 1 把 `elevator_key`，共 4 把。
  - 车库中部停放 4 辆彩车，位置自西向东 `x=10/14/18/22, z=15`，颜色顺序红、蓝、绿、黄；每辆车清出 3×3 空地。`map.garage.cars/carOrder` 保存线索。
  - 电梯面板固定在 `(mid,1)` 北墙。
- Voxel：`buildColoredCarModel` 参数化车漆，四辆红/蓝/绿/黄模型；`buildTaskModel('elevator')` 建 4 色电梯按钮面板。Canvas 回退：四个 `buildGarageCarSprite` 颜色贴图、task sprite elevator 别名。
- `specialProps` 返回 4 个颜色车 prop；`map.garage` 提供验收字段。钥匙柜在 `addGarageKey()` 生成（locker 容器），`carveGarage` 确保侧房与出生点/大厅连通（修复过 (1,1) 出生点被左上房墙环覆盖的 bug，左上侧房移到 x=8）。

### 1.2 电梯谜题与任务锁

- `shared/puzzles.js`：`colorcopy` 生成器（red/blue/green/yellow 四色洗牌，不重复），`expectedAnswer`/`checkPuzzle` 逐位比较。
- `src/puzzle-ui.js`：`_render_colorcopy` 四格显示+红/蓝/绿/黄按钮+退一格/清空；四格填满自动提交，服务器拒绝后 `reject()` 清空。CSS 添加 `.colorcopy-*`。TASK_INFO elevator 的文案说明彩车自西向东顺序。
- `shared/room.js`：objectives `elevatorKeys/needElevatorKeys`；拾取计数/提示；`_taskLockReason` 锁 elevator（缺钥匙数）；`_missingObjectives` 和 `_objectiveLabel` 加入电梯钥匙。
- HUD/dossier：`电梯钥匙 ×4` 目标文本，`_nextObjective` 指向未拾取的 elevator_key；任务芯片走 tasks 汇总。
- 客户端出口/任务沿用现有电梯交互；未实现 Floor 4 闸门与 Hub 私有联动。

### 1.3 兼容

旧 `warehouse` 主题/`lockbox` 机制仍保留给其它旧层/测试；旧 Level 1 仓库不再被使用。v1.28/v1.29 的 L0 实体 Manila、阈限回廊、梯子/平衡、v1.27 的碰撞盒/同层预测、v1.26 的 L188 保持。

## 2. 测试

- `node --test tests/*.test.js` **87/87**：
  - 新增 `v1.30 Level 1 Habitable Zone garage...`：4 侧房/4 车顺序/4 电梯钥匙/电梯 colorcopy/无随机 keycard/Skin-Stealer 且无 Hound/侧房 A* 可达。
  - 更新 L1 co-op 顺序为 elevator/colorcopy、实体 v1.16 期望为 Skin-Stealer、L0/L1 锁与 items 计数、colorcopy 未覆盖的旧 puzzle 序列。
- 浏览器（最终构建）：
  - `e2e-single`：通过。L0 新官流→L1 侧房钥匙（服务器 Room 的真实 open/pickup 消息收集，因为专用 E 键拾取在此测试的锁柜状态会卡住）→ colorcopy 真实 UI 点击→电梯→后续主线直到胜利。
  - `e2e-v128`（L0 实体 Manila/Liminal）、`e2e-v125`（双端网络）、`e2e-v126`（L188/碰撞/蜘蛛）、`e2e-v122`、`e2e-save`、`e2e-multiplayer` 通过（multiplayer 已改为给 host 用 Skin-Stealer 直接致命击杀，并在 guest 过 L1 前预置 elevatorKeys=4，真实 UI 解 colorcopy）。
  - 性能敏感项 `e2e-v127`、`e2e-lowspec` 单项复跑通过（连续跑时一次 3.64 m/s / 低配 fps 阈值失败，属后台负载波动）。
- 未重跑 guest-entry/killcams/touch/public-url 与整套 `npm run test:e2e`；L0/L1 旧 v123/v124 替换仍未迁移。`e2e-single` 使用服务器消息预收集电梯钥匙，因此原生 E 键开侧房柜的 L1 交互目前只有地图/单元与 UI 间接覆盖。

## 3. 构建与上线

- `dist/index.html` **1,295,236 B**；`play.html`/`后室回声_双击即玩.html` 各 **11,992,267 B**。
- 旧 pid 24860（v1.29）停止；新 pid **9676**；`/api/health` `{"ok":true,"name":"backrooms-echo","rooms":49,"players":0}`，`saves/` 49 个。
- 公网 <https://desktop-78mme3q.tail8be3c9.ts.net/> HTTP 200，含 `v1.30.0`、`v1.30 阶段 A2`，页面长度 1,253,717 字符。
- 日志 `docs/verification/*-v1.30.0.log`；截图 `docs/screenshots/118-colorcopy-elevator-v130.png`、`119-garage-v130.png`（后续归档）。

## 4. 未完成（阶段 A 剩余）

- A3 The Hub（终端 3 次、itheardyou、Gate.exe、Smiler 灯光走廊、Floor 4 闸门联动）
- A4 Level 2 Pipe Dreams（官方管道连接；当前 Level 2 仍为原创泳池）
- A5 Level 3 Electrical Station（9 保险盒/3 区、Hound、手电驱退；当前 Level 3 仍为原创方庭）
- A6 Level 4 Abandoned Office（椅子/桌子/饮水机/书计数门码；当前 Level 4 仍为原创乐园）
- 阶段 B–E 全部未做。

总目标保持 active，不能标记完成。
