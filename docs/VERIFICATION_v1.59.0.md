# v1.59.0 验证记录（Level 5 锅炉房 Deathmoth）

日期：2027-01-02（Asia/Shanghai）

长期全流程 goal 的增量。Deathmoth 的引擎支持早已存在（猎人类 AI、手电光吸引、3D/2D 模型、击杀镜头、音频），但 Level 5 配置里的 `deathmoths` 一直是 0；本轮把它正式放进恐怖旅馆锅炉房，补上该层当前缺失的实体。

## 1. 改动

- `shared/config.js` `LEVELS[24]`：
  - 新增 `deathmoths: 1`；更新关卡描述，明确锅炉房有一只死亡飞蛾、会被手电光吸引，仍缺喷涂罐/完整蜂群。
- `shared/mapgen.js` 怪物放置循环：
  - 对 `type === 'deathmoth' && config.layout === 'towerhotel'` 使用固定锅炉房出生点 `{ x: hotelMeta.corridor.x + 4, z: hotelMeta.boiler.z0 + 3 }`，本层 mapSize 43 时即 `(25,40)`，位于锅炉房东侧、红色罐体附近；不再走随机 `pickCell`。
  - 其它怪物、物品、任务、出口与门的生成逻辑未改。
- 复用现有 Deathmoth 系统（不改 AI 代码）：
  - `shared/room.js` 的 `deathmoth` hunter profile（sight 13.5、chaseSpeed 4.45、damage 20、sanity 16 等）；
  - 手电光下 sight ×1.35；
  - `src/voxel3d.js` 的 `buildDeathmothModel` 半空飞蛾模型与振翅动画、`src/textures.js` 的 2D sprite、`src/audio.js` 的振翅声、`src/kill-cam.js` 的 Deathmoth 击杀镜头。
- 测试：
  - `tests/hotel.test.js` 新增 `v1.59 Level 5 boiler room spawns the Deathmoth`：config 有 1 只、生成 map 恰有 1 只、`worldToCell` 回算坐标等于 `(corridor.x+4, boiler.z0+3)`、在锅炉房矩形内且可走、Room 启动后存在 live `deathmoth` 且为 `patrol`。
  - 其余 120 项单测保持通过（酒店、门、邮箱、235 密码、Hub、Level 1、Level 2、The End 等）。
- `scripts/e2e-single.mjs` Level 5 段新增截图步骤：把玩家放到锅炉房 (24,40) 朝东，并将飞蛾固定到 (25,40) 的 idle 展示姿态，截取 `v159-hotel-deathmoth` 以证明实体在锅炉房内真实渲染；正常游戏仍使用行进 AI。

## 2. 验证

- 单元测试 **121/121** 通过（`docs/verification/unit-v1.59.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `captured Level 5 Deathmoth in boiler room`、`恐怖旅馆 cleared`）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`；`docs/verification/e2e-multiplayer-v1.59.0.log`）。
- 截图：`docs/screenshots/161-level5-deathmoth-v159.png`（锅炉房内可见 Deathmoth 的翅膀、眼睛与躯干，以及红色罐体）。
- 构建：`dist/index.html` **1,371,885 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,068,916 B**；离线单文件外部 JS/CSS 引用 0。
- 部署：旧 pid 13032 → 新 pid **25388**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,316,149** 字符，含 `v1.59.0`、`v1.59 Level 5 锅炉房 Deathmoth`。

## 3. 诚实边界

- 只新增 **1 只** Deathmoth，没有蜂群/巢穴/多波生成；没有喷涂罐道具，也没有专门的“关灯/sight 降低”新机制（只沿用猎人通用隐匿与手电光 sight ×1.35）。
- Deathmoth 使用既有 hunter AI，并非为 Level 5 锅炉房定制的独立巡逻路线；固定出生点只是保证它进入锅炉房，后续仍会按通用 AI 追逐/攻击。
- 锅炉房仍沿用 `hotel188` 明亮酒店墙纸/地毯主题，没有 P8 实机的暗混凝土、黑暗光照、喷气/蜂巢等环境；截图也如实显示明亮墙面。
- 未做 `Deathmoth` 专属平衡/新音效变体；现有 3D/2D/音频/击杀镜头只是复用。
- Level 5 仍缺多厅室酒店、更多编号客房/浴室/镜面、完整 P8 锅炉房管道阀门/蜂巢/温度计/电梯流程；其它层与阶段 C–E 仍未完成，全流程远未完成。
- 未执行 git commit/push。
