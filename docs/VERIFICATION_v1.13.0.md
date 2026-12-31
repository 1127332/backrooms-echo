# 《后室：回声》v1.13.0 玩法扩展与验证报告

日期：2026-12-31 · 范围：用户新增需求（快捷键、理智、Level ! 改版、多人观战/团灭重开、撞墙过层、滑梯）。

## 1. 本轮交付的内容

### 快捷键变更 / 可自定义
- 快捷道具默认键从 Q/R/Z/X/G 改为 **1 杏仁水 / 2 电池 / 3 绷带 / 4 镇静剂 / 5 能量饮料**；手电 F、互动 E、地图 M 可继续使用。
- 暂停菜单新增 **「快捷键」**：点击任意动作再按新键即可改绑（共 8 项：五种道具、手电、互动/开门、探索雷达）。冲突键会互换原键，Esc 取消；保存到 `localStorage['backrooms.keybinds.v1']`，刷新后保留；「恢复默认」一键还原。HUD 的道具格、手电标签、雷达提示和互动提示键帽会同步更新。

### 理智重做
- 服务端 `Room.update` 不再在 `sanity <= 0` 时按 1.55 HP/s 暗扣生命。理智改为三个可读阶段并显示在 HUD：**清醒 ≥60 / 动摇 25–59 / 崩溃 <25**（`100 · 清醒` 这样的文本）。
- 进入 **崩溃**（<25）后，每约 7–11 秒触发一次只发给该玩家的 `hallucination` 事件：三种随机文案 + 全屏闪烁条纹（`#hallucination-layer`，1.35 秒）+ 合成的低语/错步声，不造成伤害；安全且无威胁时理智自然恢复 0.6/s，打开手电时 1.15/s。杏仁水 +45、镇静剂 +40 保持。
- 在独自站在安全处 11 秒的模拟中，HP 保持 100 且至少出现一次 `hallucination`；见 `tests/room.test.js` 的 `v1.13 sanity collapse…`。

### Level ! 改版
| 项 | 实现 |
| --- | --- |
| 直线走廊 | `shared/mapgen.js` 的 escapeRun 改为 **29×29 地图中的 3 格宽东西向直线长廊**（原 U 形回廊取消），(1,1) 出生点经 L 形值机支路接入；玩家在长廊中段第 7 格中心（`map.escapeSpawn`，+24 m）面朝东，十只追击者在身后起点。 |
| 障碍物 | 在 x=10、14、18、22、26 处随机封锁 3 条车道中的 2 条，留 1 条可绕行；真冲刺脚本从 18.6 s、100 HP 跑完，站立仍会被抓。 |
| 左右侧门 | 走廊两侧各有 2 扇门（共 4 扇，`map.sideDoors`）。门所在格在打开前是实心墙，3D 里是深红门板 + 金框；交互提示“打开侧门 / 推开画叉的门”。打开后服务端把门格改为地面并广播 `sideDoorOpened`，Voxel 重建世界露出后面的 4×4 房间。 |
| 画叉门 | 每个种子在 4 扇门中随机一扇标红叉（`marked:true`，3D 上有巨大发光红 X + 红光）；打开它会在房间内 **新增 6 只笑魇**（普通侧门是空储物室），之后用闪光可逼退它们。真实截图：`docs/screenshots/55-level7-xdoor-closed.png`、`56-level7-xdoor-smilers.png`。 |
| 警报声 | `AudioEngine.setAlarm()` 在 Level ! 进行中循环播放合成的两音 Saw/Square 警笛（1.55 s 一次，另带带通噪声），暂停/离层/失败即停；`main.js` 的 tick 按 `level===7 && screen==='playing' && !paused` 同步。无新增音频文件。 |
| 追击实体统一贴图 | WebGL 中 Level ! 的所有**非笑魇**追击者（潜行者/派对客/剥皮者/肢丛）改用同一个四帧像素幽灵贴图 `fly.png` 的平面公告板，朝摄像机、按追击速度 11 fps 或慢速 5 fps 播放；笑魇保留 3D 漂浮笑脸以配合“红叉门全是笑魇”。原 3D 模型仍在其他关卡使用。实现：`src/voxel3d.js` 的 `buildChaseBillboardModel` / `animateChaseBillboard`，贴图内嵌于 `src/chase-sprite-data.js`。 |
| 贴图来源 / 授权 | *Animated Creepy Ghost Sprite*，**ZaninDevelopers**，OpenGameArt，**CC0 1.0**；原包 `dark_ghost_enemy.zip` 的 fly.png（2560×640，4×640 帧）。原始文件 `assets/thirdparty/dark_ghost_fly.png`；来源链接、下载日期与授权原文见 `docs/THIRD_PARTY_ASSETS.md`。 |
| 撤离点 | 仍由任务解锁后使用；交互文案改为“进入撤离门 / 下一层电梯”；Level ! 为长廊尽头的门。 |

### 多人机制
- **阵亡后第三人称观战**：联机中本地玩家死亡且仍有活着的队友时，不再弹出 dead 结算页，而是保持 `screen='playing'`，顶部出现 `#spectator-bar`；`game.spectateTarget` 驱动 `_updateCamera` 的第三人称机位（目标身后 2.9 m、高约 2.5 m，遇墙自动缩到 2.3/1.7/1.1 m），HUD 的准星/道具栏淡化。按 **Tab** 或点“切换视角”在活着的队友间循环；目标阵亡会自动改选。`scripts/e2e-multiplayer.mjs` 已实际把房主打死并断言 `spectateId===guestId`、第三人称相机存在、观战条可见、dead 页未激活，之后客人解完 L1 带房主复活通过。
- **集体死亡重启当前层**：`_checkPartyState` 仍然进入 `failed` 事件（保留结算页与房主手动重试），但 `Room.restartTimer=2.4` 秒后会自动 `_loadLevel(true)`，`this.level` 不变（在 L1 就重开 L1）。测试 `v1.13 team wipe restarts the same level automatically` 断言等级不变与全员复活。
- **撞墙过层（低概率）**：`Game` 检测到朝墙移动被碰撞阻挡并持续推墙 0.9 s 后发 `{t:'phase'}`；服务端仅在玩家贴近墙（朝向前方 1.05/1.6 m 不可走）时接受，**每 3.2 秒最多判定一次，成功率 2.5%**。成功后进入下一层；不会在 Level ! 自动触发额外逻辑，仍可用。测试 `v1.13 wall phase is low-probability…` 覆盖失败（random 0.5）、成功（random 0）与冷却。
- **过层观战与切入点**：无论通过撤离门、撞墙还是滑梯进入下一层，`Room` 在 level 消息中携带 `entry:{by,byName,source,fromLevel,level,x,z}`，`game.entryMarker` 在雷达上画金色菱形“切入点”。\n  **设计取舍（重要）**：当前 Room 仍是“全队同一层”。因此当有人先过层时，其他玩家**跟着进入下一层**，并在 1.9 秒内自动切入该触发者的第三人称观战（`state.cutInId`），随后回到自己的第一人称；并没有做“其他人留在上一层独自探索”的分叉层状态。这是对“其他玩家切入观战、地图看见切入点”的可控实现。
- **滑梯（一次性）**：进入 **L1 仓库或 L2 泳池** 时（每局仅第一次进入其中之一，`slidesUsed` 之后保持 true，团灭重开或离层都不再生成），在 `floorCells` 中随机放置 **3 个**彩色滑梯（3D 有塔楼+斜梯+光晕，雷达上有带编号的彩点）。玩家走到滑梯旁按 E 投票；必须**所有活着玩家投给同一个 slideId** 才结算，否则只提示当前票数。结算时：
  - 该次刷新开始时随机指定的 1 个滑梯是陷阱；若全队选它 → 处决所有活人（`cause:'slide'`），随后走 2.4 s 自动重开**当前层**。
  - 选到其余滑梯 → 全队被随机传送到一个**不同于当前层**的层（0–13 中随机，排除当前），滑梯与投票立即清空；本局不再刷新。
  - 实现：`Room._spawnSlidesIfNeeded / _voteSlide / _resolveSlide`；客户端 `Game.slides/slideVotes`、`_nearbySlide`、`_computeHint`（“选择滑梯 / 全队必须选择同一个 · 只有一次机会”）、`tryInteract` 发送 `{t:'slide'}`。单元测试覆盖 3 个刷新、非全票不结算、分歧不结算、安全滑梯转层、陷阱团灭和不再刷新。

## 2. 验证（2026-12-31，最终一轮）

- `npm test`：**30 / 30** 通过（`docs/verification/unit-v1.13.0.log`）。新增 5 项：直线 Level ! + 侧门 + 6 笑魇；理智幻觉且不扣血；团灭自动重开当前层；滑梯全票/陷阱/传送/不重生；撞墙低概率与冷却。另更新了 Level ! 出生点测试使用 `map.escapeSpawn` 与朝东。
- `npm run test:e2e`：**8 套全部通过**（`docs/verification/e2e-v1.13.0.log`：`E2E_WEBGL_OK`, `E2E_STANDALONE_OK`, `E2E_SINGLE_OK`, `E2E_MULTIPLAYER_OK`, `E2E_LOWSPEC_OK`, `E2E_ESCAPE_RUN_OK`, `E2E_ENTITIES_CANVAS_OK`, `E2E_TOUCH_OK`）。其中：
  - 单人流：真实点击解开 13 谜题并完成 14 层（含新 Level ! 直道和所有新交互改动后的完整流程），`14 / 14`。
  - 双人流程：房主死亡 → 客人第三人称观战断言 → 客人通关 L1 → 房主复活；全部通过。
  - Level ! 真实按住 Shift 冲刺：**18.6 秒**，出口 **100 HP**，开局声纹仍为 `{hound:2, partygoer:6, skinstealer:1, clump:1}`；站立不动仍会在 20 秒内被追上（单测）。
  - 单文件构建：JS **945.31 kB**（gzip 271.34 kB），`后室回声_双击即玩.html` **1044.1 kB**，外部依赖 0。
  - WebGL 1440×900 均衡：L0 39.2 fps / 61 calls / 161,236 tris；L9 40.8、L10 38.8、L11 35.8、L12 37.4、L13 38.7 中位 fps（每层三窗口 900 ms 中位）。
  - Canvas 备份（4× CPU 降速）：L0 均衡 15.1 fps / 低配 28 fps；L9 19.7、L10 29.9、L11 20.0、L12 30.2、L13 24.5 fps。
- 实拍截图（`docs/screenshots/`）：`26-level-bang.png`（新直道真实开局）、`38-level7-horde.png`（从真实出生点回望 24 m 外的追击者，现为统一幽灵贴图）、`54-level7-chase-sprites.png`（贴图近景）、`55-level7-xdoor-closed.png`（红叉门）、`56-level7-xdoor-smilers.png`（开门后 6 只笑魇）。由 `capture-entities.mjs` / `capture-bang-v13.mjs` 在真实 Chrome+WebGL 下拍摄，页面错误 0。

## 3. 已知边界与未做项

- **分叉层未实现**：如第 1 节“过层观战与切入点”所述，全队仍同层推进；观战切入是 1.9 s 过场式 + 阵亡后持久观战，而非队友长期停留在旧层。若要做真正的分玩家层级，需要 Room 拆分为每玩家 map/level 并重做同步，属于下一阶段。
- **滑梯语义**：用户原话“滑梯为随机一个选了集体死亡，其余随机传送到其它层级”被实现为“刷新时随机指定 1 个陷阱滑梯；选陷阱团灭，选其他安全滑梯全队随机转层”。未在 UI 暴露哪个是陷阱（这是玩法的一部分）。
- **Canvas 2D 后备**：新滑梯、侧门实体门板与幽灵贴图是 WebGL 视觉；无 WebGL 时滑梯仍有投票机制/雷达点与提示，但侧门以墙体门格表示、没有红叉门板与 3D 笑魇房间外观；尚未补 Canvas 像素图。
- **未做人耳试听**：警报是合成的，测试只验证了状态切换和接口存在（未录下声轨做人工评价）。
- **未做自动化覆盖**：快捷键设置面板的 UI 点击/持久化、滑梯 UI 投票、多人 Tab 切换（只有 1 名队友时 E2E 只能验证自动选中）、撞墙客户端的 0.9 s 触发未放进 E2E；这些在单测/代码路径中已验证，建议下一步真实试玩确认手感。
- 旧的可选项（方向字幕、garden/cipher 就地反馈、触屏大热区与后期触屏回归、解谜专属演出、声纹图鉴、自适应混音）本轮未做。

## 4. 交付

- ZIP：`交付/后室回声_v1.13.0_十三谜题修订版.zip`，由 `scripts/package-release.py` 用 Python `zipfile` 重新生成（UTF-8 中文条目带 bit 11，`testzip()` 为 None）。
- `交付/SHA256SUMS.txt` 覆盖本次 ZIP、单文件 HTML、说明、本报告以及当前鞋码工具 v2 的 ZIP。
- 归档证据：`docs/verification/unit-v1.13.0.log`、`e2e-v1.13.0.log`、`webgl-late-wing-perf-v1.13.0.json`、`canvas-late-wing-perf-v1.13.0.json`、`docs/THIRD_PARTY_ASSETS.md`。
