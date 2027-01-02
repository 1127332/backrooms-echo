# v1.75.0 验证记录（Level 0 下层地面箭头）

日期：2027-01-02（Asia/Shanghai）

B 站 P1 的 2:36–2:58 段显示：单人从平衡梁掉到下层后，黄色房间地面/墙面上有箭头，指向出口楼梯。v1.70 已做了下层落点与楼梯，但下层没有任何方向指引；本版在下层地面补上 7 个黄色箭头，让路线更接近实机。

## 1. 改动

- `shared/mapgen.js`：
  - `balanceRoom.lower.arrows` 新增 7 个箭头数据（格位与方向）：
    - `(14,25)`、`(14,23)`：向北；
    - `(14,21)`、`(16,21)`、`(18,21)`：向东；
    - `(19,22)`、`(19,21)`：向北到楼梯 `(19,20)`；
  - 只增加下层元数据，不改 `lower.start`、`lower.exit`、墙圈、服务器落层或楼梯回程。
- `src/voxel3d.js`（`_addPitLowerRoom`）：
  - 用 `THREE.Shape` + `ShapeGeometry` 画平面箭头（尖头 0.95m、杆 0.26m 宽，总长约 1.4m），材质为浅黄色发光样式，放在 y=0.09；
  - 每个箭头按 `dx/dz` 旋转 Y 轴朝向，平铺在下层地面；不会阻挡玩家/不与碰撞交互；
  - 箭头由世界遍历统一销毁，不新增网络/存档字段。
- 测试：
  - `tests/balance-room.test.js` 新增 7 个箭头、首/中/末方向断言；既有落层/楼梯/单机测试不变。
  - 单测 **130/130**。
- e2e：
  - `e2e-single` 在落层截图后增加朝北的镜头并输出 `v175-l0-lower-arrows`，日志 `captured lower-section floor arrows toward the stairs`；仍继续完成 `lower stair completed...` 与 `E2E_SINGLE_OK`。
  - `e2e-multiplayer` 回归通过（`E2E_MULTIPLAYER_OK`）。

## 2. 验证

- 单元测试：**130/130**（`docs/verification/unit-v1.75.0.log`）。
- 单机 e2e：`E2E_SINGLE_OK`（`docs/verification/e2e-single-v1.75.0.log`）。
- 联机 e2e：`E2E_MULTIPLAYER_OK`（`docs/verification/e2e-multiplayer-v1.75.0.log`）。
- 构建：
  - `dist/index.html` **1,432,742 B**；
  - `play.html` / `后室回声_双击即玩.html` 各 **12,129,773 B**（`docs/verification/build-v1.75.0.log`）。
- 部署：
  - 旧 pid 11068 → 新 pid **20940**；
  - 公网 HTTP 200，页面 **1,371,310** 字符，含 `v1.75.0`、`v1.75 Level 0 下层地面箭头`（`docs/verification/public-page-v1.75.0.log`）。
- 截图：`docs/screenshots/179-l0-lower-arrows-v175.png`；实际画面能看到从落点朝北的浅黄色箭头。

## 3. 诚实边界

- 箭头是本项目自制的地面四边形箭头，不是官方贴图；没有动画、磨损或墙面箭头。
- 箭头路线只针对当前自制的 8×9 密封下层房间的 7 个格位；下层仍是单层引擎里同高度近似，不是官方实机的大体量下层空间。
- 不改下落/徒步/楼梯/放绳任何服务器判定；本版只是空间指引。
- 其它层与全流程仍未完成，goal 保持 active。
