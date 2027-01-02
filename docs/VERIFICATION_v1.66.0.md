# v1.66.0 验证记录（Level 0 白色手电筒房间）

日期：2027-01-02（Asia/Shanghai）

v1.65 已把“找到手电筒才能按 F”接入，但手电筒放在起点柱廊柜子里；桌面 L0 第二张抽帧显示手电筒在一间白色小房间内。本版只把该拾取物搬进新建的白色房间，F 门控/非 L0 自动拥有等逻辑不变。

## 1. 改动

- `shared/mapgen.js` `carveLobby0Extras`：
  - 在起点柱廊东侧新建 5×7 白色房间 `flashlightRoom = { id, x0:18,z0:5,x1:22,z1:11, entryCell:{x:17,z:7}, openings:{west:[7]} }`；
  - 房间外圈墙 x=17..23,z=4..12，内部 x=18..22,z=5..11 清空；入口走廊 x=13..17,z=7（接到起点柱廊 x=12 东侧）；
  - 房间 furniture specialProps：书架×2、书桌×1、书堆×1（使用现有模型）；
  - `reserved` 标记房间与走廊，避免随机缝合/道具生成侵入；
  - 手电筒拾取物从起点柜子 `(1,3)` 移到房间东墙柜子 `(22,7)`（wall [1,0]）。
- `shared/mapgen.js` map 返回新增 `flashlightRoom` 字段；`lobbyMeta.specialProps` 合并上述家具。
- `src/voxel3d.js` `_addWhiteRooms`：白墙/地/顶覆层现在同时读取 garage 的 whiteRooms 与 Level 0 的 `map.flashlightRoom`，在房间西墙 z=7 处按 `openings` 留出入口；室内家具用现有 shelf/desk/bookStack 模型。
- `shared/config.js` Level 0 描述改为“起点柱廊东侧白色手电筒房间 (x18..22,z5..11) 的东墙柜子”。
- 测试：
  - `tests/flashlight.test.js` 更新为白色房间元数据、手电筒在 `(22,7)`、拾取/F 门控/非 L0 自动拥有；
  - `tests/mapgen.test.js`、`tests/room.test.js` 的 L0 specialProps 精确数组断言改为前 3 个 portal 项，并检查书架家具存在；
  - 全量单测 **130/130**。
- `scripts/e2e-single.mjs`：在 F 键测试前拾取手电筒并截图 `v166-l0-flashlight-room`（拾取后白色房间/柜子/提示）。

## 2. 验证

- 单元测试 **130/130** 通过（`docs/verification/unit-v1.66.0.log`）。
- `e2e-single` 通过（`E2E_SINGLE_OK`；日志含 `found flashlight; F enabled`、`screenshot v166-l0-flashlight-room`）。
- `e2e-multiplayer` 通过（`E2E_MULTIPLAYER_OK`）。
- 截图：`docs/screenshots/171-l0-flashlight-room-v166.png`（白色墙面/地面、房间柜子、拾取提示“获得 手电筒（按 F 开关手电）”）。
- 构建：`dist/index.html` **1,383,527 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,080,558 B**；外部 JS/CSS 引用 0。
- 部署：旧 pid 18752 → 新 pid **24036**；`/api/health` 为 `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,325,607** 字符，含 `v1.66.0`、`v1.66 Level 0 白色手电筒房间`。

## 3. 诚实边界

- 房间是 5×7 的方块化白色覆层房间，不是抽帧里带黄色楼梯/栏杆的完整白房间；只放了现有书架/书桌/书堆/柜子，没有黄色楼梯模型。
- 白墙/地/顶覆层只在 WebGL 生效，2D 低配 fallback 仍用大厅基础贴图；家具为装饰，不新增交互。
- 手电筒仍是单只拾取+按 F 开关；从非 L0 层开始自动拥有，进入非 L0 层也会自动拥有，不要求重新寻找。
- 其它：L0 全层大厅/主走廊、Level 1/2 剩余实机细节、Level 5 完整酒店/P8、其它层与阶段 C–E 仍未完成；全流程远未完成。
- 本轮修改随后提交并推送到 GitHub `main`。
