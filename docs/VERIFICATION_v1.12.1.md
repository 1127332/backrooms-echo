# 《后室：回声》v1.12.1 复核整改与验证报告

日期：2026-12-31 · 范围：v1.11 → v1.12.0 独立复核未通过项 + 少量顺手改进。

## 1. 结论摘要

| 复核意见 | 处理 | 可复核证据 |
| --- | --- | --- |
| 后期五层主题仍只是换色复用 | 五层全部重做表面贴图、道具表、任务终端模型；温室增加专属玻璃房外景 | `textures.js` 的 `parking* / greenhouse* / airport* / cinema* / ward*` 表面函数与 5 个真实 `surfaceBuilders` 条目；`voxel3d.js` 的 20 个新地标模型、`_addGreenhouseExtras`、5 个专用 `buildTaskModel` 分支；截图 `docs/screenshots/39–43`、`49–53` |
| 新声纹在单人 Level ! 听不到；Faceling 从未发事件 | Level ! 开局为 10 只 chase 怪发 initial roar；本人被咬也播攻击者声纹；Faceling 进入 stare 时发一次；笑魇补 entityCue 分支 | `shared/room.js` 的 escapeRun initial roar 与 `_updateFaceling`；`src/main.js` 本地受击分支；`src/audio.js` 的 `entityCue` / `cueCounts`；测试与 e2e 日志见下 |
| ZIP 中文条目乱码；交付有旧包 / 旧 SHA | 改用 Python `zipfile`（UTF-8 flag）打包；删除旧 `交付/backrooms-echo` 与 v1.12.0 文件；重写 `SHA256SUMS.txt` | `scripts/package-release.py`；`交付/SHA256SUMS.txt`；交付根目录清单 |
| Level ! 过期规则：“两只潜行者从身后追来” | 同步 `shared/config.js`、README 玩法细则；加一致性测试；重新 build 所有 HTML | 测试 `Level ! dossier description matches the actual 11-entity roster`；`grep` 结果 |
| 可选：量杯无撤销 / 重置 | 已加 `撤销上一步`、`全部倒空重置`，e2e 真实点击 | `src/puzzle-ui.js` 的 `_undoPour` / `_resetPour`；e2e-single 驱动 |
| 可选：验证过程不可复核 | 保留本报告及两份原始日志；交付加校验文件 | `docs/verification/unit-v1.12.1.log`、`e2e-v1.12.1.log`；`交付/SHA256SUMS.txt` |
| 可选：单一数据源 / 主题化成功回报 / 可玩声纹图鉴 / 追逐距离声轨 | **未做**（不属于本次未通过缺陷；控制范围，避免扩大风险） | 见第 5 节取舍 |

## 2. 主题整改细节（可逐项对照截图）

`src/textures.js`
- **surfaceBuilders** 不再有 `parking = warehouse / greenhouse = courtyard / airport = pool / cinema = lobby / ward = pool` 这五行 alias。五套均为真实条目，每套 4 种墙变体 + 地面 / 地面变体 / 天花板 / 亮灯天花（新增 39 个独立表面函数，部分同主题条目共用）。
- **parking**：P 车位牌（蓝底白 P 位图）、蓝底转向箭头牌、黄黑警示条、混凝土施工缝；地面沥青 + 车位线 + 油渍；天花板管线。新地标：停放车、路锥、轮胎堆、A 型路障、桶。
- **greenhouse**：玻璃格 / 藤蔓 / 种植槽 / 大叶片墙；泥土与石板路；专属 `_addGreenhouseExtras` 把出生点前方替换为两只抬高花槽（木框、土、花丛）、8 根钢立柱、横梁、双坡半透明玻璃顶、7 根肋梁、4 团薄雾（`SpheresGeometry` 半透明），**不再调用旧 `_addCourtyardExtras` 的泳池 / 立柱 / 泳圈**。地标：种植床、花车、浇水壶、修剪树、树。
- **airport**：金属壁板、舷窗（云 / 天际线）、黑底航班显示牌、蓝底白箭头登机牌；蓝金导引地砖 / 深蓝菱纹地毯；吸顶灯盘；地标：四联候机椅、航班牌立台、行李车、伸缩带隔离柱。
- **cinema**：红丝绒褶壁、金框原创星月 / 山形海报、壁灯、深红墙；星纹红地毯 / 暗色拼砖；暖色筒灯天花板；地标：三联丝绒椅、胶片推车（双大盘 + 镜头）、爆米花车、海报架。
- **ward**：浅绿瓷砖、病房门、绿十字标牌、隔帘墙；淡绿方格 / 水磨石地面 + 导诊线；白绿灯盘；地标：医院病床、输液架、折叠隔帘、药车。
- `THEME_PROPS` 五套全部改为新模型表（共 30 条），20 个新建模函数注册进 `PROP_BUILDERS`。Canvas 后备的 `PROP_BUILDERS` 未逐类新画，仍回退 `buildCrate`（低配视觉不影响本次 WebGL 主题判定）。

**任务装置**（`src/voxel3d.js` 的 `buildTaskModel`）：
- `ampbox`：保险丝管 + 电表 + 闸刀（截图 49）；`seedbed`：斜面 4×4 滴灌盘 + 储水箱（50）；`gate`：航班屏 + 闸机柱 + 扫描台（51）；`projector`：胶片盘 ×2 + 镜头（52）；`infusion`：输液袋 ×3 + 配药车（53）。
- 这五类在 `buildTaskModel` 的 alias 解析前直接 return；`textures.buildTaskSprite` 也新增对应像素分支并移除旧 alias（`projector` 使用原本已有、之前被 alias 遮蔽的专用像素机）。

截图：`docs/screenshots/39-parking.png` … `43-ward.png`（1440×900 实机）、`49-task-ampbox.png` … `53-task-infusion.png`（1440×900 实机，由 `scripts/capture-late-wing.mjs` 拍摄，设备在场并出现交互提示）。

## 3. 实体声纹可达性

整改前：
- `roar` 只在 chaser 从非 chase 进入 chase 时发送；Level ! 开局 10 只怪直接是 chase，所以无初始事件。
- 本人被咬只调用 `audio.hurt()`。
- `_updateFaceling` 没有任何 `_event`。

整改后（`shared/room.js` / `src/main.js` / `src/audio.js`）：
- `_loadLevel` 广播等级并同步快照后，对 escapeRun 中 `mode === 'chase'` 的 10 只怪各发 `{kind:'roar', monsterType, initial:true}`。笑魇保持 `mode:'idle'`，不计入。
- `entityCue` 为每种怪加 `cueCounts[type]++` 与 `lastCue`。真实 L7 e2e 读到 `{"hound":2,"partygoer":6,"skinstealer":1,"clump":1}`。
- `handleEvent('attack')` 若 `targetId === state.selfId`：`hurt()` 后调用 `entityCue(event.monsterType ?? 'hound', 0.62)`。
- `entityCue('smiler')` 调用 `smilerWake(gain*0.8)`，不再落回 hound growl。
- `_updateFaceling` 在 `mode` 从非 stare 切到 stare 时发送带 `monsterType:'faceling'` 的 `roar`；后续 stare 帧不重复发送。
- 单测：`single-player entity cue events fire for the initial Level ! horde and for Facelings` 断言 10 条 initial roar 类型计数 = `{hound:2, partygoer:6, skinstealer:1, clump:1}`，以及 Faceling 只发 1 条（连调两次仍 1 条）。
- 证据日志：`docs/verification/e2e-v1.12.1.log` 第 199 行起：`initial entity cues: {"hound":2,"partygoer":6,"skinstealer":1,"clump":1}`。

未验证项：没有音频录制 / 人工试听，结论是“音效分派路径可达且不报错”；音质与音量平衡仍需人耳评价。

## 4. 构建、测试与数据（2026-12-31 最新一轮）

命令：`npm test`、`npm run test:e2e`（后者先 `npm run build`）。

- 单元测试 **23 / 23** 通过（`docs/verification/unit-v1.12.1.log`）。
- 端到端 **8 套全通过**：`E2E_WEBGL_OK`, `E2E_STANDALONE_OK`, `E2E_SINGLE_OK`, `E2E_MULTIPLAYER_OK`, `E2E_LOWSPEC_OK`, `E2E_ESCAPE_RUN_OK`, `E2E_ENTITIES_CANVAS_OK`, `E2E_TOUCH_OK`（`docs/verification/e2e-v1.12.1.log`）。
- 生产构建（Vite）：CSS 80.78 kB（gzip 18.15 kB）；JS 871.07 kB（gzip 246.21 kB）；单文件 HTML `后室回声_双击即玩.html` 967.7 kB，external JS / CSS refs = 0。
- WebGL 1440×900 均衡：**48.4 fps**、79 draw calls、169,944 triangles（`e2e-webgl`）。
- Canvas 后备（4× CPU 降速）：均衡 29.4 fps / 16.3 ms 每帧；低配 35.7 fps / 11.37 ms 每帧。
- Level ! 真实键盘 Sprint 测试（`scripts/e2e-escape-run.mjs`，不传送、不开 `spawnProtection`）：**17.9 秒**到达并进入 L8；出口剩 84 HP；末段 `chased:false`、体力约 24（可被路线甩开）；开局 `cueCounts` 见上。测试与上一轮 18.1 秒 / 84 HP 一致，存在 0–1 次被咬的浮动。
- 单元测试同时验证：完全静止的玩家在 20 秒模拟内死亡；Level ! 描述包含十只追击者与 11 只总名单，不含“两只潜行者”。
- 内嵌截图：重拍 `01-landing.png`、`04-victory.png`、`10-handbook.png`、`26-level-bang.png`、`29/30-dev-mode*.png`、`39–43`（五主题）、`44–48`（五谜题）、`49–53`（五装置）。共 52 张。

## 5. 已做 / 未做的可选建议

- **已做**：量杯内撤销与重置；保留验证日志与报告；L7 规则一致性测试；首次检查中抓到的 `sz is not defined` 温室异常已修复并重新跑通全套 e2e。
- **未做（有意控制范围）**：
  - 不把后期解谜成功改成专属过场动画 / 场景回报；
  - 不做“可游玩实体声纹图鉴”（目前帮助里有全部实体文字说明，未做试听 UI）；
  - 不做 Level ! 距离驱动的动态音乐；
  - Canvas 后备的新地标道具仍回退为木箱贴图（WebGL 主路径已完整）。
- 已知小瑕疵：停车场地板线条与墙面牌较为重复（由方块贴图平铺导致）；配音与数值平衡未经第三方长时间试玩。

## 6. 交付与校验

- 交付包：`后室回声_v1.12.1_十三谜题修订版.zip` —— 由 `scripts/package-release.py` 使用 Python `zipfile` 生成，中文条目带 UTF-8 flag（bit 11），`ZipFile.testzip()` 返回 `None`。
- `交付/SHA256SUMS.txt` 列出本次 ZIP、单文件 HTML、说明、验证报告以及既有鞋码工具 ZIP 的 SHA-256；以该文件中的十六进制摘要为准。
- 旧 `交付/backrooms-echo`（v1.1.0 源码副本）及旧版 v1.12.0 / v1.11.0 交付文件已删除，避免误开。
