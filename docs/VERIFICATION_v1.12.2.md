# 《后室：回声》v1.12.2 二次复核整改与验证报告

日期：2026-12-31 · 范围：v1.12.1 独立复核未通过项 + 用户追加的“后期五层地图不要同一模板”。

## 1. 未通过项逐条处理

| 复核意见 | 修复 | 证据 |
| --- | --- | --- |
| 温室玻璃房主景几何错误：肋梁水平悬置、玻璃板竖立、屋脊不闭合 | 重写 `_addGreenhouseExtras` 屋面：`xAxis = (-sx·halfX, rise, 0) / slopeLength`、`yAxis = (0,0,sx)`、法线 = 两者叉积；用 `Matrix4.makeBasis` 摆放两块 `PlaneGeometry(slopeLength, roofDepth)` 玻璃板，使其真正从檐口倾斜到屋脊；屋脊梁沿 Z（`roofDepth = 2·halfZ+0.3`）、7 根坡向肋梁 `rotation.z = atan2(rise, -sx·halfX)`；玻璃双面 Lambert，`opacity .2`。 | `src/voxel3d.js::_addGreenhouseExtras`；`docs/screenshots/40-greenhouse.png`、`50-task-seedbed.png`（已重拍，可见闭合的斜玻璃顶与檐→脊肋梁） |
| 温室仍残留旧方庭的方形太阳与粉色光环 | `_buildSky` 保存 `sunBlock` / `halo`；`_applyEnvironment` 在 `theme==='greenhouse'` 时隐藏 `sunBlock`、`halo` 与全部 `rings`；白云保留，太阳光只作为照明不显示方形太阳。 | `src/voxel3d.js` 的 `_buildSky` / `_applyEnvironment`；截图 40、50 中已无方形太阳 / 粉环 |
| 使用说明写“21 项”；架构段称新终端走旧 alias；38/26 号截图说明与 +24 m 出生点不符 | 说明同步为 25 项；架构段改为专用 `finishTaskDevice` 模型 / 像素分支；38 号图按真实 `start.x + 24` 重拍，标注为“冻结尸潮后从真实开局位置回望，10 只在 24 m 外，前方拐角另有 1 只笑魇”；26 号图改标真实开局视角朝出口。 | `README.md`（本版本重新生成并复制到 `交付/后室回声_v1.12.2_使用说明.md`）；`docs/screenshots/26-level-bang.png`、`38-level7-horde.png` |
| 五个新终端提示重复名称 | `TASK_INFO.verb` 改为“查看保险丝配平 / 查看花圃数织 / 查看登机口译码 / 查看放映机校片 / 查看配药量杯”；新增提示一致性单元测试；重拍 49–53。 | `shared/config.js`；单测 `task terminal prompts do not repeat the terminal name`；截图 `49–53` 中均为“查看XX短句 + 装置名”且不再重复 |
| 性能未覆盖 L9–L13，L0 的 48.4 fps 不能代表后期场景 | `e2e-webgl.mjs` 增加开发者模式顺序进入 L9–L13 的实测：每个关卡先预热 1.6 s（同时去掉入场遮罩、加 spawnProtection），再取三个 900 ms 窗口的中位 fps；记录 draw calls / triangles 到 JSON。`e2e-lowspec.mjs` 同类增加 L9–L13 Canvas 4× CPU 降速采样（三个 850 ms 窗口中位），并把 L0 基准改为窗口 / 渲染耗时中位数，减少偶发 GC 误判。 | 下方性能表；`docs/verification/webgl-late-wing-perf-v1.12.2.json`、`canvas-late-wing-perf-v1.12.2.json`、`e2e-v1.12.2.log` |

### 性能实测（1440×900 WebGL 均衡 / Canvas 337×190 均衡，4× CPU 降速）

| 关卡 | 主题 | WebGL 中位 fps | WebGL draw calls / triangles | Canvas 中位 fps |
| --- | --- | ---: | ---: | ---: |
| L0 | 潮湿大厅（对照） | 35.4（单窗口） | 239 / 177,008 | 25.1（基准中位） |
| L9 | parking | 36.6 | 407 / 117,868 | 24.1 |
| L10 | greenhouse | 29.9 | 888 / 358,140 | 29.2 |
| L11 | airport | 31.4 | 438 / 168,034 | 18.8 |
| L12 | cinema | 38.5 | 365 / 123,356 | 25.4 |
| L13 | ward | 33.0 | 581 / 132,104 | 18.6 |

- 断言阈值：WebGL 每层 ≥20 fps；Canvas 低配 ≥18 fps、均衡 ≥15 fps；L0 的 Canvas 均衡 ≥15 fps、低配 ≥18 fps。所有阈值均满足。
- **可信度说明**：首次加长实测时，L13 单窗口曾读到 4.2 fps（L0 也发生大幅波动）。立即用独立诊断脚本重测同一 build：L13 连续 3 次采样 34.5–36.7 fps，低画质 53 fps；随后 e2e 两次完整运行 L13 中位分别为 36.2 / 33.0 fps。首轮 4.2 fps 不能复现，属于无 GPU 的无头浏览器在多次切关后的瞬时卡顿；因此测试采用预热 + 多窗口中位数，并保留了早期失败日志结论于本报告。没有通过降低几何 / 降低阈值的办法掩盖问题。
- WebGL L10 的 888 draw calls 较高（大量玻璃格 / 道具均是独立 Mesh），但中位仍 29.9 fps；后续若继续优化可对静态玻璃 / 肋梁做 `mergeGeometries`，但这不是本次未通过项。

## 2. 用户追加：后期五层地图不再共用模板

`shared/mapgen.js` 新增 `config.layout` 分支与 5 个楼板生成函数（原 `escapeRun` 与 `openYard` 保留给旧层）：

| 层 | layout | 生成策略 | 固定种子 424242 的 floor 占比 | exit BFS 长度 |
| --- | --- | --- | ---: | ---: |
| L9 | parking | 大平层，4 列宽车道，按 8×6 节奏铺设 2×3～3×4 的实心柱岛（随机 82% 概率出现） | 654 / 729 = 0.90 | 52 |
| L10 | greenhouse | 开敞大平层 + 十字通廊；四列 × 四排 3×2 花圃种植岛（约 86% 概率出现） | 445 / 529 = 0.84 | 44 |
| L11 | airport | 2 格宽环形候机廊（外框 3..size-4）+ 中央服务核；四边各 3 个 3×3 登机口休息室；从 (1,1) 值机支路接入 | 279 / 729 = 0.38 | 48 |
| L12 | cinema | 十字门厅（2 格宽东西/南北通廊）+ 四角 6×6 放映厅 + 每厅 2 格宽放映员短廊 + 顶部到达走廊 | 268 / 625 = 0.43 | 41 |
| L13 | ward | 三条东西向 2 格宽病房走廊（z=4/12/20）+ 南北 2 格员工脊廊（x=6）+ 两排三列 4×6 病房 + 左侧治疗室与连接门 | 405 / 729 = 0.56 | 46 |

测试 `the five late-wing levels use genuinely different floor-plan families`（`tests/mapgen.test.js`）断言：五层 layout 依次为 parking/greenhouse/airport/cinema/ward；固定种子下 size+floor+exitPath 特征两两不同；停车 / 温室为 >0.75 的开敞大平层，空港 / 影院 / 医院为 <0.7 的走廊房间型；8 个不同种子下 29×29 的三套布局生成的网格串互不相同。全部 25 项单元测试与 mapgen 可达性断言（全 14 层 × 24 种子）通过。

**边界说明**：本次重做的是后期五层（L9–L13），与此前主题 / 谜题重做范围一致；旧 0–8 层仍用原来的递归回溯迷宫或开放方庭（Level ! 仍是 U 形逃生廊）。没有把旧的 6 张迷宫也改成新算法——那会改动已验证的关卡节奏并扩大风险；如果用户要继续，下一步可以把仓库 / 办公 / 商厦也各做成独立 layout。

## 3. 最终验证证据（2026-12-31）

- `npm test`：**25 / 25** 通过（`docs/verification/unit-v1.12.2.log`）。新增测试：
  - `the five late-wing levels use genuinely different floor-plan families`
  - `task terminal prompts do not repeat the terminal name`
- `npm run test:e2e`：**8 套全通过**（`docs/verification/e2e-v1.12.2.log`）：`E2E_WEBGL_OK`, `E2E_STANDALONE_OK`, `E2E_SINGLE_OK`, `E2E_MULTIPLAYER_OK`, `E2E_LOWSPEC_OK`, `E2E_ESCAPE_RUN_OK`, `E2E_ENTITIES_CANVAS_OK`, `E2E_TOUCH_OK`。
- 构建：`dist/assets/index-*.js` 873.06 kB（gzip 246.87 kB）；CSS 80.78 kB（gzip 18.15 kB）；`后室回声_双击即玩.html` **969.7 kB**，externals = 0。
- 单人流程：真实点击解完 13 种谜题并逐层完成 14 层（含五套新地图），最终 `14 / 14`，无 pageerror。
- Level ! 真实键盘：19.2 秒通关，出口 84 HP，末尾 `chased:false`、体力约 57；初始声纹计数 `{hound:2, partygoer:6, skinstealer:1, clump:1}`。
- 脚本 `scripts/diag-l13.mjs` 只是首次排查 4.2 fps 时的诊断脚本，非 e2e 链的一部分；结果记录于本报告。

## 4. 可选建议取舍

- **未做**：实体声纹方向字幕 / 图标；garden 行列实时错误提示、cipher 错误后保留输入；触摸端更大按钮与 L9–L13 触屏 e2e；Canvas 后期地标专属像素图（当前 fallback 到 buildCrate）；解谜成功专属演出；可解锁声纹图鉴与听辨训练；自适应空间混音 / 威胁优先字幕。
- 其中**触屏热区**与**静音可达性（方向字幕）**若继续迭代优先级最高；本轮已经因复核未通过项和地图重做而控制范围，不再对外宣称这些已完成。
- 本次修复了 `sz is not defined` 温室运行异常并重新通过全套 e2e；任何新增内容均以最终 `e2e-v1.12.2.log` 与 `unit-v1.12.2.log` 为准。

## 5. 交付

- ZIP：`交付/后室回声_v1.12.2_十三谜题修订版.zip`，由 `scripts/package-release.py` 以 Python `zipfile` 生成并校验（中文条目 UTF-8 flag / `testzip()`）。
- `交付/SHA256SUMS.txt` 覆盖 ZIP、单文件 HTML、使用说明、本报告及原有鞋码工具 ZIP。
- 旧 v1.12.1 / v1.12.0 交付文件已清除；`交付/backrooms-echo` 旧 v1.1.0 目录不再存在。
