# 后室：回声 · BACKROOMS ECHO

**方块 3D 后室生存网页游戏 · WebGL 高画质方块世界 · 梦核空间 · Canvas 2D 低配后备**

支持单人探索、1–6 人在线房间联机与手机触屏操作。无需下载客户端；除 Level ! 关卡音乐（用户提供的 MP3）外，所有方块贴图、像素模型与音效均由程序实时生成。

> **当前固定公网入口（2027-01-01 启用，Tailscale Funnel）：<https://desktop-78mme3q.tail8be3c9.ts.net/>**
> 把链接 + 房间码发给朋友即可异地联机；HTTPS/WSS 自动同源，不必填服务器地址。这台电脑需开机联网，Tailscale 与游戏服务均已设为登录自启（`scripts/ensure-game-server.ps1` + Startup 项）。已用两个独立浏览器经真实公网地址通过建房/加入并进入 L0 的实测（v1.14.0 日志 `docs/verification/live-public-funnel-v1.14.0.log`；v1.15.0 复测 `docs/verification/live-public-funnel-v1.15.0.log`；v1.16.0 复测 `docs/verification/live-public-funnel-v1.16.0.log`；v1.17.0 复测 `docs/verification/live-public-funnel-v1.17.0.log`；v1.18.0 复测 `docs/verification/live-public-funnel-v1.18.0.log`）；v1.14.1 起同一地址继续使用；详细维护与限制见 `docs/DEPLOY_PUBLIC.md`。
>
> **一键公网联机**：双击项目根目录的 **`一键启动公网联机.bat`**（或用桌面快捷方式 **`后室回声-公网联机.lnk`**）。脚本 `scripts/launch-public.ps1` 会自动：检查并启动本机 8787 服务 → 检查 Tailscale 登录 → 确认 `tailscale funnel --bg 8787` → 从公网验证 `/api/health` → 把固定地址复制到剪贴板并用 Edge/Chrome 打开。成功时窗口显示 `OK 公网健康检查通过`；退出码 0。若 Tailscale 未登录或 Funnel 被关闭，会给出明确的中文提示。
>
> **v1.76.0（2027-01-02）：新增 Floor 4 中转层与 Level 1 ↔ Hub 往返**
> - 新增 `LEVELS[31]` 停车库四层（`1F4`）：31×31 混凝土层、真实 Hub 门 `floor4-hub-door`（门格 `(15,15)`，门后 `(16,15)` Portal 到 Hub）、固定 Level 2 闸门 `(29,29)`、绿色拨片任务 `(29,27)`。
> - 主线改为 `Level 1 → Floor 4 → Hub → Floor 4 → Level 2`：Level 1 出口先到 Floor 4；Gate.exe 后 Hub 出口回 Floor 4；`hubGateCompleted` 跨层持久，顶部拨片解锁后 Level 2 闸门才通电。绿色拨片从 Hub 移回 Floor 4；Hub 任务回到 6。
> - 单测 **133/133**；e2e-single 真实两次经过 Floor 4（`Floor 4 hub door entered The Hub`、两次 `entered 停车库四层 level`）/multiplayer 通过。`dist/index.html` **1,435,060 B**；play/offline **12,132,091 B**；旧 pid 20940→新 pid **16680**；公网 200、**1,373,251** 字符，含 `v1.76.0`、`v1.76 Floor 4 中转层`。
> - 记录 `docs/VERIFICATION_v1.76.0.md`、截图 `180-floor4-arrival-v176.png`。Floor 4 是简化版混凝土层 + Portal Hub 门；不是官方完整逐格地图，Floor 4 不在 28 主线计数里。
>
> **v1.75.0（2027-01-02）：Level 0 下层地面箭头**
> - 按 P1 下层片段的路线，在 8×9 下层房间从落点 `(14,27)` 到楼梯 `(19,20)` 铺 7 个黄色地面箭头（x14 向北 → z21 向东 → x19 向北），仅视觉指引，不改服务器判定。
> - 单测 **130/130**；e2e-single 新增朝北镜头截图 `v175-l0-lower-arrows` 且继续通过；联机 e2e 通过。`dist/index.html` **1,432,742 B**；play/offline **12,129,773 B**；旧 pid 11068→新 pid **20940**；公网 200、**1,371,310** 字符，含 `v1.75.0`、`v1.75 Level 0 下层地面箭头`。
> - 记录 `docs/VERIFICATION_v1.75.0.md`、截图 `179-l0-lower-arrows-v175.png`。箭头为自制平面几何，下层仍是单层近似；其它层与全流程未完成。
>
> **v1.74.0（2027-01-02）：The Hub 绿色门禁拨片**
> - Gate.exe 完成后出口不再直接通电：按参考在 Hub 隧道东墙 `(30,14)` 加入绿色门禁拨片 `huboverride`；按 E 后出口才通电。Hub 总任务 6 → 7，前置链不变。
> - 新增拨片绿色墙装模型、锁定提示“先运行 Gate.exe…”与 Hub 拨片测试；单测 **130/130**；e2e-single 含 `completed direct task huboverride` / `枢纽 cleared`，联机 e2e 通过。
> - `dist/index.html` **1,419,257 B**；play/offline **12,116,288 B**；旧 pid 14984→新 pid **11068**；公网 200、**1,357,963** 字符，含 `v1.74.0`、`v1.74 The Hub 绿色门禁拨片`。
> - 记录 `docs/VERIFICATION_v1.74.0.md`。仍是 Hub 本地拨片，不是 Floor 4 闸门/往返；其它层与全流程未完成。
>
> **v1.73.0（2027-01-02）：The Hub Gate.exe 终端窗口**
> - `hubgate` 从按 E 直接完成改为 `gateexe` 终端：登录 M.E.G. 电脑后打开老式窗口，点击“运行 Gate.exe”并等覆盖进度到 100% 才完成；直接 E 不再完成，错误答案被拒。
> - 新增 Gate.exe 窗口/图标/标题栏/进度条与专用 UI 样式；三终端 → POWER MANAGER → 口令 `itheardyou` → Gate.exe 的任务链不变，Hub 总任务仍 6。
> - 单测 **130/130**；e2e-single（`puzzle-hub-gateexe`、`solved puzzle gateexe`、`枢纽 cleared`）/multiplayer 通过。`dist/index.html` **1,418,204 B**；play/offline **12,115,235 B**；旧 pid 26048→新 pid **14984**；公网 200、**1,357,206** 字符，含 `v1.73.0`、`v1.73 The Hub Gate.exe 终端`。
> - 记录 `docs/VERIFICATION_v1.73.0.md`、截图 `178-hub-gateexe-v173.png`。是重画的可点击终端，不是实际 Windows/可执行文件；Floor 4 往返与完整官方链路仍未做。
>
> **v1.72.0（2027-01-02）：Level 1 白色钥匙房真实钥匙门**
> - 按桌面 L1 抽帧把 `keyturn` 任务移到白色钥匙房东墙：新增锁着的 `keyturn-door`（门格 `(22,27)`），白色走廊改为从 `x=23` 起，三格开口封闭；连续快速按 E 6 次后自动解锁并打开铰链门，之后才能进入白色走廊/办公室/书架间。
> - `TASK_INFO.keyturn` 改挂墙，新增黄铜钥匙模型；服务器保留真实门的 `opening → open` 动画与碰撞格；直接按 E 不能绕过。
> - 单测 **130/130**；e2e-single 运行真实 `keyturn` 并记录 `completed direct task keyturn`；e2e-multiplayer 保持通过。`dist/index.html` **1,413,410 B**；play/offline **12,110,441 B**；旧 pid 22008→新 pid **26048**；公网 200、**1,352,832** 字符，含 `v1.72.0`、`v1.72 Level 1 白色钥匙门`。
> - 记录 `docs/VERIFICATION_v1.72.0.md`。仅改白色附楼入口门锁链，不是完整 Level 1 地图重做；其它层与全流程未完成。
>
> **v1.71.0（2027-01-02）：Level 0 平衡梁放绳救援**
> - 按原视频 P1 补上对岸绳子：完成 `pitfalls` 后站在通风管一侧按 E 可放绳/收绳；掉在下层落点 `(14,27)` 的队友看到提示后按 E 可顺绳爬回上层 `(7,28)`。下层楼梯路线保留，单人仍可通关。
> - 服务器新增 `objectives.pitRopeLowered` 与 `ropeCanLower/ropeCanClimb` 快照字段；3D 对岸增加盘绳/垂下绳状态；`tests/pit-rope.test.js` 覆盖放绳门槛、爬绳、收绳与 Level 0 限定。
> - 单测 **131/131**；e2e-single 通过；e2e-multiplayer 通过并出现 `pit rope lowered by host; guest climbed back to the vent side`。`dist/index.html` **1,412,209 B**；play/offline **12,109,240 B**；旧 pid 17144→新 pid **22008**；公网 200、**1,351,920** 字符，含 `v1.71.0`、`v1.71 Level 0 平衡梁放绳救援`。
> - 记录 `docs/VERIFICATION_v1.71.0.md`。绳子不是可拾取物品，交互键是 E（不是原版鼠标左键/F），爬绳为服务器瞬时救援，没有绳长物理；其它层与全流程未完成。
>
> **v1.70.0（2027-01-02）：Level 0 平衡陷阱按原视频重做、红室唯一入口、官方式物品栏/理智值**
> - 红室唯一入口改为 Level 0 的塌陷地板：删除随机踩空“次数到了强制进红室”分支，随机落层候选排除红室。
> - 平衡房改为 65 个窄梁格 / 16 个方孔：Q/E 改为**按住**倾斜，松开后累积失稳；踩出梁带或倾斜超限落到下层 `(14,27)`，沿楼梯 `(19,20)` 回到通风管一侧，不再重置入口。
> - 隐藏常驻血条/快捷栏；按 **I** 打开 12 格物品栏，右侧是 SANITY 条 + 会随理智降低而开裂的脑图标；数字键仍可直接使用补给。
> - 修复无头测试抢夺真实鼠标：headless Chrome 的 Pointer Lock 会调用 Windows `ClipCursor`，把物理光标限制在不可见窗口矩形并瞬移；e2e 改用页面内虚拟 Pointer Lock，完整单机 e2e 期间系统 `clip` 始终全屏。
> - 单测 **129/129**；e2e-single（12 格物品栏、落层 `(14,27)`、楼梯完成任务）/multiplayer 通过。`dist/index.html` **1,408,470 B**；play/offline **12,105,501 B**；旧 pid 20252→新 pid **17144**；公网 200、**1,348,665** 字符，含 `v1.70.0`、`v1.70 LEVEL 0 平衡陷阱与官方物品栏`。
> - 记录 `docs/VERIFICATION_v1.70.0.md`、截图 `174-inventory-sanity-v170.png` / `175-l0-balance-narrow-beams-v170.png` / `176-l0-pit-lower-v170.png`。下层是单层引擎里的同高度密封近似，物品栏/脑图标为结构近似而非逐像素复刻；其它层与全流程未完成。
>
> **v1.69.0（2027-01-02）：The Hub 统一 POWER MANAGER 五电闸**
> - 把 v1.68 的 5 个独立 breaker 任务收束为 1 个 `hubpower` 任务 + 新 `powergate` 谜题界面：5 根竖向电闸逐根扳上，全部合上即恢复供电，再解锁电脑；Hub 总任务 6。三终端 → POWER MANAGER → 电脑 → Gate.exe 流程不变。
> - 单测 **130/130**；e2e-single（`puzzle-hub-powergate` 截图、`solved puzzle powergate`、`枢纽 cleared`）/multiplayer 通过。dist/index.html **1,391,025 B**；play/offline **12,088,056 B**；旧 pid 14180→新 pid **20252**；公网 200、**1,332,005** 字符，含 `v1.69.0`、`v1.69 The Hub POWER MANAGER`。
> - 记录 `docs/VERIFICATION_v1.69.0.md`、截图 `docs/screenshots/173-hub-powergate-v169.png`。未做供电百分比数字/灯光变化/精确 3D 面板；其它层与全流程未完成。
>
> **v1.68.0（2027-01-02）：The Hub 前哨配电闸**
> - 按参考/攻略补上 5 个 `hubpower` 配电闸任务（基地南墙 x21..25,z5）：3 台校准终端 → 5 闸全部扳上 → 才解锁 M.E.G. 电脑 → `itheardyou` → Gate.exe。Hub 总任务 10；配电闸为 5 个直接 E 任务，复用 breaker 墙面模型。
> - 单测 **130/130**；e2e-single（3 次 matchcolumns、5 次 hubpower、枢纽 cleared）/multiplayer 通过。dist/index.html **1,387,535 B**；play/offline **12,084,566 B**；旧 pid 24360→新 pid **14180**；公网 200、**1,328,873** 字符，含 `v1.68.0`、`v1.68 The Hub 配电闸`。
> - 记录 `docs/VERIFICATION_v1.68.0.md`。未做参考里的统一五滑块 POWER MANAGER 面板/供电灯光变化；其它层与全流程未完成。
>
> **v1.67.0（2027-01-02）：The Hub 终端找相同谜题**
> - 三台 `hubterminal` 从 4 位数字键盘改为参考里的四列图案匹配：上方 4 个目标符号，下方 4 列只有一列逐行相同；点选正确列即通过。新增 `matchcolumns` 谜题、对应弹窗 UI/CSS 与 e2e 驱动；M.E.G. 电脑口令、Gate.exe、灯光走廊不变。
> - 单测 **130/130**；e2e-single（3 次 `solved puzzle matchcolumns`、`枢纽 cleared`、`puzzle-hub-matchcolumns` 截图）/multiplayer 通过。dist/index.html **1,386,500 B**；play/offline **12,083,531 B**；旧 pid 24036→新 pid **24360**；公网 200、**1,328,168** 字符，含 `v1.67.0`、`v1.67 The Hub 终端找相同谜题`。
> - 记录 `docs/VERIFICATION_v1.67.0.md`、截图 `docs/screenshots/172-hub-matchcolumns-v167.png`。仍未做参考里的独立电闸滑块/终端精确美术；其它层与全流程未完成。
>
> **v1.66.0（2027-01-02）：Level 0 白色手电筒房间**
> - 手电筒从起点柜子搬进起点柱廊东侧 5×7 白色房间（x18..22,z5..11，入口走廊 x13..17,z7）；白色墙/地/顶覆层 + 书架/书桌/书堆，手电筒在东墙柜子 (22,7)。F 门控/非 L0 自动拥有不变。
> - 单测 **130/130**；e2e-single（白房间截图）/multiplayer 通过。dist/index.html **1,383,527 B**；play/offline **12,080,558 B**；旧 pid 18752→新 pid **24036**；公网 200、**1,325,607** 字符，含 `v1.66.0`、`v1.66 Level 0 白色手电筒房间`。
> - 记录 `docs/VERIFICATION_v1.66.0.md`、截图 `docs/screenshots/171-l0-flashlight-room-v166.png`。房间仍是白覆层方块房，缺官方黄色楼梯/完整布局；其它层与全流程未完成。
>
> **v1.65.0（2027-01-02）：Level 0 手电筒拾取**
> - Level 0 开局不再自带手电；起点柱廊左侧墙边柜子 (1,3) 放有一只手电筒，拾取后按 F 才能开关并消耗电池；非 L0 层自动拥有。新增 3D/2D 道具模型、服务器 hasFlashlight 状态与客户端 F 门控。
> - 单测 **130/130**；e2e-single（`carried objective item flashlight i5`、`found flashlight; F enabled`）/multiplayer 通过。dist/index.html **1,382,530 B**；play/offline **12,079,561 B**；旧 pid 24732→新 pid **18752**；公网 200、**1,324,853** 字符，含 `v1.65.0`、`v1.65 Level 0 手电筒拾取`。
> - 记录 `docs/VERIFICATION_v1.65.0.md`。手电筒是起点柜子拾取，不是独立白色手电筒房；其它层与全流程未完成。
>
> **v1.64.0（2027-01-02）：Level 0 平衡区改为参考梁格**
> - 按桌面 L0 第二张抽帧，把平衡房间从单条独梁改成 9×9 横梁网格（x3..11,z20..28；65 个梁格/16 个方孔坑格）；Q/E 校正、踩空/失衡回入口、到对岸自动完成逻辑不变。仍非官方逐格复刻/精确六段序列。
> - 单测 **128/128**；e2e-single（梁格截图）/multiplayer 通过。dist/index.html **1,380,807 B**；play/offline **12,077,838 B**；旧 pid 26472→新 pid **24732**；公网 200、**1,323,469** 字符，含 `v1.64.0`、`v1.64 Level 0 平衡区梁格`。
> - 记录 `docs/VERIFICATION_v1.64.0.md`、截图 `docs/screenshots/170-l0-balance-grid-v164.png`。其它层与全流程未完成。
>
> **v1.63.0（2027-01-02）：按实机流程纠错**
> - ① Level 0 梯子未完成显示散件堆，搭好后保留完整梯子；② 平衡陷阱改为真实平衡梁房间（x3..11,z20..28，单梁 x=7，踩偏/失衡回入口，Q/E 校正到对岸自动完成，不再弹窗）；③ Level 2 改为单条东西向直管道（x1..53,z27..28），移除入口竖井/侧支路/死路/自造蒸汽喷口，西端出生向东到出口；④ 红室红门移除，只能踩 Level 0 塌落地板掉入。
> - 单测 **128/128**；e2e-single（梯子未搭/已搭、平衡房间、直管道截图）/multiplayer 通过。dist/index.html **1,380,264 B**；play/offline **12,077,295 B**；旧 pid 22228→新 pid **26472**；公网 200、**1,323,141** 字符，含 `v1.63.0`、`v1.63 流程纠错（按实机视频）`。
> - 记录 `docs/VERIFICATION_v1.63.0.md`、截图 `docs/screenshots/166-l0-ladder-unbuilt-v163.png` 至 `169-level2-straight-v163.png`。未做完整实机布局/官方精确平衡序列/Level 2 其余细节；其它层与全流程未完成。
>
> **v1.62.0（2027-01-02）：Level 5 锅炉房物理挂锁门**
> - 走廊/锅炉房入口 (21,37) 变成真实 `boiler-door` 铰链门：初始墙格并上锁，完成柜台 3 份飞蛾果冻交易（hoteltrade）后由通用任务解锁逻辑开锁，再按 E 才能进入；出口固定在 (15,37)，锅炉房纳入随机缝合走廊禁区；235 门码门逻辑不变。
> - 单测 **124/124**；e2e-single（真实 E 开 201、两次 boilervalve、真实 E 开锅炉门、恐怖旅馆 cleared）/multiplayer 通过。dist/index.html **1,375,963 B**；play/offline **12,072,994 B**；旧 pid 25384→新 pid **22228**；公网 200、**1,319,235** 字符，含 `v1.62.0`、`v1.62 Level 5 锅炉房挂锁门`。
> - 记录 `docs/VERIFICATION_v1.62.0.md`、截图 `docs/screenshots/165-level5-boiler-door-open-v162.png`。未做锅炉门独立金属美术/音效、可交互温度计/仪表、喷涂罐/蜂群/完整 P8 流程；其它层与全流程未完成。
>
> **v1.61.0（2027-01-02）：Level 5 锅炉房双阀轮任务**
> - 锅炉房两只阀轮成为真实直接交互任务 `boilervalve ×2`，格位 (18,39)/(22,41)；必须先完成 3 份飞蛾果冻柜台交易拿到锅炉房钥匙，阀轮才解锁；两只都转动后与其余任务一起让出口通电。任务总数 11；无压力谜题/新动画/新音效。
> - 单测 **123/123**（新增锅炉钥匙锁与双阀轮完成用例，更新酒店任务链）；e2e-single（两次 completed direct task boilervalve、恐怖旅馆 cleared）/multiplayer 通过（首次联机 Level 0 跳跃 3s 时序超时，原样重跑通过）。dist/index.html **1,374,580 B**；play/offline **12,071,611 B**；旧 pid 5504→新 pid **2392**；公网 200、**1,318,221** 字符，含 `v1.61.0`、`v1.61 Level 5 锅炉阀轮任务`。
> - 记录 `docs/VERIFICATION_v1.61.0.md`、截图 `docs/screenshots/164-level5-boiler-valves-v161.png`。未做调压/温度计交互、阀门动画音效、物理锅炉房门；其它层与全流程未完成。
>
> **v1.60.0（2027-01-02）：Level 5 锅炉房暗混凝土覆层**
> - WebGL 对锅炉房（x15..27,z37..41）叠加暗色墙/地/顶与两列隔墙立方，按走廊入口 (21,37) 与出口墙格 (15,37) 留空；加一盏绿色工业点光。红罐/阀轮/仪表/管道/Deathmoth 保留，任务/门/碰撞不变。
> - 单测 **122/122**（新增 dark/entrance/exit 元数据与开口用例）；e2e-single（暗锅炉房与暗色 Deathmoth 截图）/multiplayer 通过。dist/index.html **1,373,550 B**；play/offline **12,070,581 B**；旧 pid 25388→新 pid **5504**；公网 200、**1,317,604** 字符，含 `v1.60.0`、`v1.60 Level 5 锅炉房暗混凝土`。
> - 记录 `docs/VERIFICATION_v1.60.0.md`、截图 `docs/screenshots/162-level5-boiler-dark-v160.png`、`163-level5-deathmoth-dark-v160.png`。未做 2D 暗色覆层/独立光照/喷气/蜂群/可交互阀门；其它层与全流程未完成。
>
> **v1.59.0（2027-01-02）：Level 5 锅炉房 Deathmoth**
> - Level 5 新增 `deathmoths: 1`；mapgen 固定出生在锅炉房东侧 (25,40)，位置在红色罐体附近。复用既有 Deathmoth hunter AI（手电光下 sight ×1.35）、3D/2D 模型、振翅音频与击杀镜头；酒店大堂/客房/飞蛾果冻/画像/邮箱/235 门码/出口流程不变。
> - 单测 **121/121**（新增 Level 5 Deathmoth 放置与 Room live monster 用例）；e2e-single（含锅炉房 Deathmoth 截图）/multiplayer 通过。dist/index.html **1,371,885 B**；play/offline **12,068,916 B**；旧 pid 13032→新 pid **25388**；公网 200、**1,316,149** 字符，含 `v1.59.0`、`v1.59 Level 5 锅炉房 Deathmoth`。
> - 记录 `docs/VERIFICATION_v1.59.0.md`、截图 `docs/screenshots/161-level5-deathmoth-v159.png`。未做蜂群/巢穴/喷涂罐/暗锅炉房光照/专属新 AI；其它层与全流程未完成。
>
> **v1.58.0（2027-01-02）：Level 1 白色附楼（走廊 + 办公室 + 书架间）**
> - 白色钥匙房东侧新增白色走廊（x22..30,z26..28）与两间真实铰链门房间：白色办公室（x24..28,z20..24）、白色书架间（x24..28,z30..34）；WebGL 加浅色墙/地/顶覆层与白色门框，房内放书架/办公桌/办公椅/书堆；Room 开门提示区分白色房间。可选探索，不改变四钥匙/颜色密码/扭钥匙/电梯流程。
> - 单测 **120/120**（新增地图级 + Room 级白色附楼用例）；e2e-single（含白色附楼截图）与 e2e-multiplayer 通过。dist/index.html **1,371,225 B**；play/offline **12,068,256 B**；旧 pid 17980→新 pid **13032**；公网 200、**1,315,795** 字符，含 `v1.58.0`、`v1.58 Level 1 白色附楼`。
> - 记录 `docs/VERIFICATION_v1.58.0.md`、截图 `docs/screenshots/160-level1-white-annex-v158.png`。未做完整白色房间群/家具交互/2D 白色覆层/专属音效与 Level 1 其余段；其它层与全流程未完成。
>
> **v1.57.0（2027-01-02）：The End 录像带按人数缩放**
> - 官方/社区资料确认单人 24、双人 32、3–4 人 48；图书馆东西墙扩为 48 个柜位（z4..27 两侧），Room 在进入 The End 时按队伍人数保留 24/32/48 盒并设置 `needVhsTapes`（5–6 人按 48 封顶）；v1.56 的 90 秒熄灯保留。
> - 单测 **118/118**（新增 1/2/3/4/6 人 → 24/32/48/48/48 用例）；e2e-single/multiplayer 通过。dist/index.html **1,367,755 B**；play/offline **12,064,786 B**；旧 pid 11128→新 pid **17980**；公网 200、**1,312,849** 字符，含 `v1.57.0`、`v1.57 The End 录像带按人数缩放`。
> - 未完成：进层后人员变动不重算、空柜保留/重排、90s 熄灭视觉/实体/音效、完整 The End 迷宫；其它层与全流程未完成。记录 `docs/VERIFICATION_v1.57.0.md`。
>
> **v1.56.0（2027-01-02）：The End 90 秒熄灯阶段**
> - The End 归档全部 VHS 后进入 90 秒黑屏计时：`endBlackoutStarted/endBlackoutRemaining`，出口锁定，HUD 显示“灯光熄灭 · 撑过剩余 N 秒”；归零才通电。e2e 跳过等待；unittests/co-op helper 已适配。
> - 单测 **117/117**；e2e-single/multiplayer 通过。dist/index.html **1,367,049 B**；play/offline **12,064,080 B**；旧 pid 26592→新 pid **11128**；公网 200、**1,312,379** 字符，含 `v1.56.0`、`v1.56 The End 90 秒熄灯`。
> - 未完成：熄灭视觉/追逐实体/音效、24/32/48 盒人数缩放、完整 The End 书架迷宫；其它层与全流程未完成。
>
> **v1.55.0（2027-01-02）：Level 2 蒸汽喷口周期伤害**
> - 管道梦主走廊新增 5 个 `steamVent` 实体（x=12/20/28/36/44，z 在两条管道道交替），5s 循环/前 1.5s 高温窗口；站在喷口格每 0.65s 扣 6HP/4 理智并提示，切到另一条管道道或等窗口即可躲开。Level 2 走廊/侧出口/死路/Smiler 追击不变。
> - 单测 **117/117**；e2e-single/multiplayer 通过。dist/index.html **1,365,834 B**；play/offline **12,062,865 B**；旧 pid 21480→新 pid **26592**；公网 200、**1,311,409** 字符，含 `v1.55.0`、`v1.55 Level 2 蒸汽喷口`。
> - 记录 `docs/VERIFICATION_v1.55.0.md`。仍未做喷射粒子/声效/独立节奏与 Level 2 其余实机段；其它层与全流程未完成。
>
> **v1.54.0（2027-01-02）：The Hub 改为 M.E.G. 基地 + 地下公路隧道 + 编号门**
> - Hub 地图重做：北侧基地（3 终端/电脑/Gate.exe 坐标不变）+ x=10/29 隔墙门洞、南下两格通道、30×5 公路隧道（x1..30,z12..16）、6 扇真实编号门与 3×3 alcove、右侧灯光出口走廊保持；3 终端→itheardyou→Gate.exe→灯光走廊流程不变。
> - 单测 **116/116**；e2e-single/multiplayer 通过。dist/index.html **1,364,233 B**；play/offline **12,061,264 B**；旧 pid 22312→新 pid **21480**；公网 200、**1,310,022** 字符，含 `v1.54.0`、`v1.54 The Hub 隧道与基地`。
> - 记录：`docs/VERIFICATION_v1.54.0.md`、截图 `docs/screenshots/159-hub-v154.png`。
> - 仍未做完整实机 Hub 公路标线/车辆/编号牌贴图/门后内容/MEG 基地；其余层与全流程未完成。
>
> **v1.53.0（2027-01-02）：Level 1 白色钥匙房 + 快速扭钥匙**
> - 车库南侧新增 7×7 白色钥匙房（x15..21,z25..31），真实 sideDoor `keyroom-door`（E 开）；内部 `keyturn` 锁：连续快速按 E 6 次完成，>1.2s 间隔重置；与四色车 colorcopy 电梯两个任务都完成才通电。
> - 任务配置 L1 变为 elevator×1 + keyturn×1；新增 tests/keyroom.test.js 2 项，L1 mapgen/room co-op/e2e 同步；仍是 parking 材质，无完整白色房间群/枢纽隧道。
> - 单测 **116/116**；e2e-single/multiplayer 通过。dist/index.html **1,362,305 B**；play/offline **12,059,336 B**；旧 pid 22340→新 pid **22312**；公网 200、**1,308,446** 字符，含 `v1.53.0`、`v1.53 Level 1 白色钥匙房与扭钥匙`。
> - 未完成：白色房间群/扭钥匙动画/枢纽隧道与 P2 后段、L0 全层、L5 完整酒店/P8、其它层与全流程；记录 `docs/VERIFICATION_v1.53.0.md`。
>
> **v1.52.0（2027-01-02）：Level 0 起点开放柱廊大厅（桌面 L0 参考）**
> - L0 出生区域 `x1..12,z1..10` 改为 12×10 黄墙开放大厅，加入 4 个真实柱格（4,4/8,4/4,8/8,8）；保留主顶部长廊、Manila 房间、阈限回廊、红室门、4 梯子零件→梯子→钥匙→Q/E 平衡→通风管流程。
> - 单测 **114/114**（新增 L0 大厅/柱格/梯子站/出口路径测试）；e2e-single（L0 全流程通过）与 e2e-multiplayer 通过。`dist/index.html` 1,360,508 B；play/offline 12,057,539 B；旧 pid 22428→新 pid **22340**；公网 200、1,307,064 字符，含 `v1.52.0`、`v1.52 L0 起点开放柱廊大厅`。
> - 仍未重排 L0 全层/全部实机道具；Level 1 白色钥匙房/扭钥匙/枢纽隧道、Level 5 完整酒店/P8 暗锅炉房、其它层与全流程均未完成。
> - 记录：`docs/VERIFICATION_v1.52.0.md`。
>
> **v1.51.0（2027-01-02）：LEVEL 5 锅炉房隔墙与设备（P8 参考）**
> - 锅炉房由 9×4 扩为 13×5（x=15..27,z=37..41），加错位隔墙形成 S 路线；新增 4 管道、1 红罐、2 红阀轮、3 白色温度计、1 绿色出口灯（3D + 2D fallback）；出口 (15,37)，接缝仍在服务支路。仍沿用 hotel188 明亮主题，未做暗混凝土照明、可交互温度计/阀门/蜂巢/Deathmoth 与完整锅炉房流程。
> - 单测 **113/113**；e2e-single/multiplayer 通过。`dist/index.html` **1,360,043 B**；play/offline **12,057,074 B**；旧 pid 25344→新 pid **22428**；公网 200、**1,306,812** 字符，含 `v1.51.0`、`v1.51 锅炉房隔墙与设备`。
> - 记录：`docs/VERIFICATION_v1.51.0.md`；锅炉房截图 `docs/screenshots/158-hotel-boiler-v151.png`。
>
> **v1.50.0（2027-01-02）：LEVEL 5 邮箱 LOOK UP + 235 随机挂锁码**
> - 大堂新增 6 个邮箱任务（L/O/O/K/U/P），六张拼出 LOOK UP 后才显示 235 挂锁码（17564/05938/89472 按本局种子随机）；未完成邮箱时 235 keypad 提示先拼线索；hotelcode 锁任务完成后 235 才解锁。
> - 任务改为 hoteltrade×1、portraitorder×1、hotelmailbox×6、hotelcode×1（共 9 项）；保留 v1.47 铰链门、v1.48 19×13 大堂、v1.49 235 挂锁。
> - 单测 **113/113**；e2e-single（一次 L0 developer-mode 偶发失败后重跑通过）/e2e-multiplayer 通过。`dist/index.html` **1,356,184 B**；play/offline **12,053,215 B**；旧 pid 25884→新 pid **25344**；公网 200、**1,303,195** 字符，含 `v1.50.0`、`v1.50 邮箱 LOOK UP`。
> - 未完成：真实邮箱模型/笔记本 UI、完整酒店多厅室/浴室/更多编号房、Deathmoth、P8 锅炉房流程、L0/L1 剩余段与其它层；全流程远未完成。
> - 记录：`docs/VERIFICATION_v1.50.0.md`。
>
> **v1.49.0（2027-01-02）：Room 235 挂锁房（B 站 P7 实机修正）**
> - **235 房挂锁**：LEVEL 5 的 235 号客房（e2）默认 `locked=true`，按 E 只提示“先输入旅馆门码”；唯一 padlock keypad 移到 235 门旁 `(21,23)`，答案固定 17564；原走廊三道 keypad 改为一道。`_completeTask` 在 hotelcode 完成后解门锁并广播 `doorUnlocked`，客户端 HUD/快照支持 locked 状态。
> - **验证**：113/113 单测（235 初始 locked、拒绝 E、解挂锁后解锁；门开关/关门封路/视线仍通过）；e2e-single/multiplayer 通过。`dist/index.html` **1,354,356 B**；play/offline **12,051,387 B**；旧 pid 8900 → 新 pid **25884**；公网 200、**1,301,872** 字符，含 `v1.49.0`、`v1.49 235 房挂锁`。
> - **未完成**：邮箱 LOOK UP 拼字谜题、纸条/邮箱实体、三选一随机码未做（本版固定 17564）；完整酒店多厅室/多客房/浴室/镜面、P8 锅炉房管道阀门/蜂巢/温度计/电梯流程未做；Level 0 布局、Level 1 白色钥匙房/扭钥匙/枢纽隧道、其它层与全流程复刻均未完成。
> - **记录**：`docs/VERIFICATION_v1.49.0.md`；B 站参考 `docs/reference/bili-p7-hotel-sheet-01.jpg`。
>
> **v1.48.0（2027-01-02）：LEVEL 5 大堂按实机扩大（19×13 柱廊/沙发/吧台）+ L0/L1/P6–P8 参考核对**
> - **LEVEL 5 大堂**：由 15×7 扩为 19×13 格；8 个真实柱格、4 张皮沙发、4 把扶手椅、1 个带绿色瓶子的吧台、4 个盆栽（WebGL 3D + 2D fallback）。主走廊 x=21,z=14..36；6 间 3×3 客房 z=17/22/29、门 z=18/23/30；服务支路 z=15 西 / z=26 东；锅炉房仍 (17..25,37..40)。任务/果冻/补给坐标同步迁移：trade(17,1)、portrait(25,1)、keypad(21,16)/(21,27)/(21,34)、jelly(17,18)/(17,23)/(25,30)、205 绷带(17,30)、202 杏仁水(25,18)、235 电池(25,23)。
> - **参考核对**：桌面 L0（196s）抽帧是黄墙柱廊/梯子碎片/横梁 Q/E/通风管；L1（416s）是停车库（黄黑柱/汽车/颜色密码电梯）+白色钥匙房（快速扭钥匙）+枢纽式隧道（终端/闸门）+无光区；B 站 P6–P8 整段下载抽帧，P6 是带柱/红地毯/吊灯/沙发/画像/吧台绿瓶的大堂+长走廊，P8 是管道/红阀/暗锅炉房。参考图归档 `docs/reference/l0-sheet-*.jpg`、`l1-sheet-*.jpg`、`bili-p6-hotel-sheet-01.jpg`、`bili-p8-boiler-sheet-01.jpg`。
> - **测试/上线**：`npm test` **113/113**；`e2e-single`（含 Level 5 大堂实拍、真门开关、恐怖旅馆 cleared）/`e2e-multiplayer` 通过。`dist/index.html` **1,353,100 B**；`play.html`/`后室回声_双击即玩.html` 各 **12,050,131 B**。旧 pid 9580 → 新 pid **8900**；health `rooms:1, players:0`、saves 1；公网 HTTP 200、长度 **1,300,923** 字符，含 `v1.48.0`、`v1.48 LEVEL 5 大堂实机扩大`。
> - **未完成**：仍不是完整 LEVEL 5（缺多厅室/多客房、邮箱 LOOK UP、Room 235 门码/挂锁、Deathmoth/喷涂罐、锅炉房温度计/蜂巢与电梯出口）；L0 布局未按视频重排、L1 缺白色钥匙房/扭钥匙/枢纽隧道段；The Hub/The End/Level Fun/Level 37/Level 7/8/0.11/Level 421 等未按实机重做，全流程远未完成。未看完 160 分钟全片。
> - **记录**：`docs/VERIFICATION_v1.48.0.md`、`docs/screenshots/156-hotel-lobby-v148.png`。
>
> **v1.47.0（2027-01-02）：铰链门动画 + 可关门躲实体（B 站 P6 实机核对）**
> - **门状态机**：`shared/room.js` 新增 `closed/opening/open/closing` + `progress`；开/关各 0.55s。开门时门格先变可走、门扇继续转；关门时门格保持可走到摆动结束才恢复为墙。`_doorEntityInWay()` 在关门开始/结束检查玩家或怪物是否挡在门格，挡住则拒绝或中止，不夹人。
> - **铰链渲染**：`src/voxel3d.js` 把门框与门扇分离，门扇挂左侧 `door-leaf-pivot`，开≈100.8°；开门后门扇仍在场景中转入房间，不再“消失”。`_syncSideDoors(game, dt)` 每帧按状态/进度转动；`src/game.js` 快照处理同时支持开与关（grid 0/1、状态、进度对齐），HUD 在门打开后显示“关上门 201 号客房 · 门已打开，再按 E 可关上，挡住实体视线与追击”。
> - **躲藏语义**：关闭后门格恢复为 1，怪物 `findPath`/`hasLineOfSight` 使用同一网格，因此真的封路、挡视线；单测验证从走廊到房间的寻路为空、视线为 false。
> - **B 站参考**：用户指定视频 `BV1F2496RE2n`（36 P / 约 160 分钟）的 P6–P8 即 Level 5 酒店/旅馆/锅炉房。抓取 P6 开头 25 秒低清视频抽帧（`docs/reference/bili-level5-p6-contact.jpg`）显示原版是带大理石柱、红地毯、吊灯、皮沙发、金框画像、柜台绿色瓶装物的豪华大堂+多厅室，不是单纯狭长走廊。当前 LEVEL 5 仍只做了走廊+6 间客房+锅炉房，完整大堂/多厅室重做仍未完成；未看完 160 分钟全片。
> - **测试**：`npm test` **113/113**（hotel 用例扩展为开门→等待 open→关门→grid 恢复→寻路/视线被挡→重新打开→站门口拒绝关门；e2e-single 实测 201 门 关闭→E 开→进房→E 关→门格恢复为墙）；`e2e-single` / `e2e-multiplayer` 通过。
> - **构建与上线**：`dist/index.html` **1,350,147 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,047,178 B**。旧 pid 25344 → 新 pid **9580**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200、长度 **1,298,390** 字符，含 `v1.47.0`、`v1.47 铰链门与关门掩护`、`data-level="24"`。
> - **范围/未完成**：235 房未接实机门码/挂锁；门是格子碰撞而非逐三角；无门缝探头；摆门中途进门口会自动弹回；低配 Canvas 无 3D 铰链动画；LEVEL 5 完整大堂+多厅室、The Hub/The End/Level Fun/Level 1/Level 421 等其它层仍未按实机重做，全流程/全地图复刻未完成。
> - **截图/记录**：`docs/screenshots/152-hotel-door-closing-v147.png`、`153-hotel-door-open-leaf-v147.png`、`154-hotel-door-closed-again-v147.png`、`docs/VERIFICATION_v1.47.0.md`。
>
> **v1.46.0（2027-01-02）：真门 + 可用客房（LEVEL 5 实装，通用门系统）**
> - **真门**：LEVEL 5 的 6 间客房（201/203/205/202/235/207）改为真实 `sideDoors`：关门时门格是实墙、房间封闭；靠近并面向门按 E，服务器校验距离后把门格改为 0、客户端重建门洞。`doorId` 由客户端按视线方向选择并上传，服务器校验，解决 201/202 隔走廊正对时误开对面门。
> - **真房间**：客房缩为 3×3 格（12×12m）；每间有 `bed`、`wardrobe`、`bedsideLamp`、`armchair`（WebGL 3D 模型 + 2D 像素 fallback）；3 间放三份飞蛾果冻（17,14 / 17,19 / 25,30），另外 3 间放原先随机散落的绷带/杏仁水/电池各一份（17,30 / 25,14 / 25,19，总数不变），所以每扇门后都有可搜索内容。
> - **去掉假门**：`hotel188` 墙体随机池移除 `hotel188WallDoor` 与 `hotel188WallNumber`（改权重 wall 62 / painting 18 / glass 20）；LEVEL 5 增加 `noThemeProps: true`，不再靠墙贴图假装修有房间。
> - **任务/接缝**：柜台(17,1)/画像(25,1)、keypad(21,12)/(21,23)/(21,33) 与三段门码流程保留；接缝仍在服务支路 (12,10)/(28,26)；744 张图循环覆盖仍全部通过。
> - **测试**：`npm test` **113/113**（新增 v1.46 真门/房间用例；hotel 地图与通用可达性测试改为“关门封房、开门可进入”；e2e-single 增加走门→按 E→进房实拍流程）；最终构建 `e2e-single` / `e2e-multiplayer` 通过。
> - **构建与上线**：`dist/index.html` **1,345,762 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,042,793 B**。旧 pid 20320 → 新 pid **25344**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200、长度 **1,294,671** 字符，含 `v1.46.0`、`v1.46 真门与可用客房`、`data-level="24"`。
> - **范围/未完成**：门是二元开关（无铰链动画/锁芯），235 房未接实机门码/挂锁逻辑；家具多为实体装饰（无抽屉/开关交互）；缺邮箱 LOOK UP、Deathmoth、完整锅炉房；The Hub、The End、Level Fun、Level 1 等其它层仍是旧简化地图，全地图复刻远未完成。本条仅把“真门 + 可用房间”打成可复用模板并在 LEVEL 5 实装。
> - **截图/记录**：`docs/screenshots/148-hotel-door-closed-v146.png`、`149-hotel-door-open-v146.png`、`150-hotel-room-inside-v146.png`、`docs/VERIFICATION_v1.46.0.md`。
>
> **v1.45.0（2027-01-02）：循环接缝重做 + LEVEL 5 恐怖旅馆按实机走廊重做**
> - **隐藏接缝（v1.44 功能）**：`findGenericSeamPair` 只选真正的直走廊切片——触发格与向内 2 格两侧必须是实墙、向内第 3 格中心可走、外侧 2 格中心可走；接缝成对**同向**，到达点固定在目标触发格后方 2 格（8m），`seamArrival` 让 `upgradePortalTriggers` 不再把它改回 0.87m。1.35s 冷却内短跑最多 7.83m，小于到触发盒远边的 10m，所以玩家从到达点直走/短跑都会不断回到另一条接缝，不再两跳后从到达点前方逃出；视角、俯仰、垂直速度保持不变。没有合格直走廊的层在生成阶段插入两条同轴 7 格直走廊：优先从厚墙开 7 格支路（只增加地板、保留手工结构），开放大厅才放独立走廊（会增加墙），并验证出口、可达传送门、固定任务/柜子仍可达；插入走廊从任务/物品/怪物选点中排除。Level ! 的侧廊延长到 ±6 格以容纳接缝；Level 0 的 liminal 故障长廊也改为 8m 到达点。
> - **LEVEL 5 实机走廊重做**：对照 `https://escapebackrooms.wiki/lvl-terror-hotel.webp` 的实机截图（剥落黄墙纸、深色护墙板、红地毯、吸顶荧光灯、两侧客房门的狭长走廊），把 43×43 的 `towerhotel` 空厅重做：北侧大厅（柜台 `(17,1)`、画像墙 `(25,1)`）、单格宽南北走廊 `x=21,z=8..36`、两侧 6 间 4×4 客房（1 格门洞）、两条横向服务支路（西 z=10 / 东 z=26，接缝落点）、南端 9×4 锅炉房（出口 `(17,40)`）。3 份飞蛾果冻改到客房 `(16,16)/(16,21)/(26,30)`；三段 keypad 在走廊 `(21,13)/(21,24)/(21,34)`（仍装在东墙）。柜台换钥匙、画像排序、三段门码 17564→05938→89472、锅炉房出口流程保持不变。
> - **测试**：`npm test` **112/112**。新增/更新：`tests/mapgen.test.js` 直走廊接缝（单格 trigger、同向、8m 到达、侧墙与两端直通）；`tests/room.test.js` 直线接缝预测 + 10 秒短跑循环（连续传送到 ≥5 次、始终在可行走面）；`tests/hotel.test.js` Level 5 新大厅/走廊/6 客房/服务支路/锅炉房出口、接缝只落支路；`v1.24` 覆盖 31 层 ×24 种子（744 张图）都有互相指向的循环对。
> - **构建**：`dist/index.html` **1,340,047 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,037,078 B**。最终构建 `e2e-single`（28 章主线，含 Level 5 新图）与 `e2e-multiplayer` 通过；`v128/v125/v126/v122/save/v127/lowspec` 本轮未重复运行。
> - **上线**：旧 pid 19812 → 新 pid **20320**；`/api/health` `rooms:1, players:0`；`saves/` 1 个真实存档；公网 HTTP 200，页面长度 **1,289,571** 字符，包含 `v1.45.0`、`v1.45 循环接缝重做`、`data-level="24"`。
> - **范围/未完成**：LEVEL 5 仍缺实机中的邮箱 LOOK UP 谜题、Deathmoth 蜂群与喷涂罐、完整锅炉房内部、带编号和挂锁的客房门美术；画像仍是 5 段（实机为 4 幅）。其他简化层（The Hub、The End、Level Fun、Level 1 等）仍是旧的大厅/简化地图，尚未按实机画面逐层重做；阶段 C–E 与 Level 7/8/0.11/188 两访等缺口仍在。接缝修复不代表地图全流程完成。
> - **参考图**：`docs/reference/level5-terror-hotel.webp`（来源 `https://escapebackrooms.wiki/lvl-terror-hotel.webp`，仅作本地对照）；新走廊截图 `docs/screenshots/146-hotel-corridor-v145.png`。
>
> **v1.43.0（2027-01-02）：阶段 B8 · LEVEL 0.2 重塑混乱（5 翻新配电箱 / Bone Thief / 翻新电梯）**
> - **新主线层**：`LEVELS[30]`（display0.2、name重塑混乱、theme lobby、layout maze、mapSize35、tasks remodel×5、puzzle null、exitKind elevator、exitName 翻新电梯、bone_thieves1、无 Hound/Smiler）；插在街机厅（28）与零食间（29）之间，主线 27→28 章；`28→30→29→11`。
> - **5 个翻新配电箱**：`TASK_INFO.remodel` 为 wall mount 直接 E 交互、puzzle=null；全部合上后翻新电梯通电。一只 Bone Thief 复用现有偷补给/逃跑 AI。地图复用 lobby 主题 35×35 默认迷宫，出口最远格。
> - **帮助/预览**：预览在 L3999 与 L6.1 之间插入 `L0.2 重塑混乱`；帮助改为主线 28 层级 / 官方重做前十六段，并加入 v1.43 B8 段；版本 `PROTOTYPE v1.43.0`。
> - **测试**：`npm test` **111/111**（新增 `tests/remodel.test.js` 2 项：Level0.2 配置/地图/5 任务/Bone Thief/顺序 + 5 箱逐个 E 交互通电、出口到 29；更新 stops 顺序、puzzles 长度/列表、e2e 索引/名称）；最终构建 `e2e-single`（街机厅 → 重塑混乱 → 零食间 → Level11 → … → 28 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。
> - **范围**：不是完整官方 0.2：没有 5 扇门、5 电箱回上电、Bone Thief 拉杆与冲刺电梯；没有 0.2 专属绿光翻新美术，只是 lobby 迷宫 + 5 配电箱 + 旧 Bone Thief AI。顺序闭合为 3999→0.2→6.1，但 Level 7/8/0.11/188 两访、Afterparty、The End 缩放/90 秒熄灯、37 游泳、Motion 的 King/立方谜题等仍未做，阶段 C–E 未做，不能称全流程完成。
> - **构建与上线**：`dist/index.html` **1,333,061 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,030,092 B**。新 pid **19812**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.43.0`、`v1.43 阶段 B8`、`data-level="30"`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.43.0`；Level10 后依次经过 街机厅(931) → 重塑混乱(5 配电箱) → 零食间(3752) → Level11。
>
> **v1.42.0（2027-01-02）：阶段 B7 · LEVEL 3999 街机厅 + LEVEL 6.1 零食间（两个无怪物 keypad 停靠点）**
> - **新主线层**：`LEVELS[28]`（display3999、name街机厅、mall/maze、37×37、tasks arcadepad×1、puzzle null、exitKind elevator、exitName 街机厅电梯、无怪物）；`LEVELS[29]`（display6.1、name零食间、office/maze、33×33、tasks typewriter×1、puzzle null、exitKind door、exitName 休息室出口、无怪物）。插在 Level 10 与 11 之间，主线 25→27 章；`10→28→29→11`。
> - **keypad 答案**：`TASK_INFO.arcadepad`（puzzle keypad、verb 输入电梯码、文案票根 931）；`TASK_INFO.typewriter`（puzzle keypad、verb 敲下四位数字、文案 3→7→5→2）。mapgen 覆盖答案 931/3752 与 prompt；两关均由通用 `pickCell` 放置任务，出口为最远可达格。
> - **UI/帮助**：预览在 L10 后插入 `L3999 街机厅`、`L6.1 零食间`；帮助总览改为主线 27 层级 / 官方重做前十五段，并新增 v1.42 B7 段；版本 `PROTOTYPE v1.42.0`。
> - **测试**：`npm test` **109/109**（新增 `tests/stops.test.js` 2 项：两关配置/地图/主线顺序 + 错码 0000 拒绝、正确 931/3752 通电；e2e 主线索引/名称/截图映射更新）；最终构建 `e2e-single`（Level10 → 街机厅 → 零食间 → Level11 → … → 27 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。
> - **范围**：街机厅没有可玩街机小游戏/机台互动/票根道具/独立美术，只做 mall 迷宫 + keypad；零食间没有真正打字机交互/零食/NPC/安全区恢复，只做 office 迷宫 + keypad。两者插在 10 与 11 之间近似官方顺序，但 Level 0.2 未插入，因此目前 3999→6.1 直接相连；Level 7/8/0.11/188 两访等仍缺。
> - **构建与上线**：`dist/index.html` **1,331,341 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,028,372 B**。新 pid **26188**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.42.0`、`v1.42 阶段 B7`、`data-level="28"`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.42.0`；Level10 后进街机厅输入 931，再到零食间打字机输入 3752。
>
> **v1.41.0（2027-01-02）：阶段 B6 · LEVEL 94 Motion（4 立方机关 / Animated King 100 秒计时 / 城堡大门）**
> - **新主线层**：新增 `LEVELS[27]`（`displayIndex='94'`、`theme='courtyard'`、`openYard=true`、`mapSize=45`、`tasks=[{motioncube×4}]`、`puzzle=null`、`kingSurvival=100`、`exitKind='door'`、`exitName='城堡大门'`）；Hound×1 + Smiler×1；插在 The End（26）与 Level 6（6）之间，主线 24→25 章；`26→27→6`。
> - **4 个立方机关**：`TASK_INFO.motioncube` 为 floor mount 直接 E 交互，复用 openYard 随机可达格；4 个全部启动后 `_checkPower()` 置 `kingStarted=true`、`kingRemaining=100` 并锁出口，`update(dt)` 递减，归零后才 `powered=true`。
> - **HUD/提示**：dossier 目标加入“撑过 Animated King 100 秒”；HUD 在计时期间显示“Animated King 苏醒 · 撑过剩余 N 秒，城堡大门才会解锁”；预览新增 `data-level="27"` 的 L94 Motion 标签（END 与 L6 之间）；帮助改为主线 25 层级 / 官方重做前十三段。
> - **测试**：`npm test` **107/107**（新增 `tests/motion.test.js` 2 项：庭院/4 机关/King 配置 + 4 机关后计时启动、未归零不通电、update 归零后通电）；更新 The End→27 期望、co-op 计时模拟、e2e 主线索引/名称；最终构建 `e2e-single`（终章 → Motion 4 机关 → 计时 → 熄灯层 → … → 25 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。
> - **范围**：不是完整官方 Level 94：4 个立方机关是直接交互、没有四个立方谜题 UI；Animated King 没有独立模型/AI/攻击，100 秒仅作为出口计时锁，压力仍由 Hound/Smiler 提供；无昼夜/过山丘/躲屋/城堡内部；庭院复用 courtyard 开放场地。
> - **构建与上线**：`dist/index.html` **1,327,937 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,024,968 B**。新 pid **21708**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.41.0`、`v1.41 阶段 B6`、`data-level="27"`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.41.0`；The End 之后进入 Motion，启动 4 个立方机关，撑过 100 秒计时后从城堡大门去熄灯层。
>
> **v1.40.0（2027-01-02）：阶段 B5 · 血红回廊主线化 + THE END 图书馆（8 盒录像带 / 前台电脑）**
> - **Level ! 主线化**：删除 `LEVELS[7].special`（保留 display '!'、escapeRun、1.16km 走廊、8 侧门、红叉 Smiler 巢、11 追击者、音乐与电梯），`MAIN_LEVEL_INDICES` 改为 `[0,1,22,2,3,4,24,5,25,7,26,6,8,9,10,11,12,13,15,16,17,18,19,20]`，主线 24 章；`nextMainLevelIndex(25)=7`、`7→26`、`26→6`。
> - **The End 新层**：`LEVELS[26]`（display END、theme `manila`、layout `theend`、mapSize39、tasks `[enddesk×1]`、`vhsTapes=8`、`exitKind='door'`、`exitName='图书馆正门'`、无怪物）；西/东墙书柜 8 盒 VHS（`(1,6)/(37,6)/(1,12)/(37,12)/(1,18)/(37,18)/(1,24)/(37,24)`），前台电脑在 `(19,1)`。
> - **流程/物品**：新增 `ITEM_INFO.vhs` 与 `TASK_INFO.enddesk`（verb '归档录像带'）；Room objectives 新增 `vhsTapes/needVhsTapes`，拾取累计；enddesk 未集齐时锁“前台还缺 N 盒录像带”，8 盒后 E 归档并让正门通电。HUD/目标箭头加入录像带候选。
> - **旧机制兼容**：Level ! 不再属于 floor-fall 特殊危险层（fall 只落 Red Room）；Level ! 出口不再回 `returnMainLevel`，而是按主线进入 The End；相关 floor-fall/返回主线/实体测试已更新。
> - **帮助/预览**：帮助改为主线 24 层级 / 官方重做前十二段（加入血红回廊与终章）；预览顺序 L37 → L! → END → L6，新增 `data-level="26"` 的 END 终章；版本 `PROTOTYPE v1.40.0`。
> - **测试**：`npm test` **105/105**（新增 `tests/theend.test.js` 2 项：地图/8 VHS/前台 + 逐盒 1→8、锁“还缺8/1盒”、归档通电；更新 Level37→7、floor-fall 只落红室、Level !→26、co-op 采集 VHS）；最终构建 `e2e-single`（Level37 → 血红回廊 → 终章 8 盒 → 熄灯层 → Level8 → … → 24 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。
> - **范围**：The End 不是完整官方：只做单人固定 8 盒（非 24/32/48 按人数缩放）、无约 90 秒熄灯计时、无完整图书馆迷宫/前台 UI/VHS 播放；Level ! 仅升主线、未重做官方视觉/机制；Level 94 尚未插入（当前 The End → Level 6），阶段 B 其余项与 C–E 未完成。
> - **构建与上线**：`dist/index.html` **1,325,447 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,022,478 B**。新 pid **2384**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.40.0`、`v1.40 阶段 B5`、`data-level="26"`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.40.0`；Level ! 之后进入终章图书馆，收 8 盒录像带去北墙前台归档，再去熄灯层。
>
> **v1.39.0（2027-01-02）：阶段 B4 · LEVEL 6 熄灯层（lightsout 极暗迷宫 / LiDAR 雷达 / 盲眼 Wretch）**
> - **LEVEL 6 重做**：index 6 由原创“静默办公层”改为官方 Lights Out：`theme='lightsout'`、`layout='maze'`、`mapSize=47`、`tasks=[]`、`puzzle=null`、`autoPowered=true`、`exitKind='door'`、`exitName='亮灯走廊'`；`wretchBlind=true`、`lidarReveal=7`；只保留 1 只 Wretch，其它怪物清零（同步改 `EXTRA_ENTITY_SQUADS[6]`）。
> - **极暗主题**：`textures.js` 新增 `lightsout` palette（ambient 0.22 / fog [4,5,6] / fogK 0.04 / 低 lit 比例），surface/props 复用 office；`voxel3d.js` 新增 `LOOKS.lightsout`（fog 0x030405、fogDensity 0.055、hemiIntensity 0.22），`litMod=1000` 仅保留出生格顶灯；手电仍可用（flashIntensity 30）。
> - **LiDAR/盲眼 Wretch**：`game._revealAround()` 半径取 `levelInfo.lidarReveal ?? 3`，Level 6 为 7；M 雷达（已绘制墙线/怪物红点/出口）直接作为 LiDAR。`Room.wretchBlind` 让 Wretch 视线距离 0、蹲下跳过检测；已有目标进入蹲下会被清空回 patrol，站立/走动会通过脚步声被发现。
> - **HUD/帮助**：dossier 与 HUD 提示“按 M 看 LiDAR 雷达 · 蹲下让盲眼 Wretch 失去目标 · 找到亮灯走廊”；帮助改为主线 22 层级 / 官方重做前十段，并加入 v1.39 B4 段；版本 `PROTOTYPE v1.39.0`。
> - **测试**：`npm test` **103/103**（新增 `tests/lightsout.test.js` 2 项：新层地图/自动通电/唯 1 Wretch/雷达半径 + 蹲下不检测、站起听到并 chase、再蹲清目标；旧实体测试改到 Level1/8）；最终构建 `e2e-single`（Level 37 → 熄灯层无任务直达 → Level 8 → … → 22 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。
> - **范围**：LiDAR 不是独立手持扫描器/3D 点云，复用 M 雷达并扩大揭示半径；无扫描器拾取、电量消耗、点云贴墙动画、蜂鸣频率；Wretch 为现有 AI 的盲眼简化；无闪烁灯房/设备房流程；Level 6 是 47×47 默认迷宫 + 随机办公道具；出口只是 door 模型，仅命名“亮灯走廊”。阶段 B 其余项与 C–E 未完成。
> - **构建与上线**：`dist/index.html` **1,322,302 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,019,333 B**。新 pid **18492**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.39.0`、`v1.39 阶段 B4`、`熄灯层`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.39.0`；Level 6 开局几乎全黑，按 M 看 LiDAR 雷达，C 蹲下躲 Wretch，找到亮灯走廊。
>
> **v1.38.0（2027-01-02）：阶段 B3 · LEVEL 37 泳池层（pool 淹水迷宫 / 红色短廊 / 无怪物过渡层）**
> - **新主线层**：新增 `LEVELS[25]`（`displayIndex='37'`、`theme='pool'`、`layout='maze'`、`mapSize=41`、`tasks=[]`、`puzzle=null`、`autoPowered=true`、`exitKind='door'`、`exitName='红色短廊'`）；插在 Level Fun（index 5）与 Level 6 之间，主线 21→22 章。
> - **地图/流程**：复用默认 `carveMaze` + pool 主题（瓷砖/水面地板、泳池墙与浮动道具）；无任务、无怪物，开局 `powered=true`；默认最远格出口 `(39,35)`，出生点到出口寻路 84 格；`nextMainLevelIndex(5)=25`、`25→6`。
> - **UI**：dossier 新增通用 `autoPowered` 分支，显示“无需解谜 · 沿大厅前进，找到红色短廊前往下一层”；新增 `data-level="25"` 的 L37 泳池预览标签；帮助改为主线 22 层级 / 官方重做前九段，并加入 v1.38 B3 说明。
> - **测试**：`npm test` **101/101**（新增 `tests/poolrooms.test.js` 2 项：新层地图/自动通电/红色短廊/主线插入 + Room 出口跳转 Level 6）；最终构建 `e2e-single`（Level Fun → 泳池层无任务直达 → Level 6 → … → 22 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。
> - **范围**：这是阶段 **B3 的 Level 37 主线段**，不是完整官方 Poolrooms：没有真正游泳/浮力/换气、黑瓷砖房伤害与多房间水下结构；`pool` 主题迷宫是干地网格步行，水面只是地板贴图；出口是普通 door 模型，仅 `exitName='红色短廊'` 与目标文案，没有独立红色短廊美术；全部怪物为 0。
> - **构建与上线**：`dist/index.html` **1,320,384 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,017,415 B**。新 pid **6268**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.38.0`、`v1.38 阶段 B3`、`data-level="25"`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.38.0`；Level Fun 滑梯后来到泳池层，沿淹水迷宫找到红色短廊去 Level 6。
>
> **v1.37.0（2027-01-02）：阶段 B2 · LEVEL FUN（桌下躲藏 / 4 名派对客 / 彩色滑梯出口）**
> - **LEVEL FUN 重做**：index 5 由原创蛋糕滑块改为 `fun`/`levelfun`、37×37 派对大厅、`noThemeProps=true`、`tasks=[]`、`puzzle=null`、`autoPowered=true`、`exitKind='slide'`、`exitName='彩色滑梯'`；实体只保留 4 名 Partygoer，去掉 Hound/Smiler 等（同步改 `EXTRA_ENTITY_SQUADS[5]`）。
> - **桌下躲藏**：固定 16 张蛋糕桌（4×4 网格，x/z=7/14/21/28），`map.tableHides` 每张半径 1.75；`Room._inTableHide()` 判定。蹲下（C）在桌下时 Partygoer 检测跳过，已有目标也会被清空回 patrol；站起来重新暴露。另有 5 气球 + 3 礼物固定装饰。
> - **滑梯出口/自动通电**：无任务层开局 `objectives.powered=true`；出口在 `(34,34)`，`exitKind='slide'`；游戏文案显示“滑入彩色滑梯 / 下一层滑梯尽头是 Poolrooms 水声”，WebGL 新增橙黄滑梯管/彩环/EXIT 牌/光晕模型。
> - **HUD/帮助**：HUD 与 dossier 目标提示“按住 C 蹲在蛋糕桌下避开派对客；找到彩色滑梯去 Poolrooms”；帮助改为主线 21 层级 / 官方重做前八段，新增 v1.37 B2 段；版本 `PROTOTYPE v1.37.0`。
> - **测试**：`npm test` **99/99**（新增 `tests/levelfun.test.js` 2 项：16 桌/4 派对客/slide 出口/自动通电 + 蹲桌下不检测、站起 chase、再蹲清目标；开发者模式 Level Fun 期望同步更新）；最终构建 `e2e-single`（Level 4 → Level Fun 无任务直达 → Level 6 → … → 21 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。
> - **范围**：这是阶段 **B2 的 Level Fun 主线段**，不是完整官方 Level Fun：无派对房选门/气球房、无完整多房间布局；桌下只实现“丢失目标/停止追逐”的简化，未做“看见钻进去仍会抓”；16 张桌在大厅中较稀疏；WebGL 滑梯有新模型，但 Canvas 2D 出口仍用 door 像素贴图。阶段 B 其余项与 C–E 未完成。
> - **构建与上线**：`dist/index.html` **1,318,801 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,015,832 B**。新 pid **18592**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.37.0`、`v1.37 阶段 B2`、`彩色滑梯`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.37.0`；Level Fun 按住 C 蹲到蛋糕桌下等 Partygoer 走远，再去东南角彩色滑梯。
>
> **v1.36.0（2027-01-02）：阶段 B1b · LEVEL 5 恐怖旅馆画像墙（童年→少年→青年→中年→老年）**
> - **画像墙任务**：`LEVELS[24].tasks` 改为 `[hoteltrade×1, portraitorder×1, hotelcode×3]`；新增 `TASK_INFO.portraitorder`（`puzzle='ordering'`、wall mount、形象线索），地图固定格 `(21,1)`。
> - **谜题数据**：mapgen 对 portraitorder 覆盖 `kind='portrait'`、`items/secret=['童年','少年','青年','中年','老年']`、四条年龄相邻线索；`puzzle-ui._render_ordering` 按 `kind` 把“档案”改显示为“画像”，线索显示“画像 X 比 画像 Y 年轻”，档案排序层不受影响。
> - **流程**：柜台换钥匙 + 画像墙排序 + 三段门码 17564/05938/89472 全部完成才让出口通电；错误画像顺序会被服务器拒绝。
> - **帮助/版本**：v1.35 段说明画像墙已补齐，并新增 v1.36 B1b 段；版本印章 `PROTOTYPE v1.36.0`，package 1.36.0。
> - **测试**：`npm test` **97/97**（hotel 测试更新为 5 任务、画像 kind/secret、倒序拒绝、正序通过；柜台+画像+三码全完成后 powered）；最终构建 `e2e-single`（hoteltrade → portraitorder ordering → 3×keypad → 恐怖旅馆 cleared → … → 21 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。
> - **范围**：画像墙复用 ordering 交互与样式，只改标签/线索，没有独立画像美术或过场；Level 5 的完整客房/走廊迷宫、锅炉房内部与更多旅馆分支仍未做；阶段 B 其余项与 C–E 未完成。
> - **构建与上线**：`dist/index.html` **1,315,292 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,012,323 B**。新 pid **19064**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.36.0`、`v1.36 阶段 B1b`、`画像墙`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.36.0`；Level 5 依次完成 3 果冻换钥匙、旅馆中央画像墙排序、东墙三段门禁。
>
> **v1.35.0（2027-01-02）：阶段 B1 · LEVEL 5 恐怖旅馆（3 飞蛾果冻 / 柜台换钥匙 / 三段门码）**
> - **新主线层**：新增内部 `LEVELS[24]`、显示 `displayIndex='5'` 的“恐怖旅馆”，插在 Level 4 与现有 Level Fun（index 5）之间；主线从 20 章扩为 **21 章**，`nextMainLevelIndex(4)=24`、`24→5`。现有 Level Fun 保留，不再充当 Level 5。
> - **旅馆配置/地图**：`theme='hotel188'`、`layout='towerhotel'`、`mapSize=43`、`puzzle=null`、`exitKind='door'`；`tasks=[hoteltrade×1, hotelcode×3]`、`mothJellies=3`；Hound ×1 + Smiler ×1。3 份飞蛾果冻在柜子 `(1,10)/(1,30)/(20,41)`；柜台在 `(7,1)`，三道门锁在东墙 `(41,7)/(41,16)/(41,25)`。
> - **流程/锁**：拾取 3 份 `moth_jelly` 后柜台解除锁定；柜台交互置 `hasHotelKey` 并提示“三份飞蛾果冻换到了锅炉房钥匙”；三道 `hotelcode` 必须按 `17564 → 05938 → 89472` 顺序解，错误号码被拒，全部完成才使出口通电。
> - **物品/提示**：新增 `ITEM_INFO.moth_jelly`；objectives 加入飞蛾果冻/`hasHotelKey`；HUD/dossier/目标箭头显示果冻缺项；新增 `TASK_INFO.hoteltrade` 与 `hotelcode`（keypad）。预览新增 L5 旅馆标签，原享乐层标签改为 `FUN 享乐层`；帮助改为“主线 21 层级 / 官方重做主线段前七段”。
> - **测试**：`npm test` **97/97**（新增 `tests/hotel.test.js` 2 项：新层地图/果冻/三码 + 锁顺序/错误码拒绝/正确码通过）；最终构建 `e2e-single`（3 果冻预收集→真实柜台 E→3 次真实 keypad UI→恐怖旅馆 cleared→Level Fun→…→21 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。
> - **范围**：这是阶段 **B1 的恐怖旅馆主线结构**，不是完整官方 Level 5：画像从年轻到老排序、完整客房/走廊迷宫与锅炉房内部未做；本版是 `hotel188` 主题的开放大厅，飞蛾果冻只用于柜台换钥匙，三段门码固定且 keypad 便签直接写出当前号码。阶段 B 其余项与 C–E 未完成，不能称全流程完成。
> - **构建与上线**：`dist/index.html` **1,313,529 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,010,560 B**。新 pid **7136**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.35.0`、`v1.35 阶段 B1`、`data-level="24"`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.35.0`；Level 5 找 3 份飞蛾果冻，到北墙柜台换钥匙，再按东墙三道门锁输入 `17564 / 05938 / 89472`。
>
> **v1.34.0（2027-01-02）：阶段 A6 · LEVEL 4 废弃办公室（计数房 / 6 椅 7 桌 3 饮水机 9 书 / 门码 6739）**
> - **LEVEL 4 重做**：由原创“余晖乐园”翻牌机改为 Abandoned Office：`theme='office'`、`layout='officecount'`、`mapSize=41`、`noThemeProps=true`、`tasks=[{type:'officecode',count:1}]`、`puzzle='keypad'`、`exitKind='door'`。实体改为 Hound ×2 + Smiler ×1，其它怪物清零（同步改 `EXTRA_ENTITY_SQUADS[4]`）。
> - **计数房/门码**：48×48 米封闭计数房（12×12 格）内固定 25 件家具：椅子 6、桌子 7、饮水机 3、书堆 9；门外东墙 `(17,20)` 的 keypad 按“椅子→桌子→饮水机→书堆”输入 **6739** 后出口通电。计数房北墙唯一门洞在 x=8..10，出口默认 `(39,39)`，出生点到出口 76 格。
> - **客户端隔离/美术**：`noThemeProps` 关闭办公室随机主题家具（避免把走廊桌子算进去）；新增 `officeChair/waterCooler/bookStack` 的 WebGL 模型与 Canvas 贴图，桌子复用已有 desk 模型；`specialProps` 返回全部 25 件可数家具。
> - **门禁提示修正**：`officecode` 覆盖旧 keypad 的 `prompt` 为计数规则，`puzzle.answer=6739`、`digits=4`；新增 `TASK_INFO.officecode` 文案与 puzzleCopy。
> - **测试**：`npm test` **95/95**（新增 `tests/office.test.js` 2 项：计数房地图/家具/门码 + 错误 6738 拒绝 / 6739 通过）；最终构建 `e2e-single`（计数房截图 → 真实 keypad UI → 废弃办公室 cleared → 20 章胜利）与 `e2e-multiplayer` 通过。本轮未重复运行 v128/v125/v126/v122/save/v127/lowspec。
> - **范围**：这是阶段 **A6 的主线结构**，不是完整官方 Abandoned Office：官方每 run 家具数随机、四台售货机分别输入；本版用固定计数 6/7/3/9 + 单个四位 keypad。完整办公室迷宫/多房间与摄像头监控段未做；家具是固定可数装饰，不是可互动件。Level 5+ 与 B–E 未完成，不能称全流程完成。
> - **构建与上线**：`dist/index.html` **1,308,832 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,005,863 B**。新 pid **12196**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.34.0`、`v1.34 阶段 A6`、`废弃办公室`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.34.0`；Level 4 进计数房数 6 椅 / 7 桌 / 3 饮水机 / 9 书堆，到门外 keypad 输入 `6739`。
>
> **v1.33.0（2027-01-02）：阶段 A5 · LEVEL 3 电力站（三区 / 9 断路器 / Hound 手电压制）**
> - **LEVEL 3 重做**：由原创“青草方庭”改为 Electrical Station：`theme='power'`、`layout='electrical'`、`mapSize=45`、`tasks=[{type:'breaker',count:9}]`、`puzzle=null`、`houndLightRepel=true`、`exitKind='door'`。实体改为 Hound ×2，其它怪物清零（同步改 `EXTRA_ENTITY_SQUADS[3]`）；无谜题终端，新增 `TASK_INFO.breaker`（墙上断路器，按 E 合闸）。
> - **三区地图**：x=15 和 x=30 两道完整隔墙，每道在 z=12..13 与 z=30..31 留门；西/中/东三区各 3 个固定断路器格，共 9 个，全部贴墙；出口由最远格选出 `(43,43)`，出生点到出口 84 格。
> - **Hound 手电**：`Room._updateHound` 新增仅本层生效的 `houndLightRepel` 判定：玩家手电开启、电量>0、距离≤14、有视线且 `dot>0.9` 时，Hound `lit=true` 且本帧不移动/不攻击；光束移开恢复追击。其它层 Hound 行为不变。
> - **HUD/预览/帮助**：9 个断路器显示“合上断路器 ×9 / 0/9”；预览 L3 标签改为“电力站”；帮助更新为官方重做前五段并加入 v1.33 段；版本印章 `PROTOTYPE v1.33.0`。
> - **测试**：`npm test` **93/93**（新增 `tests/electrical.test.js` 2 项：三区/9 断路器地图 + 9 次合闸通电 + 手电钉住 Hound）；最终构建 `e2e-single`（9 次 breaker direct task → Level 4 → … → 20 章胜利）与 `e2e-multiplayer` 通过。本轮未重复运行 v128/v125/v126/v122/save/v127/lowspec；相关层级路径本轮未改。
> - **范围**：这是阶段 **A5 的主线结构**，不是完整官方 Electrical Station：无爬行空间/通风管细节，无合闸动画/区域供电视觉，Hound 只有“被正面手电钉住/移开恢复”的简化判定，没有恐惧条或驱退撤退演出。Level 3 不再使用 `simon` 谜题（机制保留，圣堂等其它层仍使用）。A6 与 B–E 未完成，不能称全流程完成。
> - **构建与上线**：`dist/index.html` **1,303,915 B**；`play.html` / `后室回声_双击即玩.html` 各 **12,000,946 B**。新 pid **15740**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.33.0`、`v1.33 阶段 A5`、`电力站`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.33.0`；Level 3 三区墙上有 9 个断路器，按 E 合闸；Hound 靠近时把鼠标准星对准它并打开手电。
>
> **v1.32.0（2027-01-02）：阶段 A4 · LEVEL 2 管道梦（长管道走廊 / 左侧 Level 3 出口 / Smiler 追击）**
> - **LEVEL 2 重做**：由原创泳池水泵解谜改为官方 Pipe Dreams 式转移走廊：`theme='power'`、`layout='pipedreams'`、`mapSize=55`、`tasks=[]`、`puzzle=null`、`chaseRun=true`、`exitKind='door'`。无终端、无钥匙、无保险丝，出口开局即通电。
> - **地图**：入口竖井 `(1,1)`→`(1,27)`；东向主廊 `x=1..53, z=27..28`；北侧（面向东时的左侧）支路 `x=40..41, z=22..27`，出口固定在 `(40,22)`；主廊继续到 `(53,28)` 是死路。出生点到出口寻路 70 格、到死路 79 格（地图边长 55）。
> - **追击**：Room 在 `chaseRun` 层把玩家放到入口竖井 `(1,17)`，面朝 +z；把唯一的 Smiler 放到 `(1,11)`，设置 `mode='chase'`、`runChaser=true`、`alert=999`、target 指向首个玩家，复用了现有 relentless Smiler 追击速度；不占用 Level ! 的 `escapeRun` 索引。
> - **HUD/帮助**：dossier 与 HUD 目标新增 chaseRun 文案“沿管道向东跑，左侧砖墙开口去 Level 3”；预览 L2 标签由“泳池”改为“管道梦”；帮助总览改为官方重做前四段并新增 v1.32 段。
> - **测试**：`npm test` **91/91**（新增 `tests/pipedreams.test.js` 2 项）；最终构建 `e2e-single` 通过（Hub → 管道梦 → Level 3 → … → 20 章胜利）、`e2e-multiplayer` 通过。本轮未重复运行 v128/v125/v126/v122/save/v127/lowspec；其 v1.31 通过记录仍有效，相关层级本轮未改。
> - **范围**：这是阶段 **A4 的主线结构**。蒸汽喷口周期伤害、独立黑暗段/手电拾取、返回 Level Fun 的彩色梯子分支未做；`power` 主题整体偏暗但没有强制黑暗区。Level 2 不再使用 `pipes` 谜题（机制仍保留在共享库/测试，但主线暂无层级使用）。A5–A6 与 B–E 未完成，不能称全流程完成。
> - **构建与上线**：`dist/index.html` **1,301,782 B**；`play.html` / `后室回声_双击即玩.html` 各 **11,998,813 B**。新 pid **20848**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.32.0`、`v1.32 阶段 A4`、`管道梦`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.32.0`；进入 Level 2 后沿管道向东跑，别继续走到主廊尽头，左侧支路才是 Level 3。
>
> **v1.31.0（2027-01-01）：阶段 A3 · THE HUB（3 终端 / M.E.G. 口令 / Gate.exe / 灯光 Smiler 走廊）**
> - **主线接入 Hub**：`MAIN_LEVEL_INDICES` 改为 `[0,1,22,2,3,4,5,6,8,9,10,11,12,13,15,16,17,18,19,20]`，主线 20 章；`nextMainLevelIndex()` 按数组位置查找。L1 电梯现在进入 Hub，Gate.exe 后进入 Level 2。Level 22 由旧阈限回廊改为 `office`/`hub` 的 The Hub；旧 `manila-gallery` 跨层门删除，马尼拉/阈限回廊保留为 L0 同层支线。
> - **5 个链式任务**：北墙 3 台 `hubterminal`（各一个独立四位 keypad）→ `hubcomputer`（3 台全完成才解锁，password `itheardyou`，trim+lowercase）→ `hubgate`（电脑未登录锁定，按 E 运行 Gate.exe）。`Room._taskLockReason` 返回具体中文原因。
> - **Hub 地图**：35×35 开放大厅；东南侧双格宽灯光走廊（x=32..33、z=6..33，x=31 整列墙，z=5 入口），出口固定在 `(33,33)`；Smiler ×1 固定在走廊 `(33,32)`。任务/出口/走廊均通过寻路可达测试。
> - **UI/帮助**：password 输入框（Enter 或按钮提交）；HUD 对 Hub 显示 `HUB / 20`（不再用 displayIndex 误判 `/ FINALE`）；预览标签 L1 更名“宜居带”并新增 HUB 标签；帮助更新主线 20 章与 v1.31 段。出口模型修正为 L1=`elevator`（撤离电梯）、Hub=`door`（走廊尽头的闸门）、L2=`pipe`。
> - **测试**：`npm test` **89/89**（新增 `tests/hub.test.js` 2 项）；最终构建 `e2e-single`（3×keypad→password→gate→Level 2→20 章胜利）、`e2e-multiplayer`、`v128/v125/v126/v122` 通过；`save`、`v127` 单独复跑通过（首次批次分别出现房主迁移 toast 时序与 CPU 节流速度抖动），`lowspec` 通过。`e2e-single` 的 L1 四把电梯钥匙仍通过服务器 Room 的 pickup 消息预置；Hub 5 个任务与出口 E 交互为真实 UI。
> - **存档清理**：`tests/persistence.test.js` 一处 `persist:true` 未指定目录的用例会向工程 `saves/` 写测试房间；已改用临时目录并清理。53 个夹具存档已备份到 `artifacts/saves-fixture-pollution-v131/`，真实存档 `MPP9.json` 保留。
> - **范围**：这是阶段 **A3 的 Hub 主线段**（L1→Hub→L2）。Floor 4 独立支线/闸门、A4–A6（Level 2/3/4 官方重做）与 B–E 仍未完成，不能称全流程完成。
> - **构建与上线**：`dist/index.html` **1,299,456 B**；`play.html` / `后室回声_双击即玩.html` 各 **11,996,487 B**。新 pid **25040**；`/api/health` 为 `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，含 `v1.31.0`、`v1.31 阶段 A3`、`data-level="22"`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.31.0`；L1 乘电梯进 Hub，北墙 3 台终端 → 电脑 `itheardyou` → Gate.exe，南侧走廊尽头进入 Level 2。
>
> **v1.30.0（2027-01-01）：阶段 A2 · LEVEL 1 Habitable Zone（车库 / 彩车 / 4 电梯钥匙 / 电梯）**
> - **LEVEL 1 重做**：从原创仓库改成地下车库 `parking`/`garage`。四个角落各有 4×4 侧房（带墙环与一个入口），每个侧房储物柜里固定 1 把 `elevator_key`（共 4 把）；车库中部停着四辆独立色彩模型车，按自西向东为红/蓝/绿/黄，是电梯颜色谜题的线索。
> - **新谜题 `colorcopy`**：4 色不重复随机序列；电梯面板四个颜色按钮+四格显示+退一格/清空，四格填满自动提交，答清空/错误由服务器拒绝并重置。4 把钥匙未集齐时电梯面板锁定（`Room._taskLockReason` 返回“电梯还缺 N 把钥匙”）；集齐后按彩车顺序输入，正确才给电梯通电。出口改为电梯（`exitKind='elevator'`）。
> - **实体**：LEVEL 1 现在只生成 Skin-Stealer ×1 与 Smiler ×1（不再生成 Hound/Faceling/Scratcher/Bone Thief）。旧仓库主题/锁箱不删除但不在 LEVEL 1 使用。
> - **HUD/目标**：电梯任务/钥匙提示、目标文本“找到电梯钥匙 ×4”、客户端目标指引优先未拾取的电梯钥匙；`fuse`/`keycard` 等旧物品平衡保持。
> - **范围**：这是阶段 **A2**；官方 Floor 4 闸门与 The Hub 的开闸联动属于 A3，本版尚未接入，Level1 出口暂时按现有主线进入 Level2（官方 Hub 位置留待下一阶段替换）。A3–A6 与 B–E 仍未完成，不能称全流程完成。
> - **测试**：`npm test` **87/87**；最终构建 `e2e-single` 通过（L0 新官流→Habitable Zone 车库→4 钥匙→colorcopy→后续 19 章胜利）；`e2e-v128/v125/v126/v122/save/multiplayer` 通过；性能敏感的 `v127`、`lowspec` 单项复跑通过。注：`e2e-single` 的 4 把电梯钥匙通过真实服务器 Room 的 open/pickup 消息收集，colorcopy 仍通过真实 UI 点击；旧 v123/v124 仍未迁移。
> - **构建与上线**：`dist/index.html` **1,295,236 B**；`play.html`/`后室回声_双击即玩.html` 各 **11,992,267 B**。旧 pid 24860 停止，新 pid **9676**；`/api/health` 为 `rooms:49, players:0`，`saves/` 49 个；公网 HTTP 200，含 `v1.30.0`、`v1.30 阶段 A2`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.30.0`；L1 开局可先找侧房钥匙和西侧四辆彩车。
>
> **v1.29.0（2027-01-01）：阶段 A1 · LEVEL 0 官方主流程（梯子 / 钥匙 / 平衡陷阱 / 通风管）**
> - **LEVEL 0 主线重做**：不再以九宫配电盘为 L0 主线。现在按《Escape the Backrooms》流程：在 L0 找齐 4 块 `ladder_part`（补给柜内客观物品）→ 回到主走廊 `(20,1)` 的梯子组装点按 E → 搭好梯子并取得出口钥匙（`hasKeycard`）→ 到 `(22,1)` 的平衡陷阱 → 按 Q/E（左/右）校正六段随机倾斜方向，按错回到第一段 → 六段通过后出口通电 → 通风管出口进入下一层。
> - **新系统/UI**：新增 `balance` 谜题生成器/校验器、`PuzzleUI._render_balance`（Q/E 键盘与点击按钮、横梁可视化、六段进度、错误重置）和 CSS；新增 HUD 梯子零件芯片 `#obj-ladder`、目标芯片、dossier 物品统计；`Room._taskLockReason` 统一处理梯子零件不足、梯子未完成锁定平衡陷阱、电视墙锁定。梯子完成才给钥匙，钥匙不随机刷出。
> - **保留内容**：v1.28 的实体马尼拉（主线支线，进入恢复/实体不锁定）、阈限回廊（木格→镜像→故障长廊→双面门）、统一 1m 视觉方块墙继续保留。旧九宫配电盘/`lightsout` 机制仍用于其它旧关卡/测试，不再用于 LEVEL 0。
> - **测试**：`npm test` **86/86**（新增 balance 六段 Q/E 生成/错误拒绝测试）；最终构建 `e2e-single` 通过（真实集 4 零件→搭梯子→拿钥匙→解 balance→通风管→后续 19 章胜利）；`e2e-v128/v125/v126/v127/v122/lowspec` 通过；`multiplayer`（新增 balance 联机同步）与 `save` 单项复跑通过。
> - **范围**：这是阶段 **A1**，只完成阶段 A 的 LEVEL 0；阶段 A2–A6（Level 1、Hub、Level 2–4）和阶段 B–E 仍未做，不能称为全流程完成。清单见 `docs/ESCAPE_THE_BACKROOMS_GAP.md`。
> - **构建与上线**：`dist/index.html` **1,286,642 B**；`play.html` / `后室回声_双击即玩.html` 各 **11,983,673 B**。旧 pid 3648 停止，新 pid 24860；`/api/health` 为 `rooms:46, players:0`，`saves/` 46 个；公网页面 HTTP 200，含 `v1.29.0`、`v1.29 阶段 A1`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.29.0`。L0 开局沿主走廊向东：先找 4 块梯子零件，回 `(20,1)` 梯子处，再到 `(22,1)` 平衡梁；Q/E 校准。
>
> **v1.28.0（2027-01-01）：LEVEL 0 实体马尼拉房间 · 阈限回廊同层重做 · 统一 1 米方块墙面**
> - **马尼拉不再是传送门**：LEVEL 0 主走廊向北的左侧分支直接通向一间嵌在本层的 3×3 格小房间，只有一扇北门，四周是完整墙环；大厅没有 `manila-door-*` 传送门，也不会加载 LEVEL 0.2。房内固定摆 5 个补给柜（2 杏仁水、电池、绷带、一份 M.E.G. 文件）；进入后生命 +1.2/s、理智 +2.2/s，室外猎手/无面者/笑魇不会锁定房内玩家。旧的开发预览 L0.2/L0.3 标签已移除，Level 0.2 的返回门改为落到实体马尼拉房间的只到达锚点。
> - **阈限回廊同层重做**：主走廊向北的右侧分支通向入口大厅，尽头是四列三行的木格传送墙（其中一格为红色“错误格子”）。穿错格 → 同层倒立镜像房（重力翻转、视角 180°）→ 恢复重力进入两端相接的 6 格故障长廊（一直向前却回到西端）→ 长廊北侧凹位双面传送门 → 另一面黑暗房间并可原路返回。全过程 `level` 始终为 0，三种特殊几何/门都在 LEVEL 0 同一张地图里。
> - **统一方块墙面**：LEVEL 0 的墙面改为 1 米见方的黄色墙纸块，带细菱形纹、方块接缝和灰色踢脚线；地面为黄褐色格纹地毯，天花板为米黄色方格板与白色灯板。旧的霉斑、海报、通风口墙面变体在 LEVEL 0 不再生成。注：碰撞/地图网格仍是 4m 格，统一方块是墙面贴图与视觉分格，没有把碰撞改成 1m 体素。
> - **新测试**：`npm test` **85/85**；新增 `e2e-v128` 通过（Level 0 无马尼拉传送门、实体房间恢复/安全、木格→倒立镜像房→故障长廊→双面传送门→黑暗房间、特殊道具渲染）。旧 `e2e-v123/v124` 的 LEVEL 0 门与马尼拉传输入口断言已不适用，本版从聚合测试链中移除，由 `e2e-v128` 取代；其它保留的 `e2e-v125/v126/v127/v122`、`single`、`multiplayer`、`lowspec`、`save` 在最终构建通过。
> - **构建与上线**：`dist/index.html` **1,278,207 B**；`play.html` / `后室回声_双击即玩.html` 各 **11,975,238 B**。旧 pid 5852（确认 `players:0`）停止，新 pid 3648 在 8787；重启后 `saves/` 43 个，`/api/health` 为 `ok:true, rooms:43, players:0`；公网页面 HTTP 200 且含 `v1.28.0`、`v1.28 LEVEL 0 实体重做`。
> - **范围与边界**：本轮按用户指定重点只重做了马尼拉房间与阈限回廊及 Level 0 墙体观感；没有把《Escape the Backrooms》其余全部层级/实体/玩法一次性搬完。木格传送墙、镜像、循环和双面传送门是现有传送门/重力/局部预测机制的组合近似，没有实现真正的实时双视角 Portal 渲染、透过门看到自己背影或 1m 碰撞体素化。详情见 `docs/VERIFICATION_v1.28.0.md`。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.28.0`；LEVEL 0 开局沿主走廊向东，第一个南向分支是马尼拉，第二个南向分支是阈限回廊。旧 L0.2/L0.3 在开发预览中不再显示。
>
> **v1.27.0（2027-01-01）：零理智不掉速 · 拐角触发盒铺满 · 同层接缝本地预测**
> - **零理智疾跑修复**：问题不是“理智直接改速度”，而是零理智故障动画拖低帧率后，旧主循环/`Game.frame` 把每帧模拟时间截到 60ms，低帧率时游戏时间比真实时间慢，疾跑看起来像走路。现在 WebGL 低理智保留静态扫描线与色幕，但取消整屏 `mix-blend-mode` 动画和画布 CSS 晃动；慢帧按≤60ms 模拟小步追赶（最多 0.4s），单人 `LocalSession` 分段（≤120ms，最多 4 段）。CPU 限速 6× 实测：零理智疾跑从修复前约 0.98–1.68 m/s 恢复到约 4.8–5.8 m/s，模拟时间与真实时间基本一致。Canvas 2D 保留原故障动画。
> - **传送门铺满拐角**：所有可交互门/回廊环/隐藏接缝的触发体从“门口小圆柱”改为方形盒。凸角（两面垂直墙）覆盖整个 2×2 格角区，死路/普通门覆盖完整 4×4m 格；到达点自动移到盒外并留身体余量。开发者碰撞箱现在用黄色线框盒直接画出整个拐角，Canvas 雷达画对应矩形。
> - **同层接缝不再等回包**：同层 `loop` 接缝由客户端在进入触发盒的同一帧本地预测，先发 `portal` 再发离场 `state`；服务器校验出发位置后执行同一出发。生成的拐角对保留视角朝向、俯仰、跳跃高度与前进动量，不弹标题/暂停/松鼠标；服务器仍有基于触发盒的兜底传送。跨层接缝仍是服务器无缝热切（保留按键、视角和垂直状态），本轮未做跨层客户端预测。
> - **验证**：`npm test` **85/85**；新增 `e2e-v127` 通过（CPU 限速下零理智疾跑/模拟时间、静态故障层、8×8m 拐角触发盒、portal→state 顺序、朝向/俯仰/垂直动量保留）；最终构建 `e2e-v124`、`e2e-v126`、`e2e-single`、`e2e-lowspec`、`e2e-save` 通过；候选构建 `e2e-v122/v123/v125/v121/v118/multiplayer/entities-canvas/escape-run/webgl` 通过。`save` 的房主迁移提示测试改为关闭房主前安装 MutationObserver，避免短提示过期竞态；低配帧率测试的模拟切片从 50ms 调到 60ms 后恢复到阈值以上。
> - **构建与上线**：`dist/index.html` **1,272,063 B**；`play.html` / `后室回声_双击即玩.html` 各 **11,969,094 B**。旧 pid 21064（确认 `players:0`）停止，新 pid 5852 在 8787 运行，重启后载入 35 个存档；公网 <https://desktop-78mme3q.tail8be3c9.ts.net/> 返回 200 且含 `v1.27.0` 与 v1.27 帮助段。
> - **获取新版**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.27.0`。开发者碰撞箱中黄色方盒就是传送/接缝触发区；低理智零值时不再使用高开销 WebGL 动画。
>
> **v1.26.0（2027-01-01）：开发者碰撞箱显示 · LEVEL 188 按参考视频重做 · 玻璃长廊蜘蛛与 LEVEL 363 彩蛋**
> - **碰撞箱显示**：档案页的开发者面板新增「显示碰撞箱」复选框；进入游戏后按 `B` 切换，偏好写入 `localStorage`。WebGL 模式会画出附近墙体（青色线框）、逃生障碍（橙色）、**全部传送门与隐藏接缝的触发圆柱**（黄色，带 portal ID 标签）、玩家（绿色；本地 YOU、远端带名字）和怪物（红色，带类型标签）。线框关闭深度测试，隔着墙也能看见；每 260ms 随玩家所在格重建附近墙体。Canvas 回退没有 WebGL 线框，但雷达会绘制同样的传送门/接缝、玩家与实体标记。详细颜色与用法见游戏内帮助 v1.26 段。
> - **LEVEL 188 重做**：不再使用旧的黑暗百叶窗办公室、五只墙上窗户怪和开合盘。新 `hotel188` 是暖色酒店/公寓层：米白墙、花纹地毯、木门、枝形吊灯、壁灯、油画与“188”铜牌；两侧八间客房、南端电视室、东侧带回形隔墙的玻璃长廊。任务改为**先在客房搬 4 台 CRT 电视机，再在电视墙用 Mastermind 反馈调出四路频道**；电视未集齐时服务端和客户端都会拒绝打开终端。HUD 新增 `CRT 电视 0 / 4` 目标芯片。总层数变为 **24**（主线仍 19 章，新增彩蛋层 L363）。
> - **玻璃长廊蜘蛛彩蛋**：主厅东侧长廊生成一只八足管道蜘蛛。玩家进入南侧巡逻带会被它看见/听见；退回北侧玻璃后的躲藏带并按 `C` 蹲下会解除锁定，它会沿长廊快步走完一轮。等它离开后冲向东端 `(41,4)` 的隐藏单向接缝，会无缝进入 **LEVEL 363「你作弊了」**：白色空房间、木门、冷白吸顶灯，没有物品、谜题、怪物或出口。彩蛋层同样是可玩的 363 标签与档案页，不是过场图片。
> - **碰撞/触发规则**：墙体和实体共用服务端权威网格；蜘蛛躲藏条件为 `player.crouching && map.spiderHide` 内，巡逻目标被限制在 `map.spiderZone`。接缝为 `cheat-seam → cheat-arrival`（Level 23），到达朝向朝东，`radius 0.05` 的到达锚点不会立即弹回。旧 `blinds`/`window` 代码保留为未使用内容，Level 188 不再生成它们。
> - **近似与边界**：视频里的“先上楼搬电视”用同平面电视室 + CRT 收集近似，没有真正二层系统；玻璃是隔墙 + 躲藏带规则 + 玻璃贴图，不是透明实时视线；蜘蛛 AI 是对教程节奏的近似循环，不逐帧复制原作；LEVEL 363 用空房间 + 同层循环近似“无尽”，不是真正无限生成。全部贴图/模型/音效仍为程序原创，没有搬运视频素材。
> - **验证**：`npm test` **83/83**；新增 `scripts/e2e-v126.mjs` 通过（复选框/B 键/持久化、WebGL 碰撞层含墙体/全部传送门/玩家/蜘蛛、Canvas 回退、4 台 CRT 实际拾取、锁定电视墙、Mastermind、蜘蛛躲藏 1.4 秒存活、接缝进入 L363、L363 无物品/任务/怪物/出口）；重写后的 `e2e-v122` 通过（新 LEVEL 188 信息、低理智幻觉/故障层、Canvas 酒店主题）；`e2e-single` 19 章全流程通过（真实搬 4 台 CRT 后解电视墙并胜利）；`e2e-v125`、`e2e-v124`、`e2e-v123`、`e2e-v121`、`e2e-v118`、`e2e-webgl`（复跑 38.7fps）、`e2e-entities-canvas`、`e2e-escape-run`、`e2e-lowspec` 通过。`e2e-webgl` 首次无头软件渲染瞬时 3.5fps 属性能波动，单独复跑通过。未在本轮重跑 `multiplayer`/`save`/`touch`/`killcams`/`public-url` 与整套串联；详见 `docs/VERIFICATION_v1.26.0.md`。
> - **最终构建与上线**：`dist/index.html` **1,267,259 B**，`play.html`/`后室回声_双击即玩.html` 各 **11,964,290 B**；旧 pid 6576（确认 `players:0`）停止，新 pid 21064 在 8787 运行，`saves/` 的 30 个存档保留。公网 <https://desktop-78mme3q.tail8be3c9.ts.net/> 返回 200 且含 `v1.26.0`、`显示碰撞箱`、`LEVEL 363`。
> - **获取新版**：刷新（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.26.0`。开发者模式在档案页的档案面板开启；碰撞箱复选框也在那里，进游戏后按 `B`。
>
> **v1.25.0（2027-01-01）：联机卡顿定位 · 远端插值自适应 · 快照压缩与网络诊断 · 接缝直廊完善**
> - **排查结论（代码层面）**：房主与访客在联机中走的是**完全相同的 RemoteSession / 服务端快照 / 客户端渲染路径**，没有“房主本地模拟”特权。房主通常在这台服务器本机（loopback）或同一局域网，访客要走 Tailscale Funnel/WAN/DERP；因此差异首先来自链路 RTT/抖动和访客设备性能，而不是房主专用逻辑。实测单连接原始快照约 3.3–6.4 KB/次（20Hz 约 68–129 KB/s/客户端），大厅等层级 6 人时服务器下行更明显；访客的远端实体固定 90ms 插值缓冲遇到高 RTT/抖动会反复“卡住→追赶→回弹”。
> - **WebSocket 快照压缩**：服务端启用 `permessage-deflate`（阈值 512B、低 CPU level 1、两端 no-context-takeover）；重复 JSON 快照压到约原始大小四分之一到三分之一。小控制包不压。Node `ws` 实测握手 `extensions=permessage-deflate`；浏览器实测主机/访客均为 `permessage-deflate`。
> - **广播只序列化一次**：`makeTransport.send(null, msg)` 现在对每个房间广播只做一次 `JSON.stringify`，再复用于所有客户端（原来 6 个客户端会做 6 次）；单播仍走 `sendJson`。
> - **远端插值自适应**：每个客户端按自己的 RTT 与反复抖动计算 `recommendedInterpolationDelay(pingMs,jitterMs)`（90–260 ms），只抬高其他玩家与怪物的平滑缓冲，**自己的移动仍是本地即时**。宿主在 loopback 通常接近 90–110 ms；高延迟/抖动访客获得更深的缓冲，避免 90ms 缓冲不足造成的远端卡顿和回弹。`game.setInterpolationDelay()` 会同步更新现有远端玩家与怪物的 `EntityMotion.delayMs`。
> - **网络诊断面板**：右上角网络徽章/悬浮提示及暂停菜单底部现在显示：RTT、往返抖动、远端平滑缓冲、快照频率、最大快照间隔、应用层下行负载（解压后 JSON 字节数）、本地 FPS。**看 RTT/抖动/间隔 vs 本地 FPS 即可区分链路问题与本机渲染问题**。新增 `scripts/e2e-v125.mjs` 双客户端联机实测，验证两端都协商压缩、能读到快照统计、网页面板含 RTT/抖动/快照/FPS，且 `setInterpolationDelay` 会更新远端 motion。
> - **接缝地图完善**：通用隐藏循环候选现在要求接缝点后方有**至少 3 个连续直廊格**（原来 2 格），到达后不会立刻撞墙或遇到急转；Level ! 的两个离道凹槽延长到 4 格，并强制撤离电梯固定在主直廊最东端（避免较长凹槽抢走“最远出口”）。24 种子×23 层的接缝存在性、到达可行走、出口路径长度继续保持通过。
> - **验证**：`npm test` **81/81**（新增自适应缓冲公式测试）；`e2e-v125` 双客户端联机通过（本机实测一局：两端扩展均为 `permessage-deflate`，快照约 18Hz，最大间隔 62–67ms，应用载荷约 58–60KB/s 解压后文本，平滑缓冲分别 111/93ms）；`e2e-v124`、`e2e-v123`、`e2e-v122`、`e2e-v121`、`e2e-multiplayer`、`e2e-save`、`e2e-escape-run`、`e2e-single` 最终构建回归通过。详见 `docs/VERIFICATION_v1.25.0.md`。
> - **获取新版**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.25.0`；联机时打开右上角网络徽章或暂停菜单查看诊断数据。
>
> **v1.24.0（2027-01-01）：全部层级不可见接缝 · 无限地图循环 · 跨层无缝热切换 · 红室提前准备**
> - **纠正 v1.23 的方向**：v1.23 的发光门框/可见门体方案已废弃。v1.24 的接缝没有门框、门面、光晕、音效、提示文字和屏幕撕裂；它们只是一些墙角触发点，走进去时看起来像普通地形的延续。
> - **全部 23 个层级都有隐藏无限循环**：每层都会选出两个朝向相反的墙角/死路作为一对接缝（`seam-loop-a/b`），走进一个会被送到另一个的内侧，并保持原行走方向继续前进。重复进入同一端就会形成“永远跑不到头”的走廊；这是**同层单玩家坐标切换**，不重建场景、不换层、不加载任何东西。Level ! 也加了两个离开跑道的角落凹槽作为隐藏循环，不干扰限时跑酷；画廊沿用既有东西回环。
> - **跨层接缝改为无缝热切换**：Level 0 ↔ 马尼拉、Level 0 → 红室、马尼拉 ↔ 回廊、回廊 ↔ 镜像房仍是隐藏接缝，但进入时客户端走 `enterSeamless()`：不显示层级标题、不弹暂停页、不释放鼠标锁定、不清空按住的 WASD、不重置视角俯仰与体力；`game.loadLevel(message, { seamless: true })` 同步换图并在同一帧继续移动。到达朝向按“对侧角落/目标入口”映射，所以按住 W 跨层后仍沿原方向往前走。
> - **跨层定位对齐**：Level 0 的四个角落与马尼拉四角按对侧配对（例如 NW 接缝抵达马尼拉的 SE 角），保证“走进这个角”与“从那个角继续走”的朝向一致；红室有独立的目标接缝 `red-arrival`，从 Level 0 红角进入后落在朝向一致的位置，不是突然换镜头。
> - **红室与目标层提前准备**：每次进入任一运行层，客户端会在空闲帧逐个预生成目标层地图（固定包含红室 L14、马尼拉 L21、回廊 L22），并预热对应主题贴图，`game.prefetchedMaps` 可检查；实测预生成的红室网格与进入后的实时网格完全一致。**边界**：这消除了接缝帧里的地图生成与贴图解码，但 WebGL 世界对象仍在该帧同步重建，不是 Minecraft 那种常驻双世界/区块流式渲染。
> - **UI/音效**：隐藏接缝不产生 `portal` 事件、toast、传送音或 `is-portal-jump`。普通撤离、谜题、怪物、马尼拉 MEG 文件/即食补给、镜像房 180° 翻转与移动/视角方向反转、红室衰减和死亡回大厅都保留。
> - **其他修正**：设计好的出口（紫晶圣堂北端祭坛、Level ! 东端电梯等）先选出出口再放隐藏接缝，避免接缝把出口挪到偏角；`red-arrival`/`gallery-hub-arrive` 为仅作落点的锚点，触发半径 0.05，不会再次触发。`worldSeed` 随层级消息下发供预取；地图与存档版本不变（`ROOM_SAVE_VERSION=1`）。
> - **验证**：`npm test` **80/80**；新增 `scripts/e2e-v124.mjs` 在 Chromium 中真实按住 W 走入隐藏接缝，验证 L1 同层循环继续前进、Level 0 → 马尼拉跨层时标题/暂停/鼠标锁定/按键/朝向均不打断、红室预生成网格匹配且进入无加载页、接缝模型为 0；`e2e-v123` 等后续回归详见 `docs/VERIFICATION_v1.24.0.md`。
> - **获取新版**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.24.0`。地图上不会再有发光传送门或可见门框。
>
> **v1.23.0（2027-01-01）：沉浸式传送门 · 马尼拉房间 · 单向红室 · 无限回廊与镜像重力**
> - **Level 0 传送门网络**：大厅四个角落各有一扇**深色橡木门**，大厅底部还有一扇**不该存在的红门**；走进门框自动触发传送，不需要按 E。四扇深色门分别通向马尼拉房间四角的回程门，走回来会落在大厅对应角落；红门是单程门。
> - **马尼拉房间（LEVEL 0.2，新特殊层）**：暖黄色安全屋，每局无怪物；生命 +1.2/秒、理智 +2.2/秒缓慢恢复。有可打开的补给箱/柜子：**干粮、面包、曲奇、肉罐头、鱼罐头、蔬菜罐头**捡到即食，立刻恢复生命/理智且不占五个快捷栏；另有 2 份 **M.E.G. 文件**，拾取后暂停并弹出可读文件窗口（收起后点击“继续探索”），同一局读过的文件不会再次刷新。画面与 Canvas 后备均已适配。
> - **阈限回廊（LEVEL 0.3，新特殊层）**：从马尼拉房间深处进入。中央枢纽有三扇门；一条三格宽的长廊两端用成对传送门接成循环，西端把你送到东端、东端把你送回西端，形成“永远跑不到头”的假象；长廊中段有侧门可回枢纽。入口、出口和循环传送都会保留当前生命/电量/背包。
> - **镜像房与重力翻转**：从枢纽的镜像门进入后重力翻转，画面旋转 180°，WASD 移动方向与鼠标 X/Y 视角方向一并反转；从另一个镜像门出来后恢复正常。镜像房同样是隔离区域，只能通过传送门进出。
> - **红室陷阱（改造原 LEVEL 0.1）**：从大厅红门进入后全队被锁在红室；没有物资箱、没有敌对实体，生命每秒 -2.4、理智每秒 -4.2；屏幕叠红色滤镜、红色脉冲与提示条，HUD 显示“死亡才能离开”。全员死亡后不再重载红室，而是在 2.4 秒后回到进入红室前的大厅（满血、新背包）。修复了一个旧问题：单人失败画面现在会真正推进 2.4 秒自动重启计时。
> - **渲染与界面**：WebGL 为每扇门构建带门框、发光门面、光晕的独立 3D 模型（普通门/回程门、红门、回环门、镜像门各有配色与故障/镜面动画）；Canvas 后备使用新像素立牌。传送瞬间叠加短暂屏幕撕裂；HUD/档案页新增 L0.2 马尼拉、L0.3 传送门标签、目标与物品说明。主线仍是 19 章，总数变为 23 个层级（含 L!、L0.1、L0.2、L0.3）。
> - **设计边界**：门是服务端权威的“空间传送门”（坐标/层级切换 + 视觉门框 + 过滤效果），不是实时递归渲染另一半地图的视口；因此不会出现“从门里看见另一个自己背影”的实时镜像。补给与文件为全队共享、按每次进入重建（文件一局一次），没有实现视频里的每玩家独立战利品、箱子保底 3 件和定时刷新。传送门区与安全屋都没有新增谜题。
> - **兼容性**：存档格式仍为版本 1；新增 `megFilesTaken` 与玩家 `gravityFlipped`/`portalCooldown` 字段会随旧存档自动补默认值。旧存档没有 `map.portals` 时按无传送门地图正常运行。
> - **验证**：`npm test` **78/78**；新增 `scripts/e2e-v123.mjs` 在真实 Chromium 中走通 Level 0 五扇门、马尼拉文件/食物、回廊循环与屏幕撕裂、镜像翻转 + 反向 W 移动、侧门回枢纽、返回大厅、红室衰减/死亡自动回大厅，以及 Canvas 后备；`e2e-v122`、`e2e-v121`、`e2e-multiplayer`、`e2e-save`、`e2e-single`（19 章）最终构建回归通过。详见 `docs/VERIFICATION_v1.23.0.md`。
> - **获取新版**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.23.0`；预览页可直接点 `L0.2 马尼拉` / `L0.3 传送门` 查看。
>
> **v1.22.0（2027-01-01）：LEVEL 188「百叶窗」+ 墙上「窗户」实体 + 低理智怪物幻觉与屏幕故障**
> - **新最终章 LEVEL 188「百叶窗」**：紧接 L18 镜中马戏团之后的新主线终章，沿用小房间＋走廊的平面结构，主题换成被百叶窗切碎的金色日光：泛黄壁纸、成排百叶窗、旧地毯与天花板水渍；HUD 显示 `LEVEL 188 / FINALE`，预览页新增 L188 标签。谜题是“百叶窗开合盘”（联动灯阵，lightsout 机制的第六个主题副本）。主线现在是 **19 章**（加 L! 与 L0.1 共 21 个层级）。
> - **墙上的「窗户」实体**：每间房和走廊的墙上共有 5 扇会看人的窗户，窗后贴着苍白的脸、两只异色发光眼睛和藏在百叶窗后的牙齿。它们不会追人，也不巡逻，而是按房间/视线判定：
>   - **直视**：当你面向它且中间没有墙时，理智以 **每秒 3.2 点**被抽走；同时会重置背身计时，并周期性发出百叶窗干涩的响声。
>   - **背身超过 10 秒**：只要还在同一房间里（有视线），背对同一扇窗的时间会持续累计；到 6 秒/9 秒时提示你“快回头”，到 10 秒百叶窗会猛然打开、贴脸秒杀（无论当前生命值多少）。屏幕下方从第 1.2 秒起显示“背后的百叶窗还在等 · 还剩 X 秒”倒计时。
>   - **离开房间**（视线被墙断开）或回头直视会清零计时；被重置后需要重新连续累计 10 秒。死亡演出使用最贴近的窗灵 KillCam（黑色身影、红眼与牙齿），并带窗框背景。
> - **低理智怪物幻觉与故障效果**：
>   - **理智低于 50**：客户端开始出现**仅自己可见**的怪物幻觉——半透明、闪烁的怪物幻影会随机出现在前方 4–10 米的地面上（包括窗户、潜行者、笑魇、派对客、悲尸、猫灵等像素形象），每次持续不到 2 秒；同时叠加扫描线、RGB 错位切片、画面跳动的故障层。
>   - **理智为 0**：故障层提升到最大并持续抖动，怪物幻影持续保持 1–3 个、约每 0.2 秒补充；HUD、网络状态与存档不受幻觉影响（幻觉只在本地渲染，不写入服务器，也不会被队友看到）。
>   - 幻觉只影响观感与控制干扰，不额外扣血；原有“低理智文本/低语幻觉”仍在 25 理智以下触发。HUD 的理智阶段同步改为 **≥50 清醒 / 25–49 动摇 / <25 崩溃**。
>   - 修复了窗外/观战状态误显示幻觉的问题：观察者、死亡或观战时不生成幻影、不显示故障层。
> - **兼容性**：存档格式不变（版本 1），新关卡的 `windowWatch` 计时器随玩家保存；在线恢复/换层时会清空旧的背身计时，避免旧层窗户 id 误伤。旧存档继续可用；L18 通关后会进入 Level 188。
> - **验证**：`npm test` **73 / 73**；新增 `scripts/e2e-v122.mjs`（Level 188 主题/房间/窗户模型；直视扣理智；背身警告、倒计时与 10 秒秒杀；48 理智幻觉与故障层；0 理智持续幻觉与最大故障；Canvas 后备）通过；`e2e-v121.mjs`、`e2e-multiplayer.mjs`、`e2e-save.mjs`、`e2e-single.mjs`（19 章全流程）最终构建回归通过。未重跑整套历史 E2E 与性能基准。详情见 `docs/VERIFICATION_v1.22.0.md`，截图 `docs/screenshots/80-level188-blinds-v122.png` 等。
> - **获取新版**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.22.0`。
>
> **v1.21.0（2027-01-01）：紫晶圣堂 + 五类视频实体 + 怪物压迫感 / Level ! 朝向 / 房主观战修复**
> - **紫晶圣堂（主线 L14）**：按照你给的参考图新增整层紫色哥特式巴西利卡——从侧廊入口进入中殿，两侧是带彩窗的柱廊，中央有耳堂十字，尽头窄圣坛上方是一扇缓慢旋转的巨大玫瑰窗；尖拱横跨中殿，天花板与半空漂着星点，一只半透明的星辉水母在圣坛前浮动，另有紫晶簇、长椅和烛台点缀。主题墙面、彩窗、星图天花板与地面都是程序生成的。谜题是“星辉玫瑰窗”四色灯序（复用 simon 机制，新任务名与终端文案）。WebGL 与 Canvas 后备都支持该主题。
> - **四个新主线章节（L15–L18）**：**藏骨堂**（骨匣密码锁）、**永夜派对厅**（不灭的生日蜡烛滑块）、**凯蒂的玩具屋**（玩具配对盒）、**镜中马戏团**（镜厅错帧）。每层都有独立的主题贴图、照明、道具、地图与新的任务/终端文案。主线由 13 章扩展为 **18 章**（加上 L! 和 L0.1 红室共 20 个层级）。这五章复用现有 13 种谜题中的 5 种，但用新的关卡主题与副本重新包装。
> - **五类视频实体**（全部是原创低模、像素贴图与合成音效，没有新增外部素材）：
>   - **骨盗**：抓到你时从背包抢走一瓶补给（杏仁水/电池/绷带/镇静剂/能量饮料），随后抱着战利品逃进黑暗 5.5 秒；没有抢到也会溜走。
>   - **派对之主**：戴高礼帽的巨大黄色主人，14 米内让派对客追击速度 +28%、巡逻速度 +20%；自身移动偏慢但单次伤害很高。
>   - **扫兴客**：9.5 米内吹熄你的手电并持续吸取理智（每秒 2.4 点），会提示“扫兴客吹熄了你的手电”。
>   - **猫灵 Kitty**：只在没有任何玩家“盯着”它（视线、手电锥形范围与墙体遮挡共同判定）时移动；被看着就停住，移开视线就会快速贴近并扑击。
>   - **小丑**：追击中每约 4.8–7.2 秒闪现到目标 8–16 米外、不在视线内的随机地面坐标，然后继续追击。
>   新实体也出现在旧层的对应主题里：L1 仓库有骨盗、L3 方庭有 Kitty、L4 乐园有小丑、L5 享乐层有派对之主、L12 影院有扫兴客，让老关卡也出现新威胁。
> - **怪物更压迫也更有趣**：① **群体警觉**：任意普通猎人首次发现玩家时，14 米内的其他猎人（潜行者/派对客/剥皮者/菌形巨怪/肢丛/抓挠者/死亡飞蛾/悲尸/骨盗/小丑/派对之主）会获得 2.4 秒的“循声”追击窗口；② **追猎加速**：基础追击速度 ≥4 m/s 的猎人每隔 7.5–10.7 秒获得 1 秒“二次冲刺”（最高 6.25 m/s，略快于玩家冲刺），直线逃跑不再能永远无伤；③ **追击节奏音**：贴身追击的猎人每隔 3.4–6.2 秒再次发出 roar 距离音，首次被锁定会播放新的低频 chaseSting；④ **追猎 UI**：被追时屏幕出现脉动暗红边框与顶部“被追猎 · N 个实体正在靠近”警示，WebGL 环境光和雾气随追击强度闪烁、收紧；⑤ Level ! 仍保持原有 8.6 m/s 的持续追猎与 3 分 20 秒音乐同步。
> - **Level ! 追猎图不再转向**：整张尸潮图锁定在直廊撤离方向（`escapeSpawn.yaw`），只有位置与轻微起伏/侧倾变化；回头看时会看到正朝你追来的图面，不再像纸板一样跟着相机旋转。
> - **房主观战修复**：死亡事件现在由服务端携带权威的 `othersAlive` 标记；客户端同时保留远程玩家网格，作为 HUD 名单短暂为空/过期的回退。房主在仍有存活队友时（包括换层或重连瞬间死亡）一定进入第三人称观战；最后一名存活者仍按原规则等待全灭重启。
> - **验证**：`npm test` **71 / 71**；新增 `scripts/e2e-v121.mjs`（Level ! 追猎图固定朝向、圣堂与四个新章节、五类实体模型、Canvas 圣堂）通过；复跑 `e2e-multiplayer.mjs`（含“队伍列表被清空时房主仍可观战”的回归）、`e2e-single.mjs`（18 章全流程）通过。本轮未重跑整套历史 E2E 与性能基准。详情见 `docs/VERIFICATION_v1.21.0.md`，截图 `docs/screenshots/72-cathedral-nave-v121.png` 等。
> - **获取新版**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.21.0`。
>
> **v1.20.0（2027-01-01）：存档管理与联机体验打磨**
> - **存档管理**：主菜单新增「存档管理」按钮。弹窗列出当前浏览器参与过的联机存档（房间码、关卡、保存时间、游玩中/等待重试、玩家名单）和当前浏览器的单人存档，每条都可以直接「继续」或「删除」。联机存档只对参与者（同一浏览器身份）可见；正在游玩的房间不能删除；暂停或等待重试的存档删除后，服务器内存与磁盘文件一并清除；删除后若它正是「继续联机」指向的房间，该入口也会消失。服务器启动时最多保留最近 **200** 个存档文件，超出按修改时间裁剪。
> - **掉线自动重连**：联机探索中连接断开（包括 12 秒没有收到服务器回包的静默断线）会弹出“正在回到房间……”覆盖层，并以 0.4/0.9/1.6/2.6/4.0/5.5 秒的间隔最多重试 **6 次**，每次连接与等待房间响应各 5 秒超时。服务器或网络恢复后自动回到原角色、原位置和原血量，不必刷新。重连失败会提示并返回主菜单，进度仍保存在服务器，刷新后可点「继续联机」或从「存档管理」进入。大厅、结算界面和主动离开不触发自动重连。同一浏览器在另一个页面继续同一存档时，旧页面会收到提示并断开，不会把房间抢回来。
> - **邀请链接**：联机大厅新增「复制邀请链接」，生成带 `?room=房间码` 的当前站点链接；好友打开后自动填入房间码并加入，不需要手输。离线单文件页面会从已保存的服务器地址推导 http(s) 链接。
> - **全员倒下自动重启**：修复联机房间进入失败阶段后服务器不再推进其模拟的问题；现在有人在线时，全员倒下也会在 2.4 秒后自动重启当前层并全员复活。
> - **主机迁移界面同步**：房主离开后，新主机立即收到“原房主已离开，你现在是房主”的提示；只属于房主的「重启本层」按钮、失败页重试和胜利页再来一局按钮会实时更新，无需刷新。
> - **身份机制评估结论**：本轮明确保持“浏览器本地身份（localStorage 中的 playerKey）”，没有账号系统、云同步或跨设备认领。换电脑、换浏览器或清除站点数据后看不到、也无法认领原来的联机存档；这是当前设计的边界，不是故障。存档文件未加密，仅包含房间与玩家游戏状态；`saves/` 需要持久卷，否则服务器重建后存档会丢失。
> - **验证**：`npm test` **64 / 64**；`scripts/e2e-save.mjs` 覆盖邀请链接自动加入、存档管理弹窗（玩家名单、继续、删除）、服务器重启后两页自动重连、房主转移界面同步、删除挂起存档、单人存档恢复，通过；复跑 `e2e-multiplayer.mjs`、`e2e-single.mjs` 通过。本次只做针对性回归，未重跑整套长耗时 E2E 与性能基准。详情见 `docs/VERIFICATION_v1.20.0.md`，截图 `docs/screenshots/71-save-manager-v120.png`。
> - **获取新版**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.20.0`。
>
> **v1.19.0（2027-01-01）：自动存档与继续游戏（联机完整现场 + 单人本地存档）**
> - **联机自动存档**：服务器把每个正在探索/全队倒下的房间完整写入 `saves/<房间码>.json`：每 2 秒定时保存，拾取、开容器、解谜、开侧门、进入滑梯/掉层等关键事件立即保存，玩家离开/断线时也立即保存。内容包括关卡种子与整张地图、当前层/阶段/计时、每个玩家的位置/朝向/血量/理智/电量/背包、已解谜任务、已开容器与已拿物品、侧门、滑梯、怪物与 AI 状态等。没有玩家在线的房间会暂停模拟，不会在后台继续掉血。
> - **联机继续**：每个浏览器有本地玩家身份。关闭页面、退出房间、断线或重启游戏服务后，刷新页面会看到「继续联机 · 房间 XXXX」；点击即恢复同一房间的完整进度。原角色需在**同一浏览器**（同一站点数据）恢复；换电脑、换浏览器或清除站点数据后无法认领原角色。原房主离线时，第一个恢复的人成为房主，其余玩家恢复后一起继续。
> - **单人自动存档**：单人探索每 3 秒及关键进度事件后保存到浏览器 localStorage；主菜单会出现「继续单人 · L0/L1…」，刷新或重启浏览器后仍可继续。重新点「开始单人探索」会新开一局并覆盖旧的单人存档；通关后自动清除。
> - **验证**：`npm test` **61 / 61**；新增 `scripts/e2e-save.mjs` 通过（单人自动存档→刷新→继续并恢复血量/背包/位置；双人房间自动存档→页面关闭→服务器重启→同浏览器恢复，血量/背包/位置保持；另验证队友离线期间全队换了层，他回来后在新层起点满状态复活并保留背包）；复跑 `e2e-multiplayer.mjs` 通过。本次为控制机器负载只做了针对性回归，没有重跑整套长耗时 E2E 和性能基准。
> - **获取新版**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.19.0`。联机存档文件在 `backrooms-echo/saves/`；清理该目录会删除所有联机存档，不要把它提交或发给别人。
>
> **v1.18.0（2027-01-01）：Level ! 真正追得上 + 单张全实体追猎图 + 红叉房笑魇不脱战 + 重开恢复模型**
> - **Level ! 追击压迫感**：新增“持续追猎者”（`runChaser`）逻辑。初始十只尸潮（潜行者×2、派对客×6、剥皮者×1、肢丛×1）不再靠各自 3.95–5.18 m/s 的基础速度去追 5.8 m/s 的冲刺玩家，而是整段逃跑中始终锁定最近存活玩家，不受视距、视线、理智值和 4.2 秒警戒衰减影响；速度按与目标间距实时调整：落后时加速（上限 8.6 m/s），追近后贴着跑者身后约 6 m。模拟中开始约 9 秒即从 24 m 收紧到约 6.4 m 并整段保持，停步约 1 秒就会被压到攻击距离。真实键盘完整冲刺复测 **205.1–206.3 秒 / 100 HP / 全程 `chased=true`、体力 100**（最终构建为 206.3 秒），仍可通关。
> - **一张全是实体的追猎图**：删掉 v1.13 的 CC0 单只幽灵贴图（`fly.png`、`src/chase-sprite-data.js`、`assets/thirdparty/dark_ghost_fly.png` 均已移除）。Level ! 初始尸潮不再每只显示一个幽灵公告板，而是由**一张 512×320、包含全部 11 类实体、三排共 33 个身影的原创像素图**代表（`src/textures.js` 的 `buildHordeSprite()`，全部由游戏自己的实体美术合成，无新增外部素材）。图以 4.0 m × 2.5 m 的单个公告板跟随尸潮质心、面向相机并带跑动起伏，正好填满 4 m 宽走廊；WebGL 与 Canvas 2D 后备共用同一张贴图数据。红叉房笑魇仍各自显示 3D 笑脸。
> - **红叉房 6 只笑魇不再跑一会就放弃**：根因是旧笑魇 AI 只在视距/16 m 光照范围内更新目标，丢失后 4.2 秒 `alert` 归零便退回 idle。现在红叉门生成的 6 只笑魇同样标记为 `runChaser`，始终锁定最近存活玩家（无视距离与视线），速度落后时加速（上限 8.0 m/s），冲刺时跟在身后约 4–5 m；手电持续直照 1.55 秒仍可把它逼退 18 秒，机制保留。单测与浏览器回归都验证：跑出房间 8–12 秒后 6 只仍全部 chase，停下后约 1 秒逼近到 2 m 内并造成伤害。
> - **重开本层后门/容器模型消失修复**：根因是 Voxel 渲染器只按 `level:seed:theme` 判断是否复用世界；重开同一层时三者都没变，于是沿用上一轮已经把侧门格挖开、跳过门模型的旧世界。现在 `Game.clearLevel()`（重开、全员阵亡自动重启、重进、预览）都会强制使缓存世界失效并重建，侧门、物资容器、怪物分组全部从新关卡状态重建。浏览器回归：打开红叉门后重开 Level !，8 扇侧门模型全部恢复（包括刚开过的那扇）、红叉门重新封闭、旧笑魇巢清空、再开门又生成 6 只；Level 0 把抽屉拿空后重开，抽屉恢复关闭、物品回归、可再次打开拾取。
> - **踩空掉层调整**：同一局游戏（同一房间的一次开局）里掉进 Level ! 最多 **2 次**；达到 2 次后，每次踩空尝试的成功率从 **1.8% 降到 0.1%**，且这 0.1% 一旦命中一定进入 **L0.1 红室**，不会再进入 Level !。在特殊层内部不会连续触发掉层。重开本层不会重置这个次数；房主在大厅重新开局（或通关后再开一局）会重新获得 2 次 Level ! 额度。
> - **验证**：`npm test` **58 / 58**（含新增“掉层最多 2 次 Level !、之后 0.1% 且只进 L0.1”回归）；全部 12 项 E2E 通过（WebGL、离线单文件、单人全流程、双人联机、客人入口、KillCam、低配 Canvas、Level ! 真实冲刺、v1.18 回归、Canvas 实体、触屏、离线文件连自定义服务器）；真实键盘冲刺 **205.1–206.3 秒 / 100 HP**，低配 Canvas 晚期层最终构建实测 **25.2–31.2 fps**（阈值 15）。双人联机首次尝试被“随机踩空掉进 Level !”打断、客人入口首次测试端口被系统占用，均为重跑通过；掉落调整后的最终构建已重跑全部回归；详见 `docs/VERIFICATION_v1.18.0.md`，日志在 `docs/verification/*-v1.18.0.log`，截图 `docs/screenshots/67-levelbang-horde-v118.png`、`docs/screenshots/68-horde-picture-v118.png`、`docs/screenshots/69-restart-regression-v118.png`、`docs/screenshots/70-canvas-horde-v118.png`。
> - **获取新版**：刷新页面（Ctrl+F5）后主菜单档案卡显示 `PROTOTYPE v1.18.0`。公网地址仍为 <https://desktop-78mme3q.tail8be3c9.ts.net/>。
>
> **v1.17.0（2027-01-01）：更大的地图 + 观战修复 + Level ! 桌面音乐 + 家具内搜刮**
> - **地图扩容**：常规关卡边长增加 8–10 格（32–40 m），面积约为原来的 1.8–2.1 倍；L0 为 35×35（140×140 m），L2 / L8 / L9 / L11 / L13 为 39×39，红室为 37×37。候机厅、午夜影院、晨雾温室和白夜医院的固定布局已按新尺寸重排，填满新增区域；maze / 停车场 / 方庭等本来就随尺寸生成的布局自动扩展。
> - **观战修复**：第三人称观察相机现在逐段检查通道宽度和墙壁视线，墙后/地图外的机位会被拉近；所有机位都被挡时退回队友自身位置，不再穿墙或飘出地图。牺牲玩家进入观战后会隐藏冻结的理智面板、清除幻觉叠层，并停止低理智音频脉冲（旧逻辑把死者的 0 理智传给了环境混音，才导致观战仍有幻觉）。相机求解抽到 `shared/spectator.js`，新增 3 组单测覆盖边界、走廊正常第三人称与多地图多角度。
> - **Level ! 音乐与长度**：音乐改为用户桌面提供的 `Level!音乐.mp3`（320 kbps、3 分 20 秒），字节一致的副本为 `assets/level-bang.mp3`。线上网页把它作为**按需加载的独立缓存资源**，只有进入 Level ! 才下载 8 MB 曲目；离线单文件 `play.html` / `后室回声_双击即玩.html` 仍内嵌完整曲目以便断网游玩。进入 Level ! 播放，离开/暂停即暂停，游戏静音按钮同样作用于音乐，旧的合成警报仅在曲目加载失败时兜底。Level ! 走廊由 37 格扩至 **300 格（约 1,164 m）**，有 8 扇侧门、54 个推床/药车障碍和 36 块 EXIT 灯牌；按 5.8 m/s 冲刺理论约 **200.7 秒**，与 200.5 秒曲目一致。整段追逐保持肾上腺素，避免追兵暂时落后超过 28 m 时体力被关掉而掉速。真实浏览器按键冲刺实测 **204.8–211.2 秒 / 100 HP**（受机器后台负载略有浮动），音乐播完后循环等待到电梯，离开层级即停。
> - **物品不再浮空**：所有补给现在放在墙边的抽屉柜、金属储物柜、木质储物柜、医药柜或补给箱中，主题不同家具不同。靠近按 E 先拉开抽屉/打开柜门/掀起箱盖（有开合动画和木/金属声），约 0.36 秒后自动拾取；中途离开范围则保持打开，回来再按 E 拾取。服务器校验距离和“容器必须先打开”，`containerOpen` 事件与快照会同步给联机队友；取走物品后家具保留为打开的空柜。WebGL 与 Canvas 2D 后备都用容器模型/像素图，不再绘制悬浮旋转的物品。
> - **性能与体积**：地图面积增加后场景几何量也增加了，本机 WebGL 均衡档 L0 实测约 45.9 fps（215 draw calls、325,484 triangles），后期五层中位 39.5–45.9 fps；弱显卡可按 `V` 或画质按钮切低配。Canvas 2D 后备的内部像素预算下调为低配 28k / 均衡 42k / 清晰 76k（WebGL 不受影响），避免扩大地图后软件光栅掉帧。线上服务器版 `dist/index.html` **约 1.15 MB**，Level ! 的 8 MB MP3 独立缓存、按需加载；只有离线单文件 `play.html` / `后室回声_双击即玩.html` 为了断网可玩而内嵌曲目，约 **11.9 MB**。无需额外下载或填写音频地址。
> - **验证**：`npm test` **52 / 52**；E2E 的 10 项功能/流程测试（WebGL、离线单文件、单人全流程、双人联机、客人入口、KillCam、Level ! 真实冲刺、Canvas Level ! 实体、触屏、离线文件连自定义服务器）均通过。`e2e-lowspec` 的移动、手电、抽屉拾取、质量切换、无 WebGL 启动也通过，只有它在 4× CPU 降速下的**绝对 Canvas 帧率下限**会受本机后台负载影响：空闲时 L9–L13 为 19–27 fps，本机同时运行其他重负载程序时曾降到 L9 13.7 / L10 11.0 fps（门槛 15）；已把 Canvas 后备像素预算下调为 28k/42k/76k，详见 `docs/VERIFICATION_v1.17.0.md` 第 7.2 节，WebGL 主路径不受影响。新增覆盖：全 300 格 Level ! 服务端 206 秒冲刺模拟、真实浏览器 204.8–211.2 秒冲刺与音乐元数据/路由/退出检查、抽屉开合与自动拾取、双人联机中“墙边队友”的观战机位与 6.8 秒低理智音频脉冲计数、隐藏理智面板检查。截图：`docs/screenshots/65-container-search-v117.png`、`docs/screenshots/66-levelbang-start-v117.png`；详情见 `docs/VERIFICATION_v1.17.0.md`。
> - **获取新版**：刷新页面（Ctrl+F5）后主菜单档案卡显示 `PROTOTYPE v1.17.0`。公网地址仍为 <https://desktop-78mme3q.tail8be3c9.ts.net/>。
>
> **v1.16.0（2027-01-01）：实体突脸击杀演出 + 4 个新实体**
> - **11 类实体专属突脸击杀**：被实体致命击杀时，先播放约 1.85 秒的第一人称“突脸”演出，再显示原有的死亡 / 观战 / 团灭界面。已覆盖潜行者、笑魇、剥皮者、派对客、无面者、菌形巨怪、肢丛，以及新实体窗灵、抓挠者、死亡飞蛾、悲尸。每类都有独立轮廓、颜色、动作节奏、血溅/扫描线/震屏和专属合成击杀音；`prefers-reduced-motion` 会降低震屏和白闪。全部由 `src/kill-cam.js` 程序化绘制，不使用参考视频的帧或音频。
> - **4 个新可玩实体**：**窗灵**（红眼黑影，埋伏型；L2 泳池、L12 影院）、**抓挠者**（高速多足猎手；L1 仓库、L8 商厦）、**死亡飞蛾**（半空振翅、被手电光吸引；L3 方庭、L10 温室）、**悲尸**（缓慢但重击；L6 办公层、L13 医院）。均有 WebGL 原创 3D 模型、Canvas 像素后备、AI 档案与专属 `entityCue` 音效；Level ! 的 11 只追击者与红室实体数量保持不变。
> - **UX / 信息**：实体档案、关卡档案的威胁列表与操作指南已更新；死亡演出期间屏幕可点击穿透，不会卡住“离开房间/重新探索”；实测真致命事件会先触发 KillCam，再回到正常死亡/观战流程。预览拼图：`docs/screenshots/63-killcam-roster.png`、`docs/screenshots/64-new-entities-v116.png`。
> - **验证**：`npm test` **44 / 44**；`npm run test:e2e` **11 / 11 全过**（新增 `scripts/e2e-killcams.mjs`：11 类预览均有有效画面，并走真实 LocalSession 死亡事件触发抓挠者 KillCam）；详情见 `docs/VERIFICATION_v1.16.0.md`。
> - **范围说明**：参考视频是 21 分 47 秒、约 242 段的合集，其中还有环境死亡、过场与更多 Boss / 变体（骨盗、派对之主、扫兴客、Kitty、小丑等）。本轮先加入了 4 个具有独立行为的实体与 11 类击杀演出，没有把原游戏全部素材搬入；后续可以按同一套 `KillCam` + 实体注册方式继续扩展。
> - **获取新版**：刷新页面（Ctrl+F5）后主菜单档案卡显示 `PROTOTYPE v1.16.0`。公网地址仍为 <https://desktop-78mme3q.tail8be3c9.ts.net/>。
>
> **v1.15.0（2027-01-01）：联机平滑同步 + 延迟诊断（本轮）**
> - **卡顿根因与修复**：服务端动态快照从 **10Hz 提到 20Hz**；客户端上报自身位置从约 13Hz 提到 **20Hz**；新增 `src/net-smoothing.js` 的 **90ms 插值缓冲** + 最多 120ms 外推 + 瞬时传送/重生立即对齐 + yaw 环绕最短路插值，远端玩家和怪物不再逐包跳动。服务器 tick 改为按真实时间间隔步进，避免 `setInterval` 计时漂移；客户端发送缓冲区超过 96 KiB 时跳过旧的周期快照，防止延迟滚雪球。
> - **新增联机诊断**：联机大厅/游戏中右上角显示「联网 xx ms」（绿 ≤80ms、黄 ≤160ms、红更高；无 pong 超 6.5 秒显示「网络波动」）；暂停面板显示「网络：xx ms · 同步 20Hz · 平滑 90ms」。每 2 秒通过 `ping/pong` 测量并做 RTT 平滑。
> - **验证**：`npm test` **43 / 43**；`npm run test:e2e` **10 / 10 全过**（WebGL L0 **43.5 fps**、双人联机、客人 Pointer Lock 兜底、低配 Canvas、Level !、Canvas 实体、触屏、离线单文件联机）；真实公网 `E2E_PUBLIC_LIVE_OK`（房间码 `3WQ4`，2 人进入 L0）。日志：`docs/verification/*-v1.15.0.log`；详细报告：`docs/VERIFICATION_v1.15.0.md`。
> - **操作提示**：页面刷新（Ctrl+F5）后主菜单档案卡显示 `PROTOTYPE v1.15.0` 即已更新；旧页面不会自动热更新。联机卡顿时先看右上角延迟；弱显卡可按 `V` 切到低配。访客仍须用 Edge/Chrome 直接打开链接，不要用微信内置浏览器。
>
> **v1.14.1（2027-01-01）：修复“房主已开始，客人却一直停在『点击下方按钮，开始探索。』”**
> - **客人端按钮泄露修复**：`.btn { display: inline-flex }` 覆盖了 `hidden` 属性，导致非房主也看到「重启本层（仅房主）」；客人点击该按钮不会开始游戏。新增全局 `[hidden]` 规则，非房主彻底隐藏该按钮。
> - **进入不再依赖鼠标锁定成功**：`进入探索 / 继续探索` 仍会请求 Pointer Lock；若浏览器拒绝（`NotAllowedError/SecurityError`）、触发 `pointerlockerror` 或请求超过 550ms 仍未完成，客户端会**自动进入游戏**并切换为**拖拽视角**：按住鼠标左键拖动观察四周，WASD 移动，Esc 暂停；每次继续探索会再次尝试锁定鼠标，锁定成功后自动恢复 FPS 视角。顶部会显示黄框提示条，并弹出说明。
> - **回归测试**：新增 `scripts/e2e-guest-entry.mjs`（`npm run test:e2e:guest-entry`）：客人看不到房主按钮；Pointer Lock 被明确拒绝、以及请求一直挂起两条路径都能进入；拖拽确实改变视角；Esc 可在拖拽模式下暂停并再次继续。
> - **拿到新版本**：固定公网地址不变，刷新页面（Ctrl+F5）即加载 v1.14.1；主菜单右侧档案卡会显示 `PROTOTYPE v1.14.1`。**旧房间已开始后服务器不允许中途加入**，请房主退回主菜单后重新创建房间，把新房间码发给朋友，朋友刷新后加入。详细记录见 `docs/VERIFICATION_v1.14.1.md`。
>
> **v1.14.0：真正的公网联机方式（自定义公网服务器 + Docker/Render/Railway + 临时隧道脚本）**：
> - **可配置公网服务器地址**：主菜单新增「联机服务器」折叠面板（`#server-config`）：填入 `https://你的域名`、`wss://host/ws` 或 `host:port`，点「保存并检测」会规范化成 `/ws` 地址保存到 `localStorage['backrooms.publicServerUrl.v1']` 并请求 `/api/health` 显示房间/在线数；也支持 `?server=https://…` 自动设置；恢复默认清除。离线单文件 HTML 与好友**填同一个公网地址**就能用房间码联机；若直接打开你部署的 `https://…` 页面，则同源自动 `wss://<host>/ws`，无需填写。实现：`src/net.js` 的 `normalizeServerUrl / getStoredServerUrl / saveServerUrl / getWebSocketUrl / getHttpHealthUrl`、`src/main.js` 的 `setupPublicServerUI`；`/api/health` 返回 `Access-Control-Allow-Origin: *` 以便单文件跨源健康检测。
> - **服务器已为公网部署准备好**：`server/app.js` 原本就监听 `process.env.PORT || 8787` 与 `HOST || 0.0.0.0`，静态托管 `dist/` 并挂 `/ws`。新增 **`Dockerfile`**（Node 22 → npm ci → vite build + 单文件 → prune → 运行 server，健康检查 `/api/health`）、**`.dockerignore`**、**`render.yaml`**（Render Blueprint，免费层）、**`railway.json`**；部署后得到 `https://你的服务`，浏览器自动使用 `wss://`。
> - **临时公网隧道**：新增 `npm run public`（`scripts/public-host.mjs`）：本机没有运行服务则启动 `server/index.js`，再启动 `cloudflared tunnel --url http://127.0.0.1:8787` 并解析打印 `https://xxx.trycloudflare.com`；把该地址+房间码发给好友即可异地加入（电脑和窗口需保持开启；URL 每次都会变；需要安装 cloudflared，脚本会提示）。适合即时试玩，不保证常驻。
> - **部署文档**：新增 `docs/DEPLOY_PUBLIC.md`（Render Blueprint / Railway / 自建 VPS + Nginx/Caddy 反代 `/ws` 与 `/api/health` / 本地 cloudflared 临时隧道 / 单文件服务器地址填写方式 / 免费平台休眠丢房间等限制）。
> - **验证**：`npm test` **36 / 36**（新增 `tests/public-server.test.js` 规范化用例）；新增 `scripts/e2e-public-url.mjs`：用 `file://` 打开单文件 HTML，通过 `?server=ws://127.0.0.1:端口/ws` 连接、跨源 `/api/health` 成功、两个独立浏览器上下文用房间码创建/加入 2 人房间，**通过**（细节见 `docs/VERIFICATION_v1.14.0.md`）。**未能在本环境验证真实公网 URL**：GitHub 下载 cloudflared 只有约 25 KB/s，150 秒仅下到 3.7 MB/53 MB 后超时；localtunnel 试跑一分钟无输出已终止。没有部署到 Render/Railway（需要你的账号/GitHub），也没有购买或持有任何公网域名；不要把“本地自定义地址测试通过”误当成“已有公网服务器”。
> - **联机限制未变**：房间仍是单进程内存状态、无账号/聊天/限速，免费实例休眠或重启会丢房间；公网服务器需要你按 `docs/DEPLOY_PUBLIC.md` 一键部署或使用临时隧道。好友只拿单文件 HTML 时仍需填同一个公网服务器地址；直接发公网页面链接最省事。
>
> **v1.13.2：新增 L0.1 红室 + 特殊层级移出主线 + 走路掉地板 + 房主重启本层**：
> - **L0.1 红室**（新等级 `LEVELS[14]`）：暗红霉墙、暗房红灯、幽暗角落的**蘑菇簇 / 霉斑菌落 / 暗房灯**；与 L1 仓库同型的 27×27 迷宫、**无谜题、无任务、无敌对实体**，生存等级 3、环境“死区”、**无路可逃**（走到出口只会提示“无路可逃”，永远锁定；无出口可撤离）。主题 `redroom`：`textures.js` 的 `THEME_LOOKS.redroom` / `surfaceBuilders.redroom` / `THEME_PROPS.redroom`，`voxel3d.js` 的 `LOOKS.redroom` 和 `buildMushroomClusterModel / buildMoldColonyModel / buildDarkroomLampModel`；`Game._prepareWorldExtras` 为红室放 18 处主题布景并优先摆在墙角/死路。实拍 `61-red-room-explore.png`、`62-red-room-mushrooms.png`。入口：开发者面板的 **L0.1 红室** tab。
> - **主线移出 L! 与红室**：`LEVELS[7].special=true`（显示 L!），红室 `special=true`；`MAIN_LEVELS` 只含 13 章（0–6 后直接 8–13），13 种谜题与最终胜利按这 13 层结算。暂停/开发者模式下仍可单独进入 L! 与红室；主线通关不再经过它们。特殊层出口/撞墙会返回掉落前的主层（`Room.returnMainLevel`）；从开发菜单直接开的 L! 返回随机主层；红室没有可用出口。滑梯随机转层只选主线层。
> - **走路掉进危险层**：非特殊层中真实移动每 0.45 s 上报 `fall`；服务器 4 s 冷却、**1.8% 成功率**，成功后全队一起被随机传送到 `L! 或红室`（`_triggerFall / _enterSpecialLevel`）。在特殊层里不会再次触发。HUD event + 全队 toast + 记忆当前主层。（v1.18 起：同一局最多 2 次经踩空进入 Level !，之后概率降为 0.1% 且只进 L0.1 红室，见顶部 v1.18.0。）
> - **房主「重启本层」按钮**：暂停面板新增 `重启本层`（联机仅房主可见/可用）。`{t:'restartLevel'}` → `_loadLevel(true)`，**层级不变**（L1 重启还是 L1，红室重启仍是红室），全员复活、HP/理智/电量回满、背包清空、关卡物资与实体全部按地图刷新（滑梯仍遵循一次性）；非房主被拒。保留原先“全员阵亡 2.4 s 自动重启当前层”和房主失败页重试。
> - **最终验证**：`npm test` **35 / 35**（新增主线跳过特殊层/开发直开、红室无出口无实体、走路掉落全队进危险层、L! 出口回原主层、房主重启本层五组测试）；`npm run test:e2e` **8 套全过**；单人流改走新主线 13 层真实解谜到 victory；Level ! 真实冲刺 **22.7 s / 100 HP**。构建 JS 957.25 kB（gzip 275.6 kB），单文件 HTML 1056.6 kB；WebGL L0 34.9 fps，L9–L13 中位 32.3/36.3/37.7/41.1/44.2 fps；Canvas 备份 L9–L13 25.4/29.5/24.5/21.5/25.2 fps。证据：`docs/verification/*-v1.13.2.*`、`docs/VERIFICATION_v1.13.2.md`。
> - **注意**：红室没有常驻字幕/任务，离开只能靠低概率撞墙/地板或房主重启（重启仍留在红室）/退出重进；若红室需要一条可预期的逃生路，请再告诉我想加什么。红室装饰在 Canvas 后备仍是树/草垛/垃圾桶的旧像素别名。
>
> **v1.13.1：Level ! 真·单格医院直廊 + 实体撤离门/电梯/管道 + 压迫感警报**：
> - **不再是三车道“大厅”**：L7 `mapSize` 37，走廊只有 **1 格宽（4 m）**、约 140 m 长，从第 7 格 +24 m 处面朝东；原来横排的三条车道和封两道式的“路障”已删除。两侧有 4 扇侧门（每种子 1 扇红叉门 → 打开后 6 只笑魇）、尽头一部真实电梯、吊顶红色 **EXIT** 灯牌、沿走廊摆放的**推床 / 平车 / 药车**（`map.escapeObstacles`：世界坐标矩形碰撞，每件贴一侧停下、留约 2 m 可挤过去，不再用整格墙块挡路）。`Game._walkableAt` 同时检查地图网格与这些障碍矩形；`_buildEscapeDressing` 建出 3D 推床/药车与 EXIT 灯。
> - **警报更有压迫感**：`AudioEngine.setAlarm` 改为每 1.35 s 的“医院旋转警报”：两音 Saw/Square 大音量上下扫频 + 低频 Saw 抖动 + 46 Hz 次低频 + 两路高频/中频噪声，交替升/降调；`#alarm-layer` 红色暗角与扫条纹以 1.35 s 步进呼吸；`LOOKS.run` 调暗（雾 0x230305 / 密度 .028 / 半球光 .62 / 曝光 .92）。参考后室 Level ! 的公开设定（长直医院走廊、红色 EXIT 灯、持续大声紧急警报、隔段出现门）：[Level ! 中文资料（Bilibili 专栏）](https://www.bilibili.com/opus/661915685117493305)、[Level ! - 后室沙盒 Mini](https://brsandbox-mini.wikidot.com/collab:level-exclamation)、[Level ! - Backrooms Wiki 存档](http://web.archive.org/web/20221206232031/https:/backrooms.fandom.com/wiki/Level_!)。这是对公开文字设定的还原，不是逐帧复刻某款游戏。
> - **撤离点是往场景里的实物**：新增 `LEVELS[].exitKind`（`EXIT_KINDS`）与 `game.door.kind`；Voxel `_buildExitProp` 建三种模型：`elevator`（L6 办公、L7 Level !、L8 商厦、L13 医院：钢框双开滑动电梯门 + 红/绿楼层指示灯 + 呼梯盒 + EXIT 牌，通电后门向两侧滑开）、`pipe`（L2 泳池：大型圆形排水管口 + 法兰螺栓 + 活门亮绿）、`door`（其余层：钢框红门 + 把手 + EXIT 牌）。HUD/交互提示按类型显示「进入撤离电梯 / 钻入排水管道 / 推开撤离门」，依然只在实际走到该出口附近按 E 才触发，不是“到任意墙按 E”。截图：`57-level7-elevator.png`、`58-exit-pool-pipe.png`、`59-exit-office-elevator.png`、`60-exit-courtyard-door.png`。
> - **Level ! 实测**：真实按住 Shift 绕过 8 个推床/药车障碍的路线，**22.3 秒 / 100 HP** 到达电梯并进入 L8；站立必死不变；开局声纹仍是 10 条；e2e-escape-run 的路点已更新为绕障路径。重点验证：`npm test` 30/30、`e2e-escape-run` 通过、`e2e-webgl` 与完整八套回归见 `docs/verification/e2e-v1.13.1.log`。
>
> **v1.13.0 玩法扩展：快捷键 / 理智重做 / Level ! 改版 / 多人观战与滑梯**：
> - **可自定义快捷键**：快捷道具默认改为 **1 杏仁水 / 2 电池 / 3 绷带 / 4 镇静剂 / 5 能量饮料**；暂停菜单「快捷键」可改绑 8 项动作（五种道具、手电 F、互动 E、雷达 M），冲突键互换，Esc 取消，保存到 `localStorage['backrooms.keybinds.v1']`，并可一键恢复默认。HUD 键帽与互动提示同步更新。
> - **理智重做**：移除低理智暗中扣血。HUD 显示「清醒 ≥60 / 动摇 25–59 / 崩溃 <25」；崩溃时每 7–11 秒触发一次只发给本人的 `hallucination`（三种文字 + 全屏闪烁 + 合成低语/错步声，不造成伤害）。无威胁时理智恢复 0.6/s，手电开启时 1.15/s；杏仁水 / 镇静剂恢复不变。
> - **Level ! 直线长廊**：取消 U 形回廊，改为 29×29 地图里的三格宽东西向长直道（(1,1) 经 L 形支路接入；玩家仍在第 7 格中道 +24 m 起跑）。x=10/14/18/22/26 处随机封住 2 条车道留 1 条绕行；左右各有 2 扇侧门（共 4 扇），打开前为实心门格。每种子随机一扇画着发光红 X；推开后房间内出现 **6 只笑魇**（普通侧门为空储物室）。Level ! 进行中循环播放两音合成**警笛**，暂停/离层即停。
> - **追击贴图**：Level ! 的非笑魇追击者（潜行者/派对客/剥皮者/肢丛）统一改为四帧 CC0 像素幽灵 `fly.png` 公告板（`src/voxel3d.js` 的 `buildChaseBillboardModel` / `animateChaseBillboard`；内嵌 `src/chase-sprite-data.js`）；笑魇保留 3D 笑脸用于红叉门房间。来源 **Animated Creepy Ghost Sprite by ZaninDevelopers, OpenGameArt, CC0 1.0**：<https://opengameart.org/content/animated-creepy-ghost-sprite>，详见 `docs/THIRD_PARTY_ASSETS.md` 与原始文件 `assets/thirdparty/dark_ghost_fly.png`。截图：`54-level7-chase-sprites.png`、`55-level7-xdoor-closed.png`、`56-level7-xdoor-smilers.png`。**（v1.18 已移除该单只幽灵贴图及其资产，Level ! 改为一张全实体追猎图；见顶部 v1.18.0。）**
> - **多人机制**：① 联机阵亡且仍有活队友时自动进入**第三人称观战**（`#spectator-bar`，顶部显示观战对象；**Tab** 或点「切换视角」切换活着的队友；dead 结算页只在本局已无活人时出现）。② **全员阵亡**保留 failed 提示，但 2.4 秒后自动重启**当前层级**（level 不变；例：L1 重启 L1），不再是只能从头。③ **撞墙过层**：持续顶墙 ≥0.9 s 后客户端发 `phase`，服务端要求贴墙且每 3.2 s 最多一次、成功率 **2.5%**；成功进入下一层。④ 过层入口（撤离门 / 撞墙 / 滑梯）在 level 消息带 `entry`，雷达画金色菱形「切入点」；其他玩家在进入下一层时自动切入过层者 1.9 秒的第三人称视角再恢复。**设计取舍**：Room 仍是全队同层推进（未做队友留在旧层的分叉状态）。
> - **滑梯**：每局第一次进入 **L1 仓库或 L2 泳池** 时随机放置 3 个滑梯（3D 塔楼+斜梯+光晕；雷达上彩点编号 1–3），本局只刷新一次。走到旁边按 E 投票；**必须所有活人投同一个**才结算。刷新时随机 1 个滑梯是陷阱：全票选中陷阱 → 处决所有活人并自动重开当前层；选其他滑梯 → 全队随机传送到另一层（≠当前层），滑梯清空并不再刷新。默认 `slidesUsed` 由房间开始/通关后新一局重置；团灭重开或离层不清除（仍是一次性）。
> - **撤离点**：任务通关流程照旧；解锁后的出口提示统一为「进入撤离门 / 下一层电梯」，Level ! 尽头为门。
> - **最终验证（v1.13.0）**：`npm test` **30 / 30**（新增直道+侧门+6笑魇、理智幻觉不扣血、团灭重开当前层、滑梯全票/陷阱/传送/不重生、撞墙概率与冷却五组测试）；`npm run test:e2e` **8 套全过**；双人 e2e 实测“房主阵亡→客人观战→复活”。Level ! 真实冲刺 **18.6 秒 / 100 HP**、开局声纹不变；单文件 HTML **1044.1 kB**。WebGL 1440×900 均衡 L0 **39.2 fps**、L9–L13 中位 **40.8 / 38.8 / 35.8 / 37.4 / 38.7 fps**；Canvas 4× 降速 L9–L13 **19.7 / 29.9 / 20.0 / 30.2 / 24.5 fps**。原始证据：`docs/verification/*-v1.13.0.*`、`docs/VERIFICATION_v1.13.0.md`。
> - **已知边界**：分玩家层级未实现（全队同层 + 1.9 s 过层切入观战）；Canvas 后备没有新的红叉门板 / 3D 笑魇房间 / 滑梯模型；自定义快捷键面板、滑梯 UI 投票和 Tab 切换尚未纳入自动化 e2e；未做真人听感评价。详见 `docs/VERIFICATION_v1.13.0.md` 第 3 节。
>
> **v1.12.2 二次复核整改 + 后期五层地图重做**：
> - **温室屋顶几何修正**：`_addGreenhouseExtras` 不再把肋梁水平挂起、把玻璃板竖成 Y–Z 面。现在每块玻璃板用 `makeBasis(slopeVector, Z轴, 法线)` 放进真实的檐口→屋脊斜面，两根坡向肋梁（`rotation.z = atan2(rise, ∓halfX)`）与屋脊梁沿 Z 贯通，形成闭合双坡玻璃顶；`_buildSky` 保存 `sunBlock` / `halo`，`_applyEnvironment` 在 greenhouse 下隐藏方形太阳、粉色光晕与三只粉彩光环，不再混入旧方庭的梦核布景（`docs/screenshots/40-greenhouse.png`、`50-task-seedbed.png` 已重拍）。 
> - **README / 交付说明同步**：逻辑测试数改为最终 **25 项**；技术架构段说明五台新终端使用专用 `buildTaskModel` / `buildTaskSprite` 分支，不再称它们为旧 alias；Level ! 截图说明改成“从真实出生点（第 7 格）回望，10 只追击者在约 24 m 外；另有 1 只笑魇在前方拐角埋伏”，`38-level7-horde.png` 已按真实出生点（`start.x + 24`）冻结尸潮重拍，`26-level-bang.png` 是朝出口方向的真实开局画面。
> - **五台终端提示不再重复名称**：`TASK_INFO` 的 `verb` 改为“查看保险丝配平 / 查看花圃数织 / 查看登机口译码 / 查看放映机校片 / 查看配药量杯”，与 `name` 组合后不再出现“查看应急保险丝盘 应急保险丝盘”；新增单测 `task terminal prompts do not repeat the terminal name` 遍历全部 TASK_INFO；`49–53` 截图重拍。
> - **L9–L13 地图改成五套不同楼板结构**（用户追加要求）：`shared/mapgen.js` 新增 `carveParking / carveGreenhouse / carveAirport / carveCinema / carveWard` 与 `config.layout`。L9 是大平层 + 柱岛 + 宽车道；L10 是十字通廊 + 成组花圃种植岛；L11 是 2 格宽环形候机廊 + 中央服务核 + 四周 12 个登机口休息室 + 值机支路；L12 是十字门厅 + 四角 6×6 放映厅与放映员短廊；L13 是三条东西向病房走廊 + 南北员工脊廊 + 三列病房隔间与左侧治疗室。旧的 0–8 层保留原迷宫 / 开敞庭院结构；新增单测 `the five late-wing levels use genuinely different floor-plan families` 验证布局族与地板密度特征。
> - **性能基线覆盖 L9–L13**：`e2e-webgl.mjs` 与 `e2e-lowspec.mjs` 在 L0 测试之后，用开发者模式依次进入 L9–L13 测速（WebGL：预热后三个 900 ms 窗口取中位数；Canvas：三个 850 ms 窗口取中位数，均 4× CPU 降速）。最终一轮 WebGL 中位 fps：**L9 36.6 / L10 29.9 / L11 31.4 / L12 38.5 / L13 33.0**（L0 35.4）；Canvas 中位 fps：**L9 24.1 / L10 29.2 / L11 18.8 / L12 25.4 / L13 18.6**。每次都记录 draw calls 与 triangles 到 `docs/verification/*-perf-v1.12.2.json`。首轮测试曾捕获 L13 单次 4.2 fps 的启动抖动；随后诊断重测为 36.7 fps、3 次采样均 34.5–36.7，改用预热 + 三窗口中位数后稳定通过。 
> - **最终验证**：`npm test` **25 / 25**；8 套 e2e 全过；真实 Level ! 冲刺 **19.2 秒 / 84 HP / 开局声纹 {hound:2, partygoer:6, skinstealer:1, clump:1}**；WebGL 全量 L0 35.4 fps / 239 calls / 177k tris；Canvas 均衡 25.1 fps、低配 29.4 fps；生产 JS 873 kB（gzip 247 kB），单文件 HTML **969.7 kB**。证据保存在 `docs/verification/*-v1.12.2.*` 与 `docs/VERIFICATION_v1.12.2.md`。
>
> **v1.12.1 复核整改：真正独立的五套主题 + 可达的实体声纹 + 可验证交付**：
> - **五层主题不再是换色**：`parking / greenhouse / airport / cinema / ward` 不再指向旧 `surfaceBuilders` 或旧 `THEME_PROPS`。每套有 4 种独立 16×16 墙面（停车场：车漆墙、**P 车位牌**、警示带、导向箭头；温室：玻璃格、藤蔓、种植槽、叶片；机场：金属板、舷窗、**航班显示牌**、登机箭头；影院：红丝绒褶、原创建海报、壁灯、深红墙；医院：瓷砖、病房门、**十字标牌**、隔帘），以及独立地板 / 天花板（停车场的沥青车位线、机场蓝金导引地砖、影院星纹地毯、医院导诊线等）。`THEME_PROPS` 改为 20 个新地标模型：停车场有停放的车、路锥、轮胎堆、路障；温室有种植床、花车、浇水壶、修剪树；机场有联排候机椅、航班牌、行李车、隔离带；影院有丝绒座椅、胶片推车、爆米花车、海报架；医院有病床、输液架、隔帘、药车。温室另加专属 `_addGreenhouseExtras`：玻璃房钢架、双坡玻璃顶与肋梁、抬高花圃、花丛与薄雾，不再复用旧泳池 / 立柱。
> - **五个任务装置不再套旧模型**：`buildTaskModel` 新增专用 `ampbox`（保险丝与电表配电箱）、`seedbed`（4×4 滴灌盘与储水箱）、`gate`（航班屏幕 + 闸机柱）、`projector`（双胶片盘与镜头）、`infusion`（三只输液袋与配药车）；Canvas 后备 `buildTaskSprite` 的五个 alias 也换成专属像素图。证据截图：`docs/screenshots/39–43`（场景）与 `49–53`（装置）。
> - **让实体声纹真正能在单人流程听到**：Level ! 载入完成后为 10 只已在 chase 的追击者各发一条 `roar`（`initial:true`），由客户端 `AudioEngine.entityCue(monsterType)` 分别播放；玩家本人被咬时除 `hurt()` 外也按攻击者的 `monsterType` 播放对应声纹；无面者从非 stare 切入 stare 时发一次 `roar`；笑魇有独立 wake / smiler 分支。`AudioEngine.cueCounts` 记录实际分派次数，真实 Level ! e2e 已验证开局收到 `{hound:2, partygoer:6, skinstealer:1, clump:1}`。单元测试断言这 10 条开局事件与无面者只触发一次（不刷屏）。
> - **修正过期规则**：`shared/config.js` 的 L7 描述改成“十只追击者（派对客 ×6、潜行者 ×2、剥皮者 ×1、肢丛 ×1）+ 拐角一只笑魇、从走廊中段起跑”；README 玩法细则同步。新增单元测试 `Level ! dossier description matches the actual 11-entity roster` 断言描述与配置一致、不含“两只潜行者”。构建后的 `play.html` / `dist` / 单文件 HTML 都重新生成，无旧文案残留。
> - **交付修复**：改用 Python `zipfile` 重新打包（所有中文条目带 UTF-8 标志，`后室回声_v1.12.1_十三谜题修订版.zip` 中的 `后室回声_双击即玩.html`、`启动游戏.bat` 名称可正常读取；旧 `tar.exe` 生成了无 UTF-8 标志的乱码名）；删除 `交付/backrooms-echo` 这个遗留的 v1.1.0 旧目录；重写 `交付/SHA256SUMS.txt` 覆盖本次 ZIP、单文件、说明和验证报告（保留原鞋码工具条目）。新增中文 `docs/VERIFICATION_v1.12.1.md` 验证报告。
> - **顺手改进**：配药量杯加入面板内 **撤销上一步 / 全部倒空重置**（`data-action="undo|reset"`，e2e 真实点击验证后仍按 BFS 路径解开）；`scripts/capture-late-wing.mjs` 拍摄五台装置。
> - **v1.12.1 当时的数据（历史记录，已被 v1.12.2 取代）**：`npm test` 23 / 23；真实 Level ! 冲刺 17.9 秒；WebGL 1440×900 48.4 fps；生产 JS 871 kB，单文件 HTML 967.7 kB。
>
> **v1.12.0 后期五层专属机关 + Level ! 实机平衡**：
> - **L9–L13 不再是旧谜题换皮**。五层各新增一种原创机关：**L9 余温停车场 · 保险丝配平**（从 8 根保险丝里挑出安培数之和正好等于目标的组合）、**L10 晨雾温室 · 花圃数织**（4×4 数织：按行列连续数字浇水）、**L11 空港候机厅 · 登机口译码**（四个符号各代表一个不同的 1–9 数字，用等式和大小线索推出唯一映射，再译出四位口令）、**L12 午夜影院 · 放映机校片**（三卷胶片各六帧，找出一帧不同的：图案不同 / 倾斜 / 缺角标）、**L13 白夜医院 · 配药量杯**（三只无刻度容量杯，用接满、倒空、互倒量出目标毫升数）。谜题机制从 8 种增加到 **13 种**，14 层各自使用一种不同机制（Level ! 除外，它仍是纯逃生）。
> - **修复 Level ! 实际无法通关的严重问题**：之前只测了“传送到出口按 E”，没测真人跑。按旧参数（玩家出生点仅比尸潮前 3.2 m、肢丛 5.18 m/s），即使完美直线冲刺，约 8 秒也会被肢丛追上，后面的 20 秒根本跑不到出口。现在玩家从 U 形走廊**第 7 格（原出生点前方 24 m）**出发，尸潮仍在身后走廊起点立即追击（联机的多名玩家沿走廊横向错开）；保持 Shift 全程冲刺能在约 **18 秒**到达出口并进入下一层（真实键盘测试：最新一轮剩 84 HP，上一轮剩 100 HP），停下不动则 20 秒内必定被追上。文档与帮助同步说明。
> - **七种实体声音反馈**：`AudioEngine.entityCue` 为派对客（三连上扬的假笑音节）、剥皮者（撕裂尖啸）、无面者（贴耳的空洞低语）、菌形巨怪（金属电线低鸣）、肢丛（湿黏上行喉音）增加专属程序化合成音；潜行者继续用低沉咆哮。`roar` / 攻击事件按 `monsterType` 分派，不再七种实体共用一段低吼。
> - **验证扩展**：`npm test` **21 / 21**；e2e 从 6 套增加到 **8 套**，新增 `e2e-escape-run.mjs`（真实按住 Shift+W、逐帧调整朝向沿 U 形走廊跑到底，未开无敌、未传送；同时加入“站着不动会被尸潮杀死”的单元测试）与 `e2e-entities-canvas.mjs`（无 WebGL 的 Canvas 后备里同步 Level ! 全部 11 只怪）；`e2e-single` 用真实点击解完 **13 种谜题**，新增五张后期谜题截图并更新文档。
> - **规模**：生产 JS 约 841 kB（gzip 236 kB），单文件 HTML 约 **939 kB**；1440×900 均衡画质 48.7 fps / 257 次绘制调用 / 约 17.4 万三角形。
>
> **v1.11.0 七种实体 + 十四层**：针对“Level ! 的怪物太少、为什么总共只有两种怪物、笑魇哪有长那样、加层级只加那几个”的反馈：
> - **七种实体，不再只有潜行者和笑魇**：
>   1. **潜行者 The Hound** — 靠光线、脚步和视线狩猎的四足猎手（原有）。
>   2. **笑魇 The Smiler** — **完全重做**：不再是高瘦黑色人形！现在它是黑暗里悬浮的**一张脸**：两只无瞳孔的发光白眼、一张咧到耳根的弧形亮白牙，身后只有几缕半透明黑雾与拖尾，“黑暗就是它的身体”。3D 与 Canvas 像素图都改成这个造型，文案 / 帮助同步。手电照住约 1.5 秒退散 18 秒。
>   3. **派对客 The Partygoer** — 亮黄色高瘦人形、尖顶派对帽、墨黑卡通笑、带牙的手攥着粉/青气球。成群站在享乐层与 **Level !**，看见玩家就一起追（视野 10.2 m、速度 3.95 m/s、16 伤）；Level ! 里一次 **6 只**。
>   4. **剥皮者 The Skin-Stealer** — 灰白皮肤的高瘦人形，没有眼睛，一整条长满尖牙的裂口从下巴裂到腹部。平时 `disguised` 静止装成人影；你贴近并进入 6.6 m 视线后突然暴起，速度 5.08 m/s、30 伤，追击丢失目标会重新伪装。
>   5. **无面者 The Faceling** — 旧西装、光滑没有五官的头。它不追不咬（无伤害），但会缓慢靠到 2.7 m 内盯着你；6.5 m 内且视线连通时每秒掉 3.1 理智，是第一种纯理智压制实体。
>   6. **菌形巨怪 The Bacteria（游戏文件里也叫 Howler）** — 高瘦灰影，双手是 TubeGeometry 电缆触须，胸口竖着尖牙巨口；超远视听（12.8 m）、追击更久（9 秒）、32 伤。
>   7. **肢丛 The Clump** — 多具残肢 + 三颗小头骨聚合的肉团，中央是巨大竖嘴。Level ! 专属的 relentless 实体：速度 5.18 m/s、45 伤、9 米内近战，**永远不放弃目标**（追击 alert 不衰减，除非被墙永远卡死）。移动速度略低于玩家纯冲刺的 5.8 m/s。
> - **Level ! 尸潮**：不再是两只潜行者，而是 **10 只追击者 + 1 只埋伏的笑魇，共 11 只实体**：派对客 ×6、潜行者 ×2、剥皮者 ×1、肢丛 ×1 以及走廊前方埋伏的笑魇 ×1。参考 Escape the Backrooms 的 Level !（笑魇 + 六名派对客 + 追击的肢丛等），这里也做成了真正的群追；玩家出生点前移 3.2 m，避免开局相机穿进怪物，尸潮紧随身后。
> - **再新增五层 → 共 14 层（L0–L13）**：**L9 余温停车场**（暖橙水泥车库，`pipes` 管道）、**L10 晨雾温室**（开放晨雾庭院，`lightsout` 九盏园艺灯）、**L11 空港候机厅**（冷蓝瓷砖与值机口，`keypad` 登机口令）、**L12 午夜影院**（暗红放映厅，`mastermind` 片盘颜色推理）、**L13 白夜医院**（漂白绿白病房，`ordering` 病历归档）。每层都有新主题灯光 / 门 / 道具列表、独立的敌人数配置与 5 种道具数量；通关统计改为 `14 / 14`，HUD 上限 `/ 13`；14 个层级标签在桌面排成 7×2 网格、窄屏 3 列，可滚动。
> - **开发者模式同步**：选层直玩 / 暂停跳层现在覆盖全部 14 层；开发者控制条在滚动档案卡时固定在底部，始终可见。
> - **验证**：`npm test` **19 / 19**；六套 e2e 全过，`e2e-single` 从开发者模式测试开始逐一跑完 **14 层**（新增五层用真实点击解出管道 / 灯阵 / 键盘 / Mastermind / 排序），并新增了新实体的单元测试（派对客追击、剥皮者暴起、无面者掉理智不掉血、Level ! 计数 11 与 relentless 肢丛）。
>
> **v1.10.0 开发者模式**：现在可以直接进入任意已选层级，不必从第 0 层重新开始。
> - **主菜单开关**：档案卡底部新增「开发者模式」开关（`#dev-mode-toggle`）。开启后，按钮会变成“从 Lx · 层名 直接开始”，并跟随上方的层级标签实时更新（v1.10 当时为 9 个，v1.11 已扩到 14 个）；点击即以满状态、清爽默认库存单人直接进入该层。
> - **暂停中切层**：开发者模式下的单人暂停菜单会出现「DEV · 开发者模式」工具，可用下拉框选任意层级并点“跳到此层”。它会放弃当前单人进度、从所选层重新开始；联机房间中不显示，也不影响队友。
> - **入口与持久化**：切换状态自动保存在 `localStorage`；也可在地址后加 `?dev=1` 自动开启，或 `?dev=0` 强制关闭。开发模式只改变本地单人开局层级，不改地图、谜题、怪物或联机规则。
> - **实现**：`Room.start(playerId, startLevel = 0)` 接受并钳制起始层；`LocalSession(name, onMessage, { startLevel })` 传入该值。普通 `#solo-btn` 仍从 L0 开始，联机房间仍只能从 L0 开始；从较高层开始时出口与胜利结算沿用正常逻辑（9 层为 `09 / 09`）。状态只在本地，无需新增服务器消息。
> - **验证**：单元测试覆盖从 L5（滑块）、L6（排序）、L7（Level !）、L8（Mastermind）及越界值开始的房间；`e2e-single` 通过真实点击开关 → 从选中 L5 直接开始 → 暂停切到 L7 → 返回菜单关闭开关，再正常从 L0 跑通九层。
>
> **v1.9.0 九层关卡 + 享乐层 / Level ! + 新道具**：针对“关卡太少、敌人模型太丑、道具太少”的反馈：
> - **9 层**：在原有六层之后新增 **L5 · 享乐层（LEVEL FUN）**、**L6 · 静默办公层（THE QUIET OFFICE）**、**L7 · 血红回廊（LEVEL ! · RUN FOR YOUR LIFE）**；原无尽商厦移到 **L8** 作为最终层。主菜单档案、帮助、HUD 层数（`/ 08`、`09 / 09`）全部更新。
> - **享乐层**：粉红糖果条纹 / 彩纸 / 像素笑脸壁纸、紫黑棋盘格地板、奶油粉灯；新增气球串、礼物盒、生日蛋糕桌等 3D 装饰。谜题是 **3×3 数字蜡烛滑块**（点击空格旁的蜡烛滑动，把 1–8 排好、空格留在右下角）；生成时从解开状态随机走 42 步并保存回退序列，保证可解。
> - **静默办公层**：冷蓝白日光灯与灰色墙面，档案台、办公桌、文件箱道具。谜题是 **档案顺序推理**：给 4–5 条“档案 X 必须早于档案 Y”的相对线索，点选五份档案排出唯一顺序；错误会被“退件”并要求重排。
> - **血红回廊（Level !）**：一条 **U 形单向长廊**（17×17 地图，可走路线约 31 格，需转弯两次），红灯、深红雾、加速 FOV；**没有谜题终端也没有补给必拿**，出口从一开始就解锁。两只潜行者直接生成在出生点身后并处于追击状态，必须按住 Shift 一路跑到尽头——追击时本来就无限体力。若站着不动会被追上。
> - **3 种新道具**（现在共 5 种可携带消耗品）：**绷带**（`Z` / 点 HUD：+35 生命）、**镇静剂**（`X`：+40 理智）、**能量饮料**（`G`：回满体力，并在 7 秒内让冲刺速度 ×1.18，追击无限体力时不再叠加）。它们有各自的 3D 模型、Canvas 像素图、HUD 槽位与触屏点按；每层生成数量不同（新层会刷更多），最多各带 3 个。 
> - **敌人模型**：这一轮仍然使用程序生成的有机低模（没有联网下载第三方模型资产）；新增的层级沿用 v1.8 的球体躯干、头发毛簇、牙弧与过长爪臂模型，并会继续隐藏旧版方块模型。
>
> **v1.8.0 解谜与有机实体**：针对“别再找那几个本质一样的任务，增加真正的解谜；怪物还是简陋得像没改”的反馈，并参考《Escape the Backrooms》那种“观察线索 → 操作机关 → 得到反馈 → 解锁出口”的结构。**谜题、地图、模型和文案均为原创，不复制该商业游戏的地图或模型资产。**
> - **六层 · 六种真正不同的解谜**，不再需要收集保险丝 / 门禁卡：
>   1. **L0 潮湿大厅 · 连锁配电盘**：3×3 “Lights Out”——每按一格，该格和上下左右四格一起翻转；让九盏指示灯全亮（生成时保证可解，也可用面板提示倒推）。
>   2. **L1 废弃仓库 · 盘点密码锁**：从值班便签的数学/盘点条件推算 3–4 位数字密码，用屏幕数字键盘输入；错误会清空并提示重读条件。
>   3. **L2 静谧泳池 · 错位水泵管路**：4×4 管件全部拧乱；点击旋转 90°，用带方向的管口把所有管件接成一条从左上入水口通到右下排水口的水路。实时 BFS 判定是否连通。
>   4. **L3 青草方庭 · 花园彩灯节律**：四色灯依次闪烁 4 个颜色；记住后在 2×2 彩色面板按相同顺序复现，按错会重播，随时可重看。
>   5. **L4 余晖乐园 · 游园翻牌机**：12 张扣着的牌，每次翻两张；相同图案留下、不同盖回，找出并记住全部 6 对（月亮、星星、花、钥匙、眼睛、心）。
>   6. **L5 无尽商厦 · 主机颜色推理**：Mastermind——4 个互不重复的颜色位置，5 种颜色；每次提交只返回“几个位置正确（●）/ 几个颜色正确但位置错（○）”，历史反馈全部保留，靠推理得出最终密码。
> - **真实解题流程 UI**：靠近墙上/地面的谜题终端按 `E` 打开专属面板（按谜题类型生成不同棋盘、键盘、管道、灯阵、卡牌、颜色推理槽）。解锁、答错、重试、提示与反馈都在面板内完成；服务器用 `shared/puzzles.js` 校验答案，解谜任务不再能靠按 `E` 直接完成。答案与布局按地图种子生成，单人通关测试会用真实点击解完六个面板。
> - **联机共享进度**：任一玩家解出谜题，服务器广播 `task` 事件并让所有人生效：出口通电、任务 chip 完成、目标箭头转为撤离点；队友不用重复解同一题。单人解题时模拟暂停（和暂停菜单一致），联机时服务器继续运行；关闭面板后通过用户手势重新锁定鼠标（或显示继续按钮）。触屏面板同样可点。
> - **怪物 v1.8 重做（不再是方块拼装）**：改用球体椭球、渐细圆柱肢体、球形关节、锥形毛簇与牙、管状尾巴等**有机低模**几何并配低多边形平滑着色。潜行者有瘦削有毛的躯干、外露脊刺与肋骨、肩背蓬乱黑毛、长节肢与钩爪、弯管尾巴；笑魇是近 2.82 m 的狭长黑影，椭球胸腔、过长锥形手指、17 枚沿弧线排布的双排尖牙与发光白眼。旧版方块模型保留在源码作为对比，新版由 `buildHoundOrganicModel()` / `buildSmilerOrganicModel()` 驱动。
> - **验证**：新增 `tests/puzzles.test.js`，对 6 种谜题 × 24 个种子验证确定性、可解与错误答案拒绝；完整回归与最终数字见“测试与验证”。
>
> **v1.7.0 更合理的一版**：针对“电闸为什么在地上、为什么不能跳、被追时体力不够、怪物好丑”的反馈：
> - **配电闸与漏水阀真正挂到墙上**：`mapgen` 为每个任务记录一面相邻墙体法线（`wallX/wallZ`）并把装置放到墙面前；配电闸是约 **2.18 m 高、离地 0.68 m 起** 的壁挂配电柜，管道漏水阀安装在胸口～眼睛高度；发电机 / 庭院灯 / 收音机 / 放映机等落地设备靠墙摆放，不再挡住走道中央。联机快照也带上了法线，所有客户端朝向一致。
> - **可以跳了**：新增 `Space` 跳跃（触屏多了一个「跳」按钮）。本地有重力、上升 / 下落与落地脚步声，峰值约 0.7 m；`y` 写进状态消息和快照，队友能看见你起跳、跃起、落地；跳跃不改变碰撞体，不能穿墙或躲开近战。
> - **被追时无限体力**：任意未隐藏实体处于追击（`mode='chase'`）且距你 28 m 内时，冲刺不再受体力或力竭限制，体力会以 48/s 回满并解除力竭；完整 HUD 的体力数字显示 **∞**，体力条变成发光的琥珀色。安全后恢复正常消耗。被追时也要按住 `Shift`（或触屏「跑」）才是冲刺。
> - **怪物按后室常见设定重做**：潜行者改成瘦骨嶙峋的四足黑影——黑色蓬乱长毛、全白无瞳孔的眼睛、长而骨的四肢、锋利爪、暴露的脊刺与肋弧、巨口里两排针一样的牙（不再红眼、不再像灰色玩具狗）；笑魇改成近 2.8 m 的细长漆黑剪影，只有一双发光白眼和咧到耳根的双排白牙，手臂过长、手掌带长爪。怪物始终面向玩家，追击时步态、张口、摆臂动画也重写了。
> - **验证**：新增的自动检查会验证空格跳跃起落、另一名玩家看到队友跳起、触屏「跳」按钮、被追时力竭状态解除且体力回升并显示 ∞、任务电闸 `group.y>0.5` 且客户端收到墙面法线。完整回归结果见“测试与验证”。
>
> **v1.6.0 六层关卡与多样目标**：针对“关卡太少、硬找保险丝太牢、没有趣味感”的反馈：
> - 关卡从 4 个扩到 **6 个**：新增 **Level 4 · 余晖乐园**（粉紫黄昏、露天泳池与高柱、启动 3 台发电机）和 **Level 5 · 无尽商厦**（粉紫霓虹瓷砖走廊、修好 2 台旧收音机 + 启动 1 台放映机）。
> - **不再每层都找保险丝**：新增 6 种可按 `E` 互动的任务装置——配电闸、漏水阀、庭院灯、发电机、旧收音机、放映机，每种都有专属 3D 模型（Canvas 后备有像素精灵）、光晕与交互提示。Level 0 合上 2 个电闸即可开门（不用捡任何东西）；仓库 1 保险丝 + 门禁卡 + 1 电闸；泳池 1 保险丝 + 3 个漏水阀；方庭 3 盏灯；乐园 3 台发电机；商厦 2 台收音机 + 1 台放映机。全部团队共享、联机同步。
> - **不再瞎找**：清爽 HUD 顶部新增「最近目标 ↑ 距离」指引，实时指向最近的未完成装置 / 保险丝 / 门禁卡 / 出口；探索雷达（`M` 或 `H` 展开完整 HUD）中新增任务菱形光点与目标物品光点；装置本身也有更强的发光提示。
> - 主菜单新增 **L4 / L5 档案与 3D 预览**，HUD 总层数变为 `/ 05`，通关统计变为 `06 / 06`，帮助文本和联机规则同步更新。
>
> **v1.5.0 真正的 3D 方块画质**：上一版把“清爽”做成了极简界面，但你要的是**图 2 那种画质**，同时保留**梦核感**。这次换的是渲染器本身：
> - **默认 Three.js WebGL 2 真 3D**：1m×1m×1m 实体方块墙（每块 16×16 像素贴图，海报 / 通风格栅 / 警示条 / 控制箱 / 木框窗等以单块形式散布）、真实透视相机、平滑光照、指数雾、柔和阴影、真正的 3D 物品、怪物和队友。
> - **梦核青草方庭**：粉彩天空（透明 WebGL 画布透出 CSS 渐变）、块状像素云、超大淡色方太阳、悬浮粉彩圆环、出生视线正前方的瓷砖淡水池与四根高柱、漂浮泳圈、方块树与干草垛。室内保留 Backrooms 的黄墙、白瓷砖、荧光灯槽与阈限走廊。
> - **3D 角色与道具**：队友是 Minecraft 式方块小人（会走路摆臂、带名牌）；潜行者与笑魇是立体方块怪物（v1.7 已按后室设定重做，见上）；保险丝 / 门禁卡 / 杏仁水 / 电池是立体模型并带光晕。第一人称手臂握着的方块手电是真实 3D 模型，并配有一盏真实的聚光灯。
> - **画质档位**：`V` 切换 WebGL 低配 / 均衡 / 清晰（像素比 0.72 / 1.0 / 1.35、阴影、动态灯数量）；WebGL 不可用或 `?renderer=canvas` 时自动退回原来的 Canvas 2D 软件光栅后备，单文件仍可断网运行。**正常启动时默认需要 WebGL 2**。
> - **实测**：这台电脑 Edge/Chrome 使用 Intel UHD Graphics 620，WebGL2 可用；1440×900 均衡画质 rAF 约 **38–52 fps**（多次采样）。此前“WebGL 报错”实际是直接打开 HTML 导致 CSS / JS 没加载，并不是这台机器没有 WebGL。
> - **此前版本**：v1.4.0 默认清爽 HUD + 青草方庭（Canvas 2D）；v1.3.0 墙体变体 / 逐格灯光 / 道具 / 粒子；v1.2.0 修复白底报错并提供单文件 HTML 与 Windows 启动脚本；v1.1.0 是旧 Canvas 2D 后备。
>
> **v1.2.0 修复**：白底“无法启动像素渲染器”报错是因为页面直接打开时外部 CSS / JS 没加载，并不是 Canvas 2D 不可用。`dist/index.html`、`play.html` 与 `后室回声_双击即玩.html` 现在是 **CSS、JS、游戏代码全部内联的单文件 HTML**，不请求外部脚本 / 样式 / 图片；另提供 `启动游戏.bat` 按这台 Windows 电脑的实际情况自动启动服务并用 Edge 打开游戏。
>
> **Canvas 2D 后备保留**：`src/game.js` 仍可在无 WebGL 或 `?renderer=canvas` 时使用 `Uint32Array` 帧缓冲的软件光线投射渲染器；低配极端环境（禁用 WebGL2 / WebGL / GPU 并 4× CPU 降速）有独立的回归测试。

![后室：回声 方块像素主菜单](docs/screenshots/01-landing.png)

## 本机直接打开方式（先看这里）

这台电脑是 Windows，默认浏览器为 **Edge 159**，同时装有 **Chrome 159** 与 **Node.js 26**。按下面的顺序任选一种即可，不需要再打开任何 HTML 源码文件：

1. **推荐 · 双击 `启动游戏.bat`（单人 + 联机）**
   - 位置：项目根目录 `backrooms-echo\启动游戏.bat`；解压交付包后就在解压出来的项目文件夹里。
   - 脚本会先检查 `http://127.0.0.1:8787` 是否已有游戏服务；没有就用隐藏窗口启动 Node 服务，等待健康检查通过后，调用 **Edge** 打开 `http://127.0.0.1:8787/`（没有 Edge 时自动用 Chrome，再没有则用默认浏览器）。
   - 启动日志写入 `logs\server.out.log` / `logs\server.err.log`；再次双击不会重复启动服务。
2. **纯离线单机 · 双击 `后室回声_双击即玩.html`**
   - 这是一个约 **970 kB** 的单文件游戏：Three.js、CSS、游戏代码全部内联，断网也能启动并完整游玩单人（WebGL 可用时显示高画质 3D，不可用时自动走 Canvas 低配后备）。
   - 想联机时，先双击 `启动游戏.bat`（或手动 `npm start`）让本地 8787 服务运行，再回到离线页面创建 / 加入房间；离线页面会连接 `ws://127.0.0.1:8787/ws`。
3. **手动命令行**
   - 在项目目录运行 `npm start`，然后用 Edge / Chrome 打开 `http://127.0.0.1:8787/`。

> 项目根目录的源模板 `index.html` 是为 Vite 开发用的，含有外部模块引用。当前版本中，如果直接双击它，内联的一小段脚本会立刻跳转到同目录的 `play.html`（自包含版本），所以即使点错也能进入游戏。**推荐直接使用上面的 `.bat` 或 `后室回声_双击即玩.html`。**

## 本次改版做了什么

- **v1.12.1 · 独立主题 / 声纹可达 / 交付整改**：
  - **贴图 / 场景**：`textures.js` 新增 39 个 16×16 表面函数（五套主题各 9 个表面：4 面墙 + 地面 + 地面变体 + 天花板 ×2），`surfaceBuilders` 中的 `parking / greenhouse / airport / cinema / ward` 指向真实条目、删掉五行旧 alias；`THEME_PROPS` 改为 30 条新地标（20 个新 Voxel 模型注册进 `PROP_BUILDERS`）。`game.js` décor 生成会给 `greenhouse` 预留出生前方的花园区域；`_buildWorld` 对 greenhouse 调 `_addGreenhouseExtras`（木花槽、土壤、花丛、钢框、玻璃坡顶、薄雾团），其他 `openSky` 主题仍用 `_addCourtyardExtras`。
  - **任务装置**：`buildTaskModel(type)` 在旧 alias 之前处理 `ampbox / seedbed / gate / projector / infusion` 并 return 各自的专用 group；`finishTaskDevice` 统一加光晕和阴影；删除五项旧 alias。`textures.buildTaskSprite` 同样删掉五项 alias、新增专属像素分支（`projector` 原本就有独立分支，之前被 alias 遮蔽）。新增 `scripts/capture-late-wing.mjs` 实拍五台。
  - **声纹可达**：`shared/room.js` 在 `_loadLevel` 广播后，对 escapeRun 中 `mode==='chase'` 的怪各发 `{kind:'roar', monsterType, initial:true}`；`_updateFaceling` 只在进入 stare 的首帧发一次 `roar`；`src/main.js` 的本地受击分支在 `audio.hurt()` 后加 `audio.entityCue(event.monsterType ?? 'hound', 0.62)`；`entityCue` 加 `smiler → smilerWake` 分支和 `cueCounts` / `lastCue` 统计。`e2e-escape-run` 断言初始统计包含 hound 2、partygoer 6、skinstealer 1、clump 1；单测同样断言 10 条 initial roar 与无面者事件只发一次。
  - **过期文案**：`LEVELS[7].description` 更新为 10 追击者 + 笑魇 + 中段起跑；README 玩法细则第 3 条更新；新增 roster 一致性单测；重新 build 后的四个 HTML 已无两潜行者旧句。
  - **量杯撤销 / 重置**：`_render_pouring` 增加 `pourHistory` 与 `data-action="undo|reset"` 按钮；`_pourMove` 每次合法移动前压栈；`_undoPour` 弹出恢复；`_resetPour` 清史归零；`_drawPouring` 同步按钮 disabled 状态。e2e-single 在 pours 前真实点击 接满→撤销→接满→重置，再按 BFS 解法完成。
  - **打包**：新增 `scripts/package-release.py`，用 `zipfile`（UTF-8 flag）重打 `后室回声_v1.12.1_十三谜题修订版.zip`、`TESTZIP` 条目名校验、CRC 校验；清理 `交付/backrooms-echo` 旧源码副本与旧版文件；`SHA256SUMS.txt` 重写；新增 `docs/VERIFICATION_v1.12.1.md`。
- **v1.12.0 · 十三种谜题 + Level ! 真实可通关**：
  - **共享谜题**：`shared/puzzles.js` 追加 `fuses / garden / cipher / frames / pouring` 五个 creator、`PUZZLE_TYPES` 顺序扩展为 13 项，并加 `fuseAnswerValid`、`nonogramRuns`、`gardenSolved`、`pourTransition`、`enumeratePouring`。五者都按地图种子确定性生成，`expectedAnswer` / `checkPuzzle` 均工作；`gardenSolved` 接受任何满足行列线索的数织解，`fuseAnswerValid` 接受任何和等于目标的保险丝子集，`pouring` 则用 BFS 枚举全部可达状态校验答案（还限制不能超出容量）。`createPouring` 只选“目标量在最后一步首次出现”的路径，避免 UI 提前完成、驱动多点的不同步（e2e 曾实际抓到并修复）。
  - **小题面**：`fuses` 从 14 个候选安培数里取 8 个，随机选 3–5 个组成目标；`garden` 为 4×4 二值图案 + 行列 run clues；`cipher` 随机给 4 个符号分配不同的 1–9 数字，用和 / 差 / 积 / 2 倍 / 大小 / 奇偶等式连续筛选 3024 种映射，直到唯一解，必要时补直接等式线索；`frames` 三轮六帧，变异类型固定覆盖 glyph / tilt / stamp；`pouring` 从 6 组容量（3-5-8、5-8-12、4-7-9、3-7-10、5-9-13、2-5-7）中 BFS 取 4–8 步且目标量首次出现的路径。
  - **UI**：`puzzle-ui.js` 加五套 META 与渲染器 / 处理器：`fuse-grid`（选中高亮、实时 A 读数、超出/不足提示、抖动）、`garden-grid`（行列 run clue、浇水水滴格）、`cipher`（符号序列、等式卡、四位输入槽、1–9 键盘 + 删除 + 物理键盘 / Enter）、`frames`（胶片进度、六帧影片格、glyph 倾斜 / 圆点 stamp）、`pouring`（三只玻璃量杯、动态液面、接满 / 倒空 / 6 个方向互倒按钮、按钮禁用态）。`_primary` 与键盘分派接入 fuses / garden / cipher；`styles.css` 末尾追加约 500 行样式及手机窄屏适配。
  - **任务终端**：`TASK_INFO` 新增 `ampbox`（wall 配电箱，in-game alias breaker）、`seedbed`（lamp 落地灯台）、`gate`（终端机）、`projector`（街机台）、`infusion`（终端机）；`voxel3d.buildTaskModel` 与 `textures.buildTaskSprite` 的 alias 表同步补齐；L9–L13 的 `tasks` 与 `puzzle` 指向这五种新题，description 重写。
  - **Level ! 平衡修复（关键）**：`_loadLevel` 的 escapeRun 玩家出生点从 `map.start.x + 3.2` 改为 `+ 24`（第 7 格中心），多人时按 index 横向 0.9 m / 纵向 ±0.65 m 错开；尸潮仍在 `map.start.x - 1.55` 起的三列四行处立即 chase。第一次真实键盘 sprint 测试跑通约 18.1 s 抵达出口，剩 84 HP；站着不动的单元测试在 20 s 模拟内死亡。此前“用传送按 E”的 e2e 从未暴露这个平衡 bug。
  - **声音**：`audio.entityCue(type, intensity)` 为 partygoer / skinstealer / faceling / bacteria / clump 分别合成声纹，hound 回退到 `growl`；`main.js` 的 `roar` 与 `attack`（非自己中招）事件改为 `entityCue(event.monsterType ?? 'hound', …)`。
  - **测试**：`tests/puzzles.test.js` 增加“late-wing mechanics enforce…”（穷举 cipher 唯一映射、数织 / 保险丝 / 胶卷 / 量杯规则）；`tests/room.test.js` 增加“Level ! gives a real sprinting head start, but a stationary runner is caught”；`e2e-single` 的 `puzzleShots` 为 L9–L13 各加一张截图，解谜驱动新增 5 种题型；`package.json` 新增 `test:e2e:escape`（真实键盘跑 Level !）与 `test:e2e:entities-canvas`，并加入 `test:e2e` 链（6 套 → 8 套）。
- **v1.11.0 · 七实体 / 十四层 / 重做笑魇**：
  - **数据**：`MONSTER_INFO` 新增 partygoer / skinstealer / faceling / bacteria / clump 五项；`LEVELS` 新增 index 9–13（parking / greenhouse / airport / cinema / ward），各带主题、谜题、道具与全套实体数量字段 `facelings / partygoers / skinstealers / bacterias / clumps`；旧 9 层用 `EXTRA_ENTITY_SQUADS` 覆盖实例阵容（L7：hounds 2、smilers 1、partygoers 6、skinstealers 1、clumps 1 = 11）。`mapgen` 的 monsterTypes 展开五类新实体；`escapeRun` 放宽选格间距（31 格走廊容纳 5 个道具 + 11 只怪）。14 层任务均为单终端 + 单谜题，L7 仍无谜题。
  - **AI**：`shared/room.js` 新增 `MONSTER_PROFILES` 与 `monsterProfile()`；`_updateHound` 泛化成 chaser 状态机，按 profile 读取 sight/noise/speed/伤害/alert/attackCd；新增 `ambusher`（skinstealer 初始 disguised 静止，进入 6.6 m 视线才 chase）与 `relentless`（clump alert 不衰减）。新增 `_updateFaceling`：在 10 m 内看到玩家就 stare 并缓慢靠近到 2.7 m，6.5 m 内 LOS 对玩家 `sanity -= 3.1*dt`（不扣血）。Level ! 载入时把玩家前移 3.2 m，所有有 profile 的怪物（除笑魇）按 3 列 × 4 行排在出生点身后并立即 chase、alert 按 profile（clump 999）；笑魇保留地图中段埋伏点。`_killPlayer` 新增各实体死亡文案，`_publicMonster` 增加 `disguised`。
  - **笑魇重做**：`src/voxel3d.js` 用 `buildSmilerFaceModel()` 取代旧的瘦长人形：一颗独立 face group（发光白眼＋21 对大小不一的锥牙弧＋角牙），后面是 5 片半透明暗雾 ellipsoid 与两条暗影拖尾，没有头骨/躯干/四肢；缩放 ×1.5。`animateMonster` 的 smiler 分支只让脸轻微浮动、摆动、暗雾呼吸。Canvas 的 `buildSmiler` 像素图也重画为 32×26 的悬浮白眼＋白色月牙笑。帮助 / MONSTER_INFO 文案纠正为“黑暗里只有一张笑脸”。
  - **新模型**：`voxel3d.js` 增加 `buildMonsterModel(type)` 分派表与 `buildFacelingModel`（旧西装＋光滑无面头）、`buildPartygoerModel`（亮黄长肢＋墨黑笑＋粉尖帽＋两只气球）、`buildSkinStealerModel`（灰白人形＋从下巴到腹部的整条牙口）、`buildBacteriaModel`（钢灰体＋TubeGeometry 线状触指＋胸口竖牙）、`buildClumpModel`（肉团＋三颗小头骨＋六条错位残肢＋大嘴）。`animateMonster` 改为按 `userData.family` 驱动 hound / smiler / clump / humanoid 四族步态；Canvas 回退新增 5 个像素 builder 与 5 个 sprite case（不再误用电池贴图），`game.js` 为新类型指定高度与宽度。
  - **五套新主题**：parking（暖橙水泥，复用仓库表面）、greenhouse（开放晨雾花园，复用方庭 `openYard`）、airport（冷蓝瓷砖）、cinema（暗红大厅）、ward（病房冷绿白）；`textures.js` 的 THEME_LOOKS / surfaceBuilders / THEME_PROPS / DOOR_THEMES 与 `voxel3d.js` 的 LOOKS 各有五套颜色 / 雾 / 灯光 / 天空 / 门配置。`index.html` 层级 tab 加入 L9 车场、L10 温室、L11 空港、L12 影院、L13 医院；`.level-tabs` 改 7 列（桌面 7×2、窄屏 3 列）；静态计数改 `/ 13`、`14 / 14`；帮助列出 7 种实体说明。
  - **测试**：单元 19 项（新增 14 层谜题/主题字段断言、五类实体地图数量断言、`new entities have distinct behaviours`）；`e2e-single` 的 levelNames / puzzleShots 扩到 14 层，并省略停在尸潮中的长 explore 截图；截图脚本新增 `scripts/capture-entities.mjs`（七种模型与 Level ! 尸潮英雄图）。完整 e2e 的新数字见下。
- **v1.10.0 · 开发者模式（选层直玩）**：
  - `Room.start(playerId, startLevel = 0)` 将起始层设为 `Math.max(0, Math.min(LEVELS.length - 1, Number.isInteger(startLevel) ? startLevel : 0))`，清空 seed 后加载该层；不传参数时仍是 0。`LocalSession` 构造函数增加第三参数 `options`，并把 `options.startLevel ?? 0` 传给 `room.start`；联机 `RemoteSession` 不变。
  - `main.js` 新增 `state.devMode`、`setDevMode()`、`updateDevUI()` 与 `DEV_STORAGE_KEY='backrooms-echo:dev-mode'`。`startSingle(startLevel)` 现在会钳制并采用所选层，传给 `new LocalSession(..., { startLevel })`；原有 `#solo-btn` 的 click 事件参数因不是整数而回退到 0。`init()` 读取 `?dev=1` / `?dev=0` 与 localStorage；`actions` 暴露 `setDevMode`。
  - 档案卡底部 `#dev-dock`：开关、解释文案、`#dev-start-btn`（选中层改变时由 `selectPreview → updateDevUI` 更新）；暂停卡底部 `#pause-dev-tools`：`#pause-dev-level` 下拉和 `#pause-dev-jump`，只在开发模式 + 本地单人 + 进行中显示（`updateDevUI()` 会同步 `hidden` 并填充九个选项）。`startSingle()` 会 dispose 旧会话、隐藏暂停层、以满状态载入所选层；联机中不会显示跳层工具。
  - CSS 增加开发者开关、开始按钮、暂停跳层条与 `.dossier` 的纵向滚动上限（多出控件后不会溢出 900px 视口）。`e2e-single` 新增真实开关/按钮/暂停下拉流程；`tests/room.test.js` 新增 `developer mode can start a solo room directly at any chosen level`。
- **v1.9.0 · 九层、两枚新谜题与三种新消耗品**：
  - **关卡**：`LEVELS` 扩展为 9 项（0–8）；新增 L5 享乐层（`theme:'fun'`、`puzzle:'sliding'`、任务 `cake`）、L6 静默办公层（`theme:'office'`、`puzzle:'ordering'`、任务 `files`）、L7 血红回廊（`escapeRun:true`、`theme:'run'`、`mapSize:17`、无任务 / 无谜题）；无尽商厦改为 index 8、子标题 `LEVEL 8`。主菜单标签 9 列，移动端 3 列 ×3 行；帮助、meta、默认计数改成 `/ 08` 与 `09 / 09`。
  - **escapeRun 地图与 Room**：`generateMap()` 为 `escapeRun` 生成 U 形单向通道（顶行向右、右列向下 3 格、第四行向左到终点）；`Room._loadLevel()` 把 `objectives.powered` 设为 true，把两只潜行者移到出生点身后并设 `mode='chase'` / `targetId`，`_objectiveLabel()` 返回“一路狂奔，别回头”；`_tryInteract` 到尽头即可过层，`fillDossier` 为它显示专属撤离说明。出口通电但没解谜；如果不跑会被实体追上。
  - **新谜题**：`shared/puzzles.js` 新增 `sliding`（3×3 数字滑块，从 solved 随机滑 42 步，保存可回退的 `scramble` 序列；`checkPuzzle` 接受 1–8 + 空格的目标盘面）与 `ordering`（五个档案的隐藏全序 + 相邻链式先后线索，UI 点选排序，服务器校验答案数组）。`src/puzzle-ui.js` 新增 `slide-grid` / `slide-tile` 与 `order-clues` / `order-slots` / `order-items` 渲染与校验、重新排布与错误抖动。
  - **主题与装饰**：`textures.js` 新增 `funWall / funWallConfetti / funWallFace / funFloor / funCeiling / funCeilingLit` 与 `surfaceBuilders.fun`，并在 Canvas / WebGL 的 LOOKS、门、道具里加 `fun` / `office` / `run`。`voxel3d.js` 新增 `buildBalloonModel`、`buildGiftModel`、`buildCakeTableModel`、`buildDeskModel` 并注册进 `PROP_BUILDERS`；`THEME_PROPS` 增加对应主题列表。office / run 复用仓库 / 大厅表面并用新的冷白与血红灯光。
  - **新道具**：`ITEM_INFO` 增加 `bandage`（+35 HP）、`sedative`（+40 理智）、`energy`（客户端在 `use` 事件里回满体力、清力竭并开启 7 秒 `energyBoost`，冲刺 ×1.18；被追时不叠加加速）；`INVENTORY_TYPES` 统一初始化 / 重置库存；`Room._useItem` 扩展可用物品并校验数量；`mapgen.js` 按 `bandages / sedatives / energies` 生成（旧层默认各 1）。`game.js` 新增 `Z/X/G` 键、`local.energyBoost` 与升级速度；`voxel3d.js` 新增三种道具模型、`textures.js` 新增三种像素精灵；HUD hotbar 新增 3 个 `.inv-slot.is-compact` 槽位与点击绑定（触屏同样可点）；帮助 / 暂停操作表 / 档案物品栏全部同步。
- **v1.8.0 · 六种原创解谜 + 有机低模怪物**：
  - **共享谜题定义 `shared/puzzles.js`**：`createPuzzle(type, seed)` 用确定性随机生成 `lightsout / keypad / pipes / simon / pairs / mastermind` 六种题面；`expectedAnswer()`、`checkPuzzle()`、`findLightsOutSolution()`、`rotatePipeMask()`、`pipesConnected()`、`mastermindScore()` 同时被服务器、浏览器面板和测试使用。答案与布局随地图种子变化；同一张种子可重放。
  - **地图与房间**：`LEVELS` 每层新增 `puzzle` 字段，`tasks` 改为一个对应谜题终端类型（`panel / lockbox / pump / lantern / arcade / terminal`），`fuses`、`keycard` 全部为 0 / false；`generateMap()` 把 `puzzle` 挂到唯一终端任务的 `puzzle` 字段。`Room._publicTask()` 发送 `puzzle` 数据与墙面法线；新增 `solvePuzzle` 消息与 `_trySolvePuzzle()`：校验距离、用 `checkPuzzle()` 验答案，正确才 `_completeTask()`、推进 `objectives.tasks`、发 `task` 事件并解锁出口，错误回 `puzzleReject` 与提示。直接 `interact` 谜题终端不再能完成它。
  - **解谜 UI `src/puzzle-ui.js` + `#puzzle-modal`**：六种不同棋盘/输入组件——3×3 灯格、数字键盘、可旋转 SVG 管件（4×4）、四色记忆灯阵、12 张翻牌记忆、Mastermind 颜色槽 + 历史反馈。每个面板有自己的规则标题、说明、状态行和重试逻辑；提交在本地先按同一规则确认，再发 `solvePuzzle` 由服务器复核；收到 `task` 事件显示“谜题已解开 / 返回走廊”。`Game.tryInteract()` 对带 `puzzle` 的终端改走 `callbacks.onPuzzle` 而不是直接发 `interact`。
  - **暂停/指针锁整合**：打开面板时 `state.puzzleOpen=true`、暂停单人模拟、取消指针锁并让 `onPointerLockChange` 不弹出暂停菜单；关闭/解开后尝试 `requestPointerLock()`，若用户手势失效则回落到暂停菜单的“继续探索”。联机中服务器定时步进不受面板影响；`tick` 会在过关/死亡/换屏时强制关闭面板。
  - **3D/Canvas 终端**：`voxel3d.js` 为 `panel/lockbox/pump/lantern/arcade/terminal` 配墙面或落地控制台模型（壁挂高度取 `TASK_INFO.mountY`）；原配电柜/阀/灯/发电机/收音机/放映机模型作为旧版保留或复用。Canvas 后备把新类型映射到对应像素精灵。
  - **有机怪物**：`organicMat()` / `addEllipsoid()` / `addOrganic()` 生成球体椭球躯干、渐细圆柱四肢、球形关节、圆锥毛/牙/爪与 CatmullRom+TubeGeometry 尾巴；`buildHoundOrganicModel()` 与 `buildSmilerOrganicModel()` 取代 v1.7 的方块拼装模型（旧函数保留对比，`_syncMonsters` 已改用新函数）。保留并复用 v1.7 的追击步态、转头、合下颌、伸臂动画接口。
  - **文档与文案**：帮助面板、HUD 占位、暂停操作表、README 与关卡档案都去掉“每层找保险丝/门禁卡”的规则说明，改成六种谜题玩法；主菜单档案从 `LEVELS[].tasks` 自动显示解谜目标。
- **v1.7.0 · 物理感、追击体力与后室实体重做**：
  - **挂墙任务**：`mapgen.js` 为每项任务找相邻墙并生成 `wallX/wallZ`，`x/z` 移到墙前（配电闸 / 阀门靠墙 0.28 m，落地设备靠墙 0.72 m）；`Room._publicTask()` 与快照把法线带到客户端。`voxel3d.js` 中壁挂类型以 `group.position.y = 0.55 / 0.2` 和墙面法线旋转，背面板不会朝向房间，也不再绕相机自转；`textures.js` 的 `TASK_INFO.mount` 让 Canvas 后备把像素精灵画到同样高度。地面设备仍会转向玩家便于辨读正面。
  - **跳跃**：`Game.local` 新增 `y/vy/grounded/chased`；`jump()` 只在落地且可操作时给 `vy=4.85`（约 0.76 m 最高点）；`updateLocal` 以 15.5 m/s² 重力积分、上限 0.95 m、落地清 0 并播放脚步声；`_updateCamera` 的 `view.eye` 加入高度。`Space` 在 `_onKeyDown` 优先处理；触屏新增 `#touch-jump`；帮助 / HUD 底部栏同步更新。`forceState` 带 `y`，`Room` 校验后写入 `player.y`，快照和 `_syncRemotes` 同步，`VoxelDreamRenderer._syncPlayers` 与 Canvas 队友精灵都把队友抬高；名牌仍按屏幕投影。
  - **追击无限体力**：`Game._isBeingChased()` 检查 28 m 内 `mode==='chase'` 且未隐藏的实体；`updateLocal` 中处于追击时直接允许冲刺、解除 `exhausted`、体力按 48/s 回复且不扣；`getHudState` 增加 `staminaInfinite/height/grounded`，`main.js` 在完整 HUD 显示 ∞ 并切换 `.vitals.is-chased` 样式（琥珀色闪烁体力条）。
  - **模型重做**：`buildHoundModel()` 用更深的毛色（在灯下也读作黑 / 炭色）重写为长毛四足猎手：瘦削躯干、外露脊刺与肋弧、鞭状尾、分节长腿和浅色爪、全白无瞳孔双眼、两只垂耳、额头乱毛、双排细牙与暗红口腔；`buildSmilerModel()` 重写为 2.78 m 高瘦黑影：极细腰、肩部外突、过长手臂与四指 + 拇指骨爪、细腿、几乎全黑头颅和占据半张脸的弧形双排白牙、无瞳孔白眼、轻微面部辉光。`animateMonster()` 更新了步态、歪头、开合下颌、追击时伸展双臂等动画。
  - **规则文案**：操作表 / 帮助面板 / 暂停菜单 / 触屏按钮 / README 都写明 `Space` 跳跃、触屏「跳」、被追时无限体力；实体说明改成“黑毛四足、白眼、瘦骨嶙峋”与“漆黑瘦长剪影、白眼、巨口白牙”，与模型一致。
- **v1.6.0 · 关卡扩充与多类型目标**：
  - **6 层配置**：`LEVELS` 现在为 0–5 共六层。新增 `carnival`（黄昏乐园，复用庭院方块材质 + 独立 3D 日落天空 / 暖色太阳）与 `mall`（无尽商厦，复用泳池瓷砖材质 + 魔幻霓虹粉紫灯光 / 荧光灯天花板）。L4 地图 25×25、开放方庭，3 台发电机、2 潜行者 + 1 笑魇；L5 地图 29×29、迷宫，2 台收音机 + 1 台放映机、2 潜行者 + 2 笑魇。
  - **可交互任务装置**：`TASK_INFO` 定义 6 种任务；`mapgen.js` 用可达格 + 间距约束，在物品之外额外布置 `map.tasks`；`Room` 新增 `tasks` 状态、`objectives.tasks.byType` 进度、`_tryInteract(taskId)`、`_checkPower()`、团队共享完成与快照同步；交互事件 `kind:'task'` 触发粒子与音效。出口解锁条件变为：保险丝达标、门禁卡（如需）与 **全部任务完成**。
  - **升级后的 6 层目标**：L0 合上 2 个电闸（无需找物品）；L1 1 保险丝 + 门禁卡 + 1 电闸；L2 1 保险丝 + 3 个漏水阀；L3 3 盏庭院灯（无需找物品）；L4 3 台发电机；L5 2 台旧收音机 + 1 台放映机。L3/L4 不再要求保险丝 / 门禁卡，L4/L5 为全新关卡。
  - **目标指引**：清爽 HUD 左上新增「最近目标 ↑ ××m」；`Game._nextObjective()` 从所有未完成装置、仍需要的保险丝 / 门禁卡、已解锁出口中选最近目标并计算相对方向；`_drawMinimap()` 新增任务菱形光圈与目标物品点；任务装置光晕 / 3D 模型/像素精灵明显可辨。
  - **新任务模型**：`voxel3d.js` 的 `buildTaskModel` 为配电闸、漏水阀、庭院灯、发电机、旧收音机、放映机各建了一套立体方块模型（并会朝向玩家）；Canvas 后备新增 `task:<type>` 像素精灵。`syncTasks()` 处理出现 / 完成消失；完成时由主 UI 触发粒子与提示音。
  - **UI**：主菜单 `level-tabs` 扩展为 6 个（L0…L5，桌面 6 列 / 窄屏 3×2）；HUD 任务 chip 按 `byType` 生成（如 `合上电闸 1 / 2`）；帮助 / 通关统计 / 层数上限改为动态或六层。
- **v1.5.0 · WebGL 高画质 3D 方块世界 + 梦核青草方庭**：
  - **新的默认渲染器** `src/voxel3d.js`：用 Three.js（WebGL 2）建立真实三维场景。每层由真实几何体构成：地面 / 天花板平面、1m×1m×1m 的墙体方块、出口门平面、道具立体模型；雾、平行光太阳、半球光、最多 8 盏动态点光源、第一人称聚光灯。
  - **1m 实体方块墙**：4m 地图格细分为 4×4×墙高 的 1m 方块，每块使用一张 16×16 像素贴图。海报、通风格栅、警示条、控制箱、窗墙、石砖等变体随机散落在单个 1m 方块上，不再是整面墙重复网格；大厅 3m、仓库 / 泳池 4m、方庭 5m 层高。
  - **梦核露天庭院**：`courtyard` 为 `openSky` 关卡，不建天花板；透明 WebGL 画布透出粉蓝到桃粉的 CSS 天空渐变；`skyGroup` 中有像素方块云、大号淡色方太阳 / 光晕与 3 个超大粉彩悬浮圆环。出生点正前方是 12m×12m 瓷砖淡水池、四根高柱、漂浮泳圈、瓷砖边框与流动水面贴图；还有方块树、干草垛、木箱、油桶、漂浮圈等立体道具。
  - **3D 角色**：队友是 Minecraft 式方块人（头、躯干、四肢、步态与摆臂，带名牌；跳跃高度同步）；潜行者 / 笑魇是立体方块怪物（v1.7 已按后室设定重做，始终面向玩家并随追击摆动腿部 / 手臂 / 下颌）；物品为立体模型并带叠加光晕；出口门为贴墙精灵 + 光晕；粒子用 3D 加色 Sprite 池。
  - **第一人称 3D 手电**：始终显示由方块组成的手臂和手电筒模型，随移动摆动、互动 / 使用 / 受击下摆；手电开关控制真实 SpotLight 与模型光色。
  - **渲染器选择**：`main.js` 启动时探测 WebGL 2；可用时默认走 WebGL（`?renderer=canvas` 可强制后备）；不可用或初始化失败时自动回退到原 Canvas 2D 软件光栅。Canvas 后备保留原来的 `?quality=low|medium|high` 内部分辨率档位。
  - **WebGL 画质档位**：低配 = 0.72× 像素比、关闭阴影、3 盏动态灯；均衡（默认）= 1.0×、PCF 柔和阴影、6 盏灯；清晰 = 1.35×、阴影、8 盏灯。`V` 或暂停菜单切换即时生效。
  - **验证**：新增 `scripts/e2e-webgl.mjs`（本机 Intel UHD Graphics 620，1440×900，均衡画质多次 38–52 fps、约 17 万三角形、约 90 次绘制调用）；单人 / 联机 / 触屏 / 离线单文件测试默认在 WebGL 下运行；低配极端测试仍验证无 WebGL 时的 Canvas 后备。
- **v1.4.0 · 清爽 HUD 与青草方庭**：默认精简 HUD（`H` 展开完整界面、`M` 展开完整界面 + 雷达）、每层道具减到 4–7 个、室内提亮与浅灰仓库、青草方庭的 2 保险丝 + 门禁卡规则继续沿用。在 WebGL 默认渲染下，天空 / 水池 / 柱廊 / 方块树等都已升级为三维几何与梦核氛围。
- **v1.3.0 · 更厚的世界、更足的氛围**：
  - **墙 / 地 / 天花板变体**：室内主题各有 4 套 16×16 墙面纹理，按房间坐标确定性混排；地面、天花板有少量替选纹理；每层仍有自己的灯光格。
  - **逐格灯光与闪烁**：客户端根据灯具格生成光照场，每帧汇总最多 7×7 格衰减，地面、天花板和墙前格都采样这份光照；部分灯以正弦 + 随机低谷闪烁。这带来的“灯光一层层铺在墙纸和瓷砖上”的效果不依赖 WebGL，仍是在 `Uint32Array` 帧缓冲里算完的。
  - **场景道具**：12 种像素道具（`THEME_PROPS`）：纸箱、小心地滑牌、垃圾桶、木箱、油桶、货架、漂浮圈、清洁桶、救生圈、电缆盘、工具箱、发电机、树与干草垛。每层按种子选择若干个，塞进靠墙角落，避开出生点、出口、物品和怪物出生格。
  - **第一人称持物手**：帧缓冲最后绘制一只跟着步伐摆动的方块手臂，始终握着手电筒；互动 / 使用物品 / 受击时手臂下摆，手电开关只改变亮度与手电光斑。
  - **粒子反馈**：拾取物品、出口解锁、手电逼退笑魇时喷出对应颜色的世界空间粒子。
- **v1.2.0 · 单文件 HTML 与 Windows 一键启动**：
  - `scripts/build-single.mjs` 会把 Vite 产出的哈希 JS / CSS 内联进 HTML，生成 `dist/index.html`、`play.html` 和 `后室回声_双击即玩.html`；页面不再引用外部 `/assets/*` 文件，`file://` 直接打开也能完整加载。
  - `启动游戏.bat` + `scripts/launch-game.ps1` 针对本机实际情况：优先调用已安装的 Edge，服务未运行时在后台启动 `node server/index.js` 并做健康检查，已运行时直接打开页面。
  - 离线单文件里的联机按钮会回退连接 `ws://127.0.0.1:8787/ws`；未启动服务时给出中文提示，不会卡住。
  - 新增 `scripts/e2e-standalone.mjs`：在 **Edge 无头模式 + 离线网络** 下直接打开 `后室回声_双击即玩.html`，检查内联样式生效、零外部请求、无渲染错误、单人可以移动与开手电，并验证源 `index.html` 在 `file://` 下会自动跳转到 `play.html`。
- **Canvas 2D 软件后备**：WebGL 不可用、显卡加速被禁用，或访问 `?renderer=canvas` 时，`src/game.js` 使用 Canvas 2D 的 `ImageData`、`putImageData` 与 `drawImage` 渲染同一套关卡：16×16 像素贴图、DDA 光线投射、公告板精灵、z-buffer、逐格灯光与粒子。它与 WebGL 版共享 `Room` 游戏逻辑、HUD 与联机协议。
- **画质档位**：WebGL 低配 / 均衡 / 清晰由 `V`（或暂停菜单“画质”按钮）即时切换；`?quality=low|medium|high` 强制档位。Canvas 后备沿用 42k / 64k / 108k 像素内部预算，`?renderer=canvas&quality=low` 可手动组合。
- **体积说明**：Three.js 被一起内联，v1.12.2 生产 JS 约 **873 kB**（gzip 约 **247 kB**），单文件 HTML 约 **970 kB**；全部资源都在本地，没有运行时 CDN / 外部请求。
- **玩法、联机与操作全部保留并扩充**：十四层关卡、**十三种原创谜题**、五类可携带消耗品、七类实体、房间联机、观战复活、触屏控制与完整失败 / 通关流程。

## 已实现内容

- **单人模式**：在浏览器内运行与服务端完全相同的 `Room` 权威模拟，零延迟、不需要网络，也不需要额外服务。
- **联机模式**：4 位房间码、最多 6 人、房主开局 / 重开、准备室、共享解谜进度、队友名牌与雷达、倒下后观战并在下一层复活、房主离开自动移交。
- **十五个关卡入口**（13 个主线章节 + Level ! / 红室两个特殊层；大厅 / 仓库 / 泳池 / 享乐层 / 办公层 / 商厦 / 停车场 / 空港 / 影院 / 医院等各有对应楼板，方庭、乐园与温室为开放方庭，血红回廊为约 1.16 km 的单格宽医院直廊，红室为 37×37 格红色死区）：

| 层级 | 主题 | 撤离条件 | 本层实体 | 地图尺寸 | 补给 |
| --- | --- | --- | --- | --- | --- |
| Level 0 · 潮湿大厅 | 黄色墙纸、潮湿地毯、荧光灯天花板 | **连锁配电盘**：3×3 Lights Out，翻转相邻电闸，全亮并网 | 潜行者 ×1、笑魇 ×1、无面者 ×1 | 35 × 35 格 | 杏仁水 ×3、电池 ×2、绷带 ×1、镇静剂 ×1、能量 ×1 |
| Level 1 · 废弃仓库 | 混凝土方块、白色灯板、警示条与通风格栅 | **盘点密码锁**：从便签条件推算 3–4 位数字密码 | 潜行者 ×1、笑魇 ×1、剥皮者 ×1、抓挠者 ×1 | 37 × 37 格 | 杏仁水 ×2、电池 ×2、绷带 ×1、镇静剂 ×1、能量 ×1 |
| Level 2 · 静谧泳池 | 青白瓷砖、天窗、水光与泳池异味 | **错位水泵管路**：旋转 4×4 管件，接通进水口与排水口 | 潜行者 ×2、笑魇 ×1、无面者 ×1、菌形巨怪 ×1、窗灵 ×1 | 39 × 39 格 | 杏仁水 ×3、电池 ×3、绷带 ×1、镇静剂 ×1、能量 ×1 |
| Level 3 · 青草方庭 | 露天蓝天、泳池、柱廊、木框窗屋、方块树 | **花园彩灯节律**：记住四色闪灯顺序并复现 | 潜行者 ×1、笑魇 ×1、派对客 ×2、死亡飞蛾 ×1 | 33 × 33 开放方庭 | 杏仁水 ×2、电池 ×2、绷带 ×1、镇静剂 ×1、能量 ×1 |
| Level 4 · 余晖乐园 | 粉紫黄昏、暖色夕阳、泳池与高柱、草地方块 | **游园翻牌机**：翻开并记住六对相同图案 | 潜行者 ×2、笑魇 ×1、派对客 ×1、无面者 ×1 | 35 × 35 开放方庭 | 杏仁水 ×2、电池 ×3、绷带 ×1、镇静剂 ×1、能量 ×1 |
| Level 5 · 享乐层 | 粉红糖果条纹 / 彩纸 / 像素笑脸墙、紫黑棋盘格、气球与礼物盒 | **生日蜡烛滑块**：3×3 滑块把数字 1–8 排回原位 | 潜行者 ×1、笑魇 ×1、派对客 ×4、无面者 ×1 | 35 × 35 格 | 杏仁水 ×3、电池 ×2、绷带 ×2、镇静剂 ×1、能量 ×2 |
| Level 6 · 静默办公层 | 冷白日光灯、灰蓝墙面、办公桌与文件箱 | **档案排序**：按“必须早于”线索排好五份档案 | 潜行者 ×1、笑魇 ×2、剥皮者 ×1、菌形巨怪 ×1、悲尸 ×1 | 37 × 37 格 | 杏仁水 ×2、电池 ×2、绷带 ×2、镇静剂 ×2、能量 ×2 |
| Level 7 · 血红回廊（Level !） | 深红应急灯与 EXIT 灯牌的 **1.16 km 单格宽医院直廊**、多组推床/药车障碍；内嵌桌面 `Level!音乐` | **无终端 — 一路狂奔**：从起点绕过障碍跑到尽头电梯；走廊 300 格，曲目 3 分 20 秒 | 派对客 ×6、潜行者 ×2、剥皮者 ×1、肢丛 ×1、笑魇 ×1（共 11 只） | 300 × 300 格（直廊约 1,164 m） | 杏仁水 ×1、电池 ×2、绷带 ×1、能量 ×2 |
| Level 8 · 无尽商厦 | 霓虹粉紫灯光、白瓷砖无尽回廊、荧光灯天花板 | **主机颜色推理**：用位置反馈推出四位不重复颜色密码 | 潜行者 ×2、笑魇 ×2、无面者 ×2、派对客 ×1、菌形巨怪 ×1、抓挠者 ×1 | 39 × 39 格 | 杏仁水 ×3、电池 ×3、绷带 ×1、镇静剂 ×1、能量 ×1 |
| Level 9 · 余温停车场 | 沥青车位线与橙色车道线、混凝土墙上的 **P 车位牌 / 转向箭头 / 黄黑警示带**、外露管线天花板；停放车、路锥、轮胎堆、路障 | **保险丝配平**：挑出合计正好等于目标安培数的保险丝 | 潜行者 ×2、笑魇 ×1、无面者 ×1、剥皮者 ×1、菌形巨怪 ×1 | 39 × 39 格 | 杏仁水 ×3、电池 ×3、绷带 ×3、镇静剂 ×2、能量 ×3 |
| Level 10 · 晨雾温室 | 玻璃格 / 藤蔓 / 叶片 / 种植槽墙、泥土与苔藓地、石板小径；**钢架玻璃房 + 双坡屋顶肋梁 + 两只抬高花圃 + 彩色花丛 + 薄雾**，专门替换旧泳池场景 | **花圃数织**：按行列连续数字浇水，补全 4×4 花圃 | 潜行者 ×1、笑魇 ×2、派对客 ×2、无面者 ×2、死亡飞蛾 ×1 | 35 × 35 开放方庭 | 杏仁水 ×3、电池 ×2、绷带 ×2、镇静剂 ×2、能量 ×2 |
| Level 11 · 空港候机厅 | 金属壁板、大型舷窗、**黑底航班显示牌**、蓝底登机箭头标、蓝金导引地砖 / 深蓝地毯、嵌入式灯盘；联排候机椅、航班牌立台、行李车、隔离带 | **登机口译码**：用等式与大小线索推四个符号，译出四位口令 | 潜行者 ×2、笑魇 ×2、派对客 ×1、剥皮者 ×2、菌形巨怪 ×1 | 39 × 39 格 | 杏仁水 ×3、电池 ×3、绷带 ×2、镇静剂 ×2、能量 ×3 |
| Level 12 · 午夜影院 | 红丝绒褶壁、金框**原创电影海报**、暖色壁灯、暗红墙体；星纹红地毯 / 深色拼砖、暖色筒灯天花板；丝绒座椅、胶片推车、爆米花车、海报架 | **放映机校片**：三卷胶片各找出唯一一帧错帧 | 潜行者 ×2、笑魇 ×2、无面者 ×2、派对客 ×1、剥皮者 ×1、窗灵 ×1 | 37 × 37 格 | 杏仁水 ×3、电池 ×2、绷带 ×2、镇静剂 ×2、能量 ×3 |
| Level 13 · 白夜医院 | 浅绿瓷砖墙、**病房门、绿色十字标牌、隔帘**；淡绿方格 / 水磨石地面与导诊线；白绿灯盘天花板；病床、输液架、隔帘屏风、药车 | **配药量杯**：用三只量杯量出准确的目标毫升数 | 潜行者 ×2、笑魇 ×2、无面者 ×1、剥皮者 ×2、菌形巨怪 ×1、悲尸 ×1 | 39 × 39 格 | 杏仁水 ×3、电池 ×3、绷带 ×3、镇静剂 ×3、能量 ×2 |
| Level 0.1 · 红室（特殊） | 暗红霉墙、蘑菇簇、霉斑菌落与暗房红灯 | **无出口 / 无谜题 / 无敌对实体** | — | 37 × 37 格 | 杏仁水 ×2、电池 ×2、绷带 ×1、镇静剂 ×1、能量 ×1 |

- **谜题终端与物品**：除第 7 层 Level ! 外，13 个解谜层各自使用一种不同的原创谜题（共 13 种机制，随地图种子重新生成题面）；第 7 层是纯逃生追逐（见上表与下文）。保险丝、门禁卡不再是当前关卡的目标或掉落。可选补给为杏仁水、电池、绷带、镇静剂、能量饮料（个人消耗品，各最多携带 3 个）。
- **实体（七种）**：
  - **潜行者**：瘦骨嶙峋的黑毛四足实体，全白无瞳孔眼、长爪、脊刺与双排细牙；听脚步声、看视线与手电光，A* 寻路追击，近身撕咬造成 24 点生命与 14 点理智伤害。
  - **笑魇**：**v1.11 重做为黑暗中悬浮的一张笑脸**——无瞳孔白光眼＋弧形亮白牙，身后仅有半透明暗雾，没有可见的躯体；被手电正对照住约 1.55 秒后退散 18 秒。
  - **派对客 / 剥皮者 / 无面者 / 菌形巨怪（Bacteria, Howler）/ 肢丛**：分别具备群追、静止伪装暴起、纯理智凝视、远程视听重击、Level ! 永不停步追击五种不同行为，配置与模型见上文「七种实体」。它们的数据由 `MONSTER_PROFILES` 统一描述，地图按 `partygoers / skinstealers / facelings / bacterias / clumps` 字段生成。
- **生存系统**：生命、理智、体力、手电电量；低血量 / 低理智触发渐强的视觉与音效反馈；理智归零后持续掉血。
- **引导系统**：默认只显示精简目标与生命条；完整模式（`H`）提供顶部罗盘、出口方向箭头与距离、实时探索雷达、动态交互提示、目标清单、队内状态条、体力 / 理智 / 电量。
- **完整流程**：开始菜单与层级预览 → 联机准备室 → 游戏 → 暂停 → 失败重试 / 通关结算 → 再次探索 / 返回主菜单。
- **触屏适配**：虚拟摇杆、拖动视角、互动 / 手电 / 消耗品 / 蹲跑 / **跳** / 暂停按钮；谜题面板中的灯格、数字键、管件、彩灯、卡牌、色钮都可以直接点按；手机竖屏布局已适配。
- **程序化音频**：环境嗡鸣、三种地面脚步、手电开关、拾取与使用物品、潜行者低吼、笑魇低语、受击、心跳、失败与通关音乐全部由 Web Audio 合成，没有外部音频文件。

![十四层 · 八种解谜：Level 0 的 3×3 连锁配电盘](docs/screenshots/18-puzzle-lightsout.png)

![联机游戏：与队友会合](docs/screenshots/06-coop-explore.png)

## 快速开始

**直接用浏览器玩**：双击 `启动游戏.bat`（自动用 Edge 打开并管理服务），或直接双击 `后室回声_双击即玩.html`（无需服务、无需联网的单人版）。

需要命令行或部署到其他电脑时：**Node.js 20 或更高版本**（开发时使用 Node 26），以及最新版 Edge / Chrome / Firefox。默认高画质渲染需要浏览器提供 **WebGL 2** 并开启硬件加速（这台电脑的 Intel UHD Graphics 620 在 Edge / Chrome 上已验证可用）；如果没有 WebGL 或未开启硬件加速，会自动退回 Canvas 2D 软件光栅。地址加 `?renderer=canvas` 可强制使用 Canvas 后备。

```bash
cd backrooms-echo
npm install
npm run build
npm start
```

打开终端输出的地址：**http://localhost:8787**。

- 交付包中已经带有构建好的 `dist` 与单文件 HTML，解压后就可以直接双击 `.bat` 或 HTML；只有要从源码重新构建时才需要 `npm install` 再 `npm run build`。
- `npm run build` 现在会先执行 Vite 构建，再运行 `scripts/build-single.mjs` 生成三个完全自包含的 HTML 入口。
- `npm start` 同时提供静态页面与 WebSocket 服务（默认端口 `8787`）。
- 修改端口：`PORT=9000 npm start`；PowerShell 下为 `$env:PORT=9000; npm start`。
- 开发模式（后端 + Vite 热更新，页面在 `http://localhost:5173`）：

```bash
npm run dev
```

## 如何联机

1. 房主启动服务后，在自己的浏览器打开页面，点击 **创建联机房间**，获得 4 位房间码。
2. 同一局域网 / 同一公网部署地址下的朋友打开同一个页面地址，输入称呼与房间码，点击 **加入房间**。
3. 房主在准备室点击 **进入后室**，所有已加入的玩家会同步进入同一局游戏。

局域网联机要点：

- 朋友需要访问 **运行服务那台电脑的局域网 IP**，例如 `http://192.168.1.23:8787`，而不是他们自己的 `localhost`。
- Windows 第一次启动时请允许 Node.js 通过防火墙，并确保 TCP `8787` 端口可达。
- 游戏服务器只监听一个端口，静态资源和 WebSocket（路径 `/ws`）共用它，不需要额外开端口。

部署到公网时，需要一台能运行 Node.js 且支持 WebSocket 的服务器（VPS、Railway、Render、Fly.io 等均可）。使用 Nginx / Caddy 反向代理时，请为 `/ws` 开启 Upgrade 支持；页面在 HTTPS 下会自动改用 `wss://`。**纯静态托管（如仅 GitHub Pages）无法提供联机房间**，但单人可以正常运行（直接托管 `dist/` 即可）。

联机规则：

- 任一玩家解开本层谜题后，全队共享完成状态：任务 chip 变绿、出口通电、目标箭头指向撤离点；其他队友不需要重复解同一题。谜题本身的数据和答案每局由种子生成，答错可以重试，不会让队伍失败。
- 出口解锁后，任意存活玩家在门前按 `E` 即可带领全队进入下一层。已经倒下的玩家会在下一层以 100 点生命复活；杏仁水和电池会保留，手电电量补满。
- 倒下的玩家进入旁观界面，可以等待队友带自己进入下一层，也可以离开房间。
- 所有玩家都倒下时探索失败；房主可以重试本层或开始新一轮。若房主离开，房主身份会自动移交给下一位玩家。
- 对局开始后不接受中途加入；服务器内存中只保留当前房间，不提供账号、云端存档、聊天或语音，重启服务会清空所有房间。

## 开发者模式（选层直玩）

主菜单右侧的「生存档案」卡片底部有一个 **开发者模式** 开关（滚动档案卡时它固定在底部）。它关闭时整个区域只有一个很小的开关和说明；打开后卡片里会出现一条按钮：**“从 L5 · 享乐层 直接开始 →”**，按钮文字跟随上方层级标签页（L0–L13）的当前选中项。

1. 在主菜单的层级标签里点选想玩的层（如 L5 享乐层、L7 血红回廊、L8 无尽商厦或 L13 白夜医院）。
2. 打开 **开发者模式** 开关，点击随后出现的「从 Lx · 层名 直接开始」按钮。
3. 也可以在游戏暂停时使用新增的 **DEV · 开发者模式** 工具：下拉选择层级，再点“跳到此层”。这会放弃当前单人进度，以 100 生命 / 100 理智 / 100 电量、空背包从所选层重新开始。
4. 开关状态会保存到浏览器 `localStorage`；也可以直接打开带参数的地址：`?dev=1` 自动开启，`?dev=0` 强制关闭。例如：`http://127.0.0.1:8787/?dev=1`。

开发者模式只影响**本地单人**的开局层级。它不会改变该层的地图、谜题答案、怪物强度或通关规则（从 L7 直接开始仍然要在 Level ! 里跑赢 10 只追击者与 1 只埋伏的笑魇；从 L13 通关后结算为 `14 / 14`）。联机房间不提供开发者跳层：联机仍从 L0 正常开始。若开关无法写入 `localStorage`（如在无痕模式中禁用了本地存储），它仍会在当前页面标签关闭前有效。

![开启开发者模式后，档案页底部会显示“从 L5 · 享乐层 直接开始 →”](docs/screenshots/29-dev-mode.png)

![直接进入选中的享乐层单人探索（HUD 显示 LEVEL 5 / 08）](docs/screenshots/30-dev-mode-start.png)

## 操作说明

### 桌面端

| 按键 | 功能 |
| --- | --- |
| `W` `A` `S` `D` / 方向键 | 移动 |
| 鼠标 | 观察四周（点击开始 / 继续按钮后自动锁定指针） |
| `Space` | 跳跃：短促起跳并受重力落回地面；联机时队友能看到（不能穿墙或躲避近战） |
| `Shift` | 奔跑，消耗体力，脚步声可传出约 9 米；**被实体主动追击时无限体力**，可以一直冲刺逃生 |
| `C`（按住） | 蹲伏，脚步更轻，更难被潜行者看见 |
| `E` | 拾取附近物品 / 操作出口门 |
| `F` | 开关手电筒（消耗电量） |
| `1` / `2` / `3` / `4` / `5` | 默认：杏仁水 / 电池 / 绷带 / 镇静剂 / 能量饮料；可在暂停菜单「快捷键」中改绑（共 8 项可改，保存到本地） |
| `Q` `R` `Z` `X` `G` | v1.12 旧道具键；v1.13 默认改为数字键，仍可在快捷键面板中把任意动作改回这些键 |
| `Tab` | 联机阵亡观战或过层切入时，切换到下一名活着的队友；也可点击屏幕顶部「切换视角」 |
| `M` | 清爽模式下展开完整界面并显示探索雷达；完整模式下开关探索雷达 |
| `V` | 切换画质：低配 / 均衡 / 清晰（实时生效） |
| `H` | 切换清爽（默认）/ 完整 HUD；完整 HUD 才显示罗盘、雷达、四项状态条与 SIGNAL 面板 |
| `Esc` | 释放鼠标并暂停；单人模式暂停模拟，联机模式继续运行 |

鼠标左键点击“开始 / 继续探索”才会捕获指针；首次进入时请允许浏览器锁定鼠标。手电筒没电时按默认 `2` 更换电池，没有电池时手电无法打开。暂停菜单底部也会显示当前画质与内部分辨率，并提供可点击的“切换画质”与「快捷键」按钮（改绑时点动作再按新键，Esc 取消，冲突键互换，刷新保留）。

### 触屏端

- 左下角虚拟摇杆移动；在屏幕右侧空白区域拖动来观察四周。
- 右下角按钮：**互动**（`E`）、**灯**（手电）、**水**（杏仁水）、**电**（电池）、**蹲 / 跑**（点按切换）、**跳**（跳跃）、**Ⅱ**（暂停）。
- 触屏设备不会请求鼠标锁定，直接从主菜单点击“开始单人探索”即可进入；画质可在暂停菜单里用“切换画质”按钮调整。
- 手机竖屏布局已适配；推荐横屏或较新的手机浏览器。

### 生存手册

主菜单和暂停界面都能看到操作提示；主菜单的“操作指南”还包含物品、实体与联机说明。

![操作指南](docs/screenshots/10-handbook.png)

## 玩法细则

### 撤离

1. 看左上角的「还需要」与「最近目标 ↑ ××m」：箭头通常指向本层唯一的**谜题终端**（每局按种子生成不同题面）。雷达（`M` 展开完整 HUD）上的菱形光点就是终端位置；不用沿路找保险丝、门禁卡、阀门或发电机。
2. 靠近发光的终端，准星对准按 `E` 打开谜题面板。面板上方有本题的规则与线索：L0 是 3×3 连锁电闸，L1 是数字推理密码锁，L2 是旋转管道连通，L3 是记忆彩灯顺序，L4 是翻牌配对，L5 是生日数字滑块，L6 是按相对先后线索归档，L8 是 Mastermind 颜色推理。用鼠标直接点按操作；答错可无限重试，面板会给出反馈（重播、清空、位置提示等）。
3. **L7 血红回廊（Level !）是唯一例外**：出口已解锁，没有谜题终端。你从一条约 **1.16 公里**长的单格宽医院直廊起点（第 7 格）起跑，身后有 **十只追击者**：派对客 ×6、潜行者 ×2、剥皮者 ×1、肢丛 ×1，全都从一开始就在追；走廊前方还埋伏着一只笑魇，另有 8 扇侧门（其中一扇红叉门后是 6 只笑魇）。按住 Shift 沿走廊绕过推床和药车跑到尽头，按 `E` 进门。整段追逐保持肾上腺素、体力无限，但停下会被咬死；约 3 分 20 秒的 `Level!音乐` 会随关卡播放，离开或暂停即停，若跑得慢会继续循环到抵达电梯。这组数字由 `shared/config.js` 的 L7 配置决定，主菜单档案、帮助与本节保持一致。
4. 打开面板时**单人模拟暂停**、联机服务器继续运行；关闭/解开面板后会重新锁定鼠标（若浏览器要求用户手势，则显示“继续探索”按钮）。谜题解开后出口门亮起绿光并自动解锁，跟随箭头走到门前按 `E`。最终的通关结算显示 `14 / 14`。

### 七种实体

v1.11 把实体从两种扩充到 **七种**，并全部使用 `shared/room.js` 的同一个权威状态机校验。完整外观 / 行为表、七张实机模型图和 Level ! 尸潮图见上方「七种实体（v1.11 重做）」。要点：

- **潜行者（Hound）**：9.5 m  Sight（蹲伏 5.6 m），奔跑 9.2 m / 行走 4.3 m / 蹲行 1.25 m 可听见；4.55 m/s 追击、24 伤害，丢失目标约 5 秒后回巡游。被它主动追击时体力无限。
- **笑魇（Smiler）**：**没有可见的身体**。3D 模型只是一张飘浮的白眼＋白牙笑脸，后方暗雾不参与碰撞；Canvas 后备也重画为同一张脸。8.2 m（低理智 11 m）醒来缓慢追击；手电正对照住约 1.55 秒会 `retreat=18s`，被照住时无法移动和攻击。
- **派对客（Partygoer）**：10.2 m 视野、3.95 m/s、16 伤害、alert 6.2 秒；和潜行者一样巡逻 + 听觉追击，但速度更慢、数量更多。Level ! 六只成组。
- **剥皮者（Skin-Stealer）**：`mode='disguised'` 时完全静止；进入 6.6 m 视线才 chase，5.08 m/s、30 伤害、7.5 秒后重新伪装。网络快照带 `disguised` 标志。
- **无面者（Faceling）**：不造成生命 / 理智的直接攻击，`_updateFaceling` 在 10 m 内视线看到玩家会切 `stare` 并缓慢靠到 2.7 m；6.5 m 内 LOS 时每秒消耗 3.1 理智。它不会被算作“被追”，所以不会给玩家无限体力。
- **菌形巨怪（Bacteria / Howler）**：12.8 m 视距（蹲伏 9.2 m）、4.12 m/s、32 伤害、alert 9 秒，噪音倍率 1.35；长着线束触须和竖口。
- **肢丛（Clump）**：Level ! 专属。`relentless` 标记让 alert 不衰减，基础 5.18 m/s、45 伤害、1.8 m 攻击距离；即便你切断视线，它也会一直走向你最后出现的位置。作为 v1.18 初始尸潮成员时速度改由追猎间距决定（见下）。

Level ! 的出生点在走廊第 7 格（服务支路接入口前方 **24 m**），十只追击者按三列排在身后立即进入 chase；笑魇保留地图中的埋伏点。联机时队友在同一格附近横向错开。v1.17 把直廊扩至 300 格（1,164 m）、8 扇侧门和 54 个半幅障碍。v1.18 起这十只尸潮与红叉房 6 只笑魇都是“持续追猎者”（`runChaser`）：整段逃跑中始终锁定最近存活玩家，不会因距离、视线或 4.2 秒警戒衰减放弃；速度按与目标的间距实时调整——落后时加速（尸潮上限 8.6 m/s、笑魇上限 8.0 m/s），追近后尸潮贴着约 6 m、笑魇约 4.5 m。模拟中尸潮在 9 秒后位于身后约 6.4 m；停步约 1 秒就会被压进尸潮攻击距离，红叉房 6 只笑魇也会在停下后约 1 秒逼近 2 m。v1.18 的真实键盘完整冲刺复测 **205.1–206.3 秒 / 100 HP**，整段保持 `chased=true`、体力 100；按理论 5.8 m/s 直线速度约 200.7 秒，与 200.5 秒的桌面曲目对齐。站着不动仍会在 20 秒内被追上（单元测试单独验证）。旧版本的 3.2 m 出生点会让玩家在 5.18 m/s 的肢丛面前跑不掉，v1.12 已修复。

### 谜题终端

除 Level ! 外每层只有一台谜题终端（墙上的配电盘 / 密码锁 / 泵控盘，或靠墙的落地灯台 / 翻牌机 / 蛋糕台 / 档案台 / 主机）。按 `E` 不再直接完成任务，必须解开对应谜题；服务器只接受通过 `checkPuzzle()` 的答案。每层谜题类型、数据与解法均由 `shared/puzzles.js` 按地图种子生成，所以同一层重开会换题，但布局与答案始终自洽。Level ! 没有终端，出口始终通电。

| 层级 | 谜题类型 | 规则与反馈 |
| --- | --- | --- |
| Level 0 · 潮湿大厅 | `lightsout` 连锁配电盘 | 3×3 九格；点一格会翻转它和正交相邻的电闸。全亮自动并网；同一格按两次等于没按，可从剩一两个暗灯的位置倒推 |
| Level 1 · 废弃仓库 | `keypad` 盘点密码锁 | 从便签里用算术 / 盘点顺序推出 3–4 位数字，用面板数字键盘输入（也支持键盘数字 / Backspace / Enter）；错码清空并抖动提示 |
| Level 2 · 静谧泳池 | `pipes` 错位水泵管路 | 4×4 管件；每点一下顺时针转 90°，SVG 管口随之重画。入水口（左上，青绿）与排水口（右下，橙色）一旦通过互相匹配的管口连通就自动完成；可提前接通，不要求所有格都“看起来对” |
| Level 3 · 青草方庭 | `simon` 花园彩灯节律 | 四色灯自动依次闪烁 4 次；闪完后按同样顺序点 2×2 色灯。按错或超时会重播灯序，可点「重播灯序」；进度保留在本次面板 |
| Level 4 · 余晖乐园 | `pairs` 游园翻牌机 | 12 张卡牌（六种图案 ×2）；每次翻两张，相同留在场上、不同在 700 ms 后盖回。全部 6 对配对后自动完成 |
| Level 5 · 享乐层 | `sliding` 生日蜡烛滑块 | 3×3 数字滑块（1–8 + 空格）。每次点击空格旁相邻的一格交换；把盘面排成 1 2 3 / 4 5 6 / 7 8 □ 后自动完成。每局由 solved 状态随机滑 42 步生成，保证可解。 |
| Level 6 · 静默办公层 | `ordering` 档案排序 | 给出几条“档案 X 必须早于档案 Y”的相对线索；点击 A–E 依次放入五个槽位后「验证顺序」。错误会被退件、清空重排；线索中的相邻链保证唯一全序。 |
| Level 7 · 血红回廊（Level !） | **无谜题（`escapeRun`）** | 没有终端与任务；出口从开局就解锁，但必须沿 U 形长廊一路跑到尽头。**10 只追击者**（派对客 ×6、潜行者 ×2、剥皮者 ×1、肢丛 ×1）从身后立即追击，另有 1 只笑魇埋伏在走廊中段。不要停，按住 `Shift`。 |
| Level 8 · 无尽商厦 | `mastermind` 主机颜色推理 | 5 色选 4 个且互不重复；从 5 个色钮选满四个位置后「提交猜测」。历史会列出每一行的四色与反馈：● 位置和颜色都正确、○ 颜色正确但位置错；完全正确后自动解锁 |
| Level 9 · 余温停车场 | `fuses` 保险丝配平 | 8 根保险丝显示安培数；点击选中或取消，实时显示合计与还差多少 A。选中子集之和必须正好等于目标（多一根少一根都不行），按「接通应急回路」。 |
| Level 10 · 晨雾温室 | `garden` 花圃数织 | 4×4 二值数织：行 / 列边缘给连续浇水段的数字（如 2·1）。点格浇水，提交时服务端按完整行列 run-length 校验，任何满足线索的图案都接受。 |
| Level 11 · 空港候机厅 | `cipher` 登机口译码 | 四个符号 ▲●■◆ 对应四个不同的 1–9 数字。等式和大小 / 奇偶线索保证唯一映射（生成时穷举 3024 种映射筛到唯一）；把显示的四符号按顺序输入为四位数字口令。 |
| Level 12 · 午夜影院 | `frames` 放映机校片 | 三卷胶片每卷 6 帧，其中 5 帧相同。不同之处按卷分别为：图案不同、图案倾斜、缺失右下角圆点角标。点出三卷错帧；点错会从第一卷倒带。 |
| Level 13 · 白夜医院 | `pouring` 配药量杯 | 三只容量不同、无中间刻度的量杯；按钮支持接满、倒空、A/B/C 六向互倒，并有 **撤销上一步** 与 **全部倒空重置**（记录在 `pourHistory`，每一步可回退）。让任意一只杯里正好剩目标 mL 即完成；服务端用 BFS 验证该状态确实可达。14 层最终结算 `14 / 14`。 |

安装方式沿用 v1.7：墙装终端（配电盘 / 密码锁 / 泵控盘）贴在墙面上 eye height 并带法线，落地终端靠墙摆放。面板打开时单人模拟暂停，联机服务器继续运行；任一玩家解出后服务器通过 `task` 事件广播，所有客户端任务 chip 完成、出口通电、目标箭头改指撤离点。面板支持鼠标、键盘数字输入（密码题）与触屏点击。

### 物品

| 物品 | 效果 | 携带上限 |
| --- | --- | --- |
| 杏仁水 | 按 `Q`：恢复 45 理智 + 15 生命 | 3 |
| 电池 | 按 `R`：恢复 45 手电电量 | 3 |
| 绷带（新增） | 按 `Z`：恢复 35 生命 | 3 |
| 镇静剂（新增） | 按 `X`：恢复 40 理智 | 3 |
| 能量饮料（新增） | 按 `G`：体力回满 + 7 秒冲刺速度 ×1.18（被追时无限体力已满，不再叠加） | 3 |

解谜不需要拾取任何物品：除 Level ! 外，出口完全由谜题解锁；Level ! 则靠跑。每层会按配置生成 1–3 瓶杏仁水、2–3 节电池，以及 0–2 个新道具（新层刷得更多，具体数量见上方关卡表与主菜单档案的「可能发现」）。新道具有专属 3D 模型、Canvas 像素图与底部 HUD 槽位；HUD 槽位可以直接点击或触屏使用，槽位数字为 0 时会变暗。旧版保险丝、门禁卡字段兼容保留（各层设为 0 / false），但当前关卡不再生成或要求它们。

## 七种实体（v1.11 重做）

| 实体 | 外观 | 行为与应对 | 出现 |
| --- | --- | --- | --- |
| **潜行者 The Hound** | 黑色长毛四足猎手、白眼、双臂与小头骨；原有的有机低模 | 靠 9.5 m 视线与奔跑 / 手电噪音追踪，速度 4.55 m/s、24 伤害；蹲行可降低被发现距离 | 几乎每层 |
| **笑魇 The Smiler** | **重做为悬浮的发光笑脸**：无瞳孔白眼＋21 对尖牙的弧形咧嘴，没有头骨 / 躯干 / 四肢；身后 5 片半透明暗雾与拖尾 | 正常光线下缓慢逼近；手电正对照住约 1.55 秒即晕眩并退散 18 秒；会消耗理智 | L0 起多层的阴影里；L7 走廊中段埋伏 |
| **派对客 The Partygoer** | 亮黄皮肤高瘦人形、尖顶粉帽、墨黑卡通笑脸与白牙；带牙的手里攥着粉 / 青两只气球 | 成群站立巡逻，10.2 m 视野，3.95 m/s 一起追，16 伤害；Level ! 有 6 只 | L3、L4、L5 享乐层、L7、L8、L10–L12 |
| **剥皮者 The Skin-Stealer** | 灰白瘦长人形，没有眼睛；一整条带两排尖牙的裂口从下巴一直延伸到腹部 | 平时 `disguised` 静止伪装；玩家进入 6.6 m 视线即暴起，5.08 m/s、30 伤害、追击 7.5 秒；会重新伪装 | L1、L6、L7、L9、L11–L13 |
| **无面者 The Faceling** | 旧西装成年人体形；整张脸与头部是一片光滑、没有五官的皮肤 | 不追不咬也无物理伤害；看见你时缓慢靠近至 2.7 m，6.5 m 内视线连通每秒掉 3.1 理智 | L0、L2、L4、L5、L8、L9、L10、L12、L13 |
| **菌形巨怪 The Bacteria（Howler）** | 高瘦钢灰人形；双手是 5 条 TubeGeometry 线状触须，胸口一张带两排牙的竖嘴 | 视距 12.8 m、听力最强，4.12 m/s，追 9 秒，近身 32 伤害；手电与奔跑会让它更早发现你 | L2、L6、L8、L9、L11、L13 |
| **肢丛 The Clump** | 暗红肉团：三颗嵌在肉里的小头骨、六条长短不一的残肢、中央一张巨大的上下牙嘴 | Level ! 的 relentless 追击者：5.18 m/s、45 伤害、永不放弃目标；玩家纯冲刺 5.8 m/s，不能停 | Level !（L7） |

![笑魇：现在是黑暗里悬浮的发光笑脸，不再是黑色瘦长人形](docs/screenshots/36-entity-smiler.png)

![潜行者](docs/screenshots/37-entity-hound.png)
![派对客](docs/screenshots/31-entity-partygoer.png)
![剥皮者](docs/screenshots/32-entity-skinstealer.png)
![无面者](docs/screenshots/33-entity-faceling.png)
![菌形巨怪 / Howler](docs/screenshots/34-entity-bacteria.png)
![肢丛](docs/screenshots/35-entity-clump.png)

![Level !：按真实出生点（第 7 格）冻结尸潮后回望——派对客、潜行者和剥皮者等 10 只追击者在约 24 m 外的红灯中；笑魇在前方拐角埋伏，不在这张画面里](docs/screenshots/38-level7-horde.png)

### 更多实机截图

![Level 0 连锁配电盘：3×3 Lights Out 谜题面板](docs/screenshots/18-puzzle-lightsout.png)

![Level 1 盘点密码锁：条件推理与数字键盘](docs/screenshots/19-puzzle-keypad.png)

![Level 2 水泵管路：旋转 SVG 管件接通入水口和排水口](docs/screenshots/20-puzzle-pipes.png)

![Level 3 花园彩灯节律：记住灯序后按同一顺序点亮](docs/screenshots/21-puzzle-simon.png)

![Level 4 游园翻牌机：找出六对相同的图案](docs/screenshots/22-puzzle-pairs.png)

![Level 8 主机颜色推理：用位置反馈推出四位密码](docs/screenshots/23-puzzle-mastermind.png)

![Level 5 · 享乐层：糖果条纹、彩纸与笑脸墙，新道具槽位在底部](docs/screenshots/24-fun.png)

![Level 5 生日蜡烛滑块：3×3 数字滑块谜题](docs/screenshots/27-puzzle-sliding.png)

![Level 6 · 静默办公层：冷白日光灯与档案台](docs/screenshots/25-office.png)

![Level 6 档案排序：按“必须早于”的相对线索排好五份档案](docs/screenshots/28-puzzle-ordering.png)

![Level 7 · 血红回廊 Level ! 真实开局：玩家在 U 形走廊第 7 格、镜头朝出口；十只追击者在身后约 24 m 处，笑魇埋伏在前方拐角（回望画面见 38 号调试图）](docs/screenshots/26-level-bang.png)

![靠近谜题终端时的 3D 提示：墙上的连锁配电盘](docs/screenshots/15-breaker-task.png)

![Level 4 · 余晖乐园：粉紫黄昏、暖色夕阳与露天泳池，翻牌机靠在墙边](docs/screenshots/16-carnival.png)

![Level 8 · 无尽商厦：霓虹粉紫瓷砖回廊，主机终端在走廊深处](docs/screenshots/17-mall.png)

![Level 9 · 余温停车场：暖橙钠灯下的无尽车库](docs/screenshots/39-parking.png)

![Level 10 · 晨雾温室：开放庭院与晨雾绿光](docs/screenshots/40-greenhouse.png)

![Level 11 · 空港候机厅：冷蓝瓷砖与值机走廊](docs/screenshots/41-airport.png)

![Level 12 · 午夜影院：暗红壁灯与红绒毯回廊](docs/screenshots/42-cinema.png)

![Level 13 · 白夜医院：漂白绿白灯光的无尽病房](docs/screenshots/43-ward.png)

![Level 9 · 余温停车场专属机关：保险丝配平——挑出合计正好等于目标 A 的保险丝](docs/screenshots/44-puzzle-fuses.png)

![Level 10 · 晨雾温室专属机关：4×4 花圃数织——按行列连续数字浇灌浇水格](docs/screenshots/45-puzzle-garden.png)

![Level 11 · 空港候机厅专属机关：登机口译码——用等式和大小线索推出四个符号并输入四位口令](docs/screenshots/46-puzzle-cipher.png)

![Level 12 · 午夜影院专属机关：放映机校片——每卷六帧找出唯一错帧](docs/screenshots/47-puzzle-frames.png)

![Level 13 · 白夜医院专属机关：配药量杯——用三只无中间刻度的量杯量出目标毫升数](docs/screenshots/48-puzzle-pouring.png)

![Level 9 专属装置：保险丝与电表配电箱（不再是旧 breaker 的换名）](docs/screenshots/49-task-ampbox.png)

![Level 10 专属装置：4×4 花圃数织滴灌盘，在温室花圃旁](docs/screenshots/50-task-seedbed.png)

![Level 11 专属装置：带航班屏幕与闸机柱的登机口译码器](docs/screenshots/51-task-gate.png)

![Level 12 专属装置：双胶片盘与镜头的放映机校片台](docs/screenshots/52-task-projector.png)

![Level 13 专属装置：三只输液袋与配药车组成的配药量杯台](docs/screenshots/53-task-infusion.png)

![v1.13.0 Level ! 新增的 CC0 幽灵贴图追击者近景：非笑魇追击者统一为四帧公告板，笑魇保留 3D 笑脸](docs/screenshots/54-level7-chase-sprites.png)

![v1.13.0 Level ! 走廊侧面的红叉门（打开前为实心门板，挡住后面的房间）](docs/screenshots/55-level7-xdoor-closed.png)

![v1.13.0 打开红叉门后，房间里出现 6 只笑魇](docs/screenshots/56-level7-xdoor-smilers.png)

![v1.13.1 Level ! 的真实单格宽医院直廊：吊顶 EXIT 灯、推床障碍与尽头的电梯](docs/screenshots/26-level-bang.png)

![v1.13.1 Level ! 尽头的撤离电梯：钢门、楼层指示灯与 EXIT 牌，通电后门会滑开](docs/screenshots/57-level7-elevator.png)

![v1.13.1 泳池层的撤离管道：圆形法兰管口（这是实际出口，不是墙上提示）](docs/screenshots/58-exit-pool-pipe.png)

![v1.13.1 办公层的撤离电梯](docs/screenshots/59-exit-office-elevator.png)

![v1.13.1 方庭层的撤离门：钢框 + 红门 + EXIT 牌](docs/screenshots/60-exit-courtyard-door.png)

![v1.13.2 L0.1 红室：暗红墙面、暗房红灯与“无路可逃”的 SPECIAL 状态](docs/screenshots/61-red-room-explore.png)

![v1.13.2 红室幽暗角落里的红伞蘑菇簇与霉斑](docs/screenshots/62-red-room-mushrooms.png)

![出口已解锁](docs/screenshots/03-exit-open.png)

![通关结算](docs/screenshots/04-victory.png)

![联机准备室](docs/screenshots/05-coop-lobby.png)

![废弃仓库中的笑魇](docs/screenshots/07-smiler.png)

![方块潜行者](docs/screenshots/08-hound.png)

![触屏界面](docs/screenshots/09-mobile.png)

![静谧泳池预览](docs/screenshots/11-pool-preview.png)

![青草方庭：蓝天、草地与木框窗方块建筑](docs/screenshots/13-courtyard.png)

![默认清爽 HUD 下的废弃仓库](docs/screenshots/14-warehouse-clean.png)

## 低配与画质设置

### 默认：WebGL 3D 档位（`V` 切换）

- 启动时先探测 WebGL 2：可用就使用 Three.js 真 3D（默认）；不可用或初始化失败会自动退回 Canvas 2D 软件光栅。
- 浏览器报告 CPU 核心数 `<= 4` 或设备内存 `<= 4 GB` 时自动选 **低配**，否则默认 **均衡**（本机 i5-8265U / 7.8 GB 报告为均衡）。
- 页面地址带 `?quality=low`、`?quality=medium`、`?quality=high` 可强制指定档位；进入游戏后按 `V` 或在暂停菜单点击“画质”按钮循环切换，选择保存到 `localStorage`，实时生效、不断线。
- 想强制使用 Canvas 2D 后备（即使 WebGL 可用）：地址加 `?renderer=canvas`。

| WebGL 画质 | 像素比（相对 CSS 像素） | 阴影 | 动态点光源 | 适用场景 |
| --- | --- | --- | --- | --- |
| 低配 | 0.72× | 关闭 | 3 | 集显 / 高分辨率屏 / 追求更流畅 |
| 均衡 | 1.0×，DPR 上限 1 | 露天太阳阴影 1024 PCF Soft | 6 | 默认，本机 1440×900 实测 38–52 fps |
| 清晰 | 1.35×，DPR 上限 1.35 | 露天太阳阴影 2048 PCF Soft | 8 | 性能富余时更细腻 |

WebGL 场景中的点光源是实时灯池：每帧挑选离玩家最近的 N 盏灯（低 / 均衡 / 清晰分别为 3 / 6 / 8）。露天太阳的方向阴影只在均衡 / 清晰启用；室内没有实时阴影，靠半球光、点光源与雾营造阈限走廊的氛围。第一人称手电是一盏真实的 SpotLight（方向与视角一致）。

### WebGL 不可用时的 Canvas 2D 后备

- 当 WebGL2 不可用、浏览器禁用显卡加速，或强制 `?renderer=canvas` 时，使用原来的 Canvas 2D 软件光线投射渲染器。它共享同一套 `Room` 逻辑、十四层关卡、谜题终端、新道具、七种实体贴图、HUD 与联机协议，只是画面由 CPU 像素光栅绘制。
- Canvas 后备的内部像素预算与分辨率（1280×720 视口）：

| Canvas 后备档位 | 内部像素预算 | 内部分辨率（约） |
| --- | --- | --- |
| 低配 | 42,000 像素 | 273 × 154 |
| 均衡 | 64,000 像素 | 337 × 190 |
| 清晰 | 108,000 像素 | 438 × 246 |

### 极限测试：禁用 WebGL + 禁用 GPU + 4 倍 CPU 降速（Canvas 后备）

`npm run test:e2e:lowspec` 以以下参数启动 Chrome：

```text
--disable-3d-apis --disable-gpu --disable-software-rasterizer
```

并断言页面里 `canvas.getContext('webgl2')` 与 `canvas.getContext('webgl')` 都是 `null`（自动走 Canvas 后备），再用 CDP 施加 **4 倍 CPU 降速**。在 1280×720 视口、无 WebGL / 无 GPU 的条件下：

- 均衡画质（内部 337×190）：多次运行 rAF 约 **18–30 fps**，软件渲染约 **14–27 ms/帧**。
- 低配画质（内部 273×154）：多次运行 rAF 约 **21–34 fps**，软件渲染约 **10–17 ms/帧**。
- 极限环境下按住 `W` 约 0.8 秒可前进约 3 米，手电、拾取补给、暂停菜单切换画质均正常。

![Canvas 2D 后备的低配极限测试实机画面](docs/screenshots/12-lowspec.png)

即使完全没有 WebGL 与显卡加速，游戏仍能完整通关；正常硬件加速下默认使用 WebGL 3D，画面质感、分辨率与帧率会明显更高。这台电脑的 Intel UHD Graphics 620 在 Edge / Chrome 中已验证支持 WebGL 2（ANGLE D3D11）。

## 项目结构

```text
backrooms-echo/
├─ 后室回声_双击即玩.html      单文件自包含游戏（WebGL + Canvas + Three.js 全内联，离线双击即可）
├─ play.html                  单文件自包含游戏副本（源 index.html 在 file:// 下会跳到这里）
├─ 启动游戏.bat               Windows 一键启动：检查 / 启动服务并用 Edge 打开页面
├─ index.html                 Vite 开发用页面模板；file:// 打开时会自动跳转到 play.html
├─ src/
│  ├─ main.js                 界面状态机、WebGL/Canvas 渲染器选择、HUD、触屏、联机会话切换
│  ├─ voxel3d.js              Three.js WebGL 3D 渲染器：方块世界、梦核天空/水池、3D 角色/物品、灯光与阴影
│  ├─ game.js                 游戏逻辑与 Canvas 2D 后备光线投射渲染器、第一人称控制、雷达、名字牌
│  ├─ textures.js             16×16 地面 / 墙壁 / 天花板像素纹理，物品 / 怪物 / 玩家 / 大门像素精灵与色盘
│  ├─ audio.js                Web Audio 环境音与音效合成
│  ├─ net.js                  单人 LocalSession 与联机 RemoteSession 传输层
│  └─ styles.css              全部界面、清爽 HUD、WebGL 合成层与响应式样式
├─ shared/
│  ├─ config.js               等级、物品、实体、数值与玩家参数
│  ├─ mapgen.js               带种子迷宫、openYard 庭院、五套后期主题楼板（parking/greenhouse/airport/cinema/ward）、A* 寻路、视线与碰撞工具
│  └─ room.js                 单人与联机共用的权威房间模拟（Room）
├─ server/
│  ├─ app.js                  HTTP 静态服务 + /api/health + /ws 房间管理
│  └─ index.js                生产入口
├─ tests/                     Node 内置测试：地图、房间、实体 AI、WebSocket 联机
├─ scripts/
│  ├─ build-single.mjs        构建后处理：把 Three.js、CSS、游戏 JS 全部内联为单文件 HTML
│  ├─ launch-game.ps1         Windows 启动脚本的本体（Edge / Chrome、自动服务、健康检查）
│  ├─ test-server.mjs         为端到端测试选择安全端口并启动内嵌服务器
│  ├─ e2e-webgl.mjs           WebGL 3D 启动、帧率、V 切换画质与 Canvas 后备切换测试
│  ├─ e2e-standalone.mjs      Edge 离线单文件测试（默认 WebGL 3D）
│  ├─ e2e-single.mjs          单人十四层完整流程测试（十三种谜题真实点击解谜 + 血红回廊尸潮逃离）
│  ├─ e2e-multiplayer.mjs     双客户端联机流程测试（3D 队友与名牌）
│  ├─ e2e-lowspec.mjs         禁用 WebGL / GPU + 4 倍 CPU 降速的 Canvas 2D 后备测试
│  ├─ e2e-escape-run.mjs      Level ! 真实 Shift+W 竞速测试（不传送、不开无敌，逐路点跑完 U 形走廊）
│  ├─ e2e-entities-canvas.mjs 无 WebGL 后备下 Level ! 11 只新实体同步冒烟
│  ├─ e2e-touch.mjs           触屏操作测试
│  ├─ capture-docs.mjs / showcase.mjs / capture-entities.mjs  文档截图与七实体 / 尸潮实拍脚本
└─ docs/screenshots/          最终方块 3D 版实机截图
```

### 技术架构

- **默认 WebGL 3D 渲染器（`src/voxel3d.js`）**：
  - 用 Three.js（WebGL 2）建立真正的三维场景。每个关卡按地图种子 / 主题重建：4m 地图格的地面与天花板、**4×4×墙高个 1m×1m×1m 实体墙块**（`InstancedMesh` 按变体合并绘制）、出口门、庭院水池、柱廊、道具和 3D 角色。相机使用与游戏相同的 yaw / pitch / 视点位置，拥有真实透视，FOV 按主题 76–79°。
  - 贴图由 `src/textures.js` 的 16×16 像素表面 / 精灵转换而来：`CanvasTexture` + NearestFilter 放大、mipmap 缩小、RepeatWrapping；`MeshLambertMaterial` 墙面 / 地面 / 天花板，`MeshBasicMaterial` 自发光灯槽与光晕；`ACESFilmicToneMapping` + SRGB 输出。海报、通风格栅、警示条、控制箱、窗墙、砖墙等变体按单个 1m 墙块随机出现，而不是整面墙重复。
  - **灯光**：半球光（主题色上 / 下）、实时点光源池（每帧选择离玩家最近的 3 / 6 / 8 盏灯，按 `lightCells` 位置与闪烁相位更新强度）、灯槽上的位图加色光晕平面；露天方庭另有一盏 `DirectionalLight` 太阳与 PCFSoft 阴影（均衡 / 清晰启用 1024 / 2048 阴影图）。第一人称手电是一盏跟随相机的 SpotLight，开关由 `view.flash` 控制。
  - **梦核青草方庭**：`LOOKS.courtyard.openSky`；没有天花板，透明 WebGL 画布透出粉蓝 → 桃粉的 CSS 渐变天空；`skyGroup` 含方块云、淡色方太阳 + 光晕、3 个粉彩悬浮圆环（随时间缓慢漂移 / 转动）。`_addCourtyardExtras` 在出生前方放置 3×3 格的泳池（泳池瓷砖贴图 + 流动水面贴图）、四根带柱础与柱头的高柱、三个带浮力的粉 / 青 / 奶白泳圈；道具系统中还有方块树、干草垛、木箱、油桶。
   - **动态对象**：`itemMeshes` → 墙边可搜索家具容器与内部物品模型（`buildContainerModel(style)`：抽屉柜 / 金属储物柜 / 木质储物柜 / 医药柜 / 补给箱；`_syncItems` 根据 `container.opened` 播放开合动画，只在打开且未拾取时显示物品，取走后保留空柜）。`Level!音乐` → 字节一致的 `assets/level-bang.mp3?url`，Vite 输出内容哈希的独立 MP3；`build-single.mjs` 让服务器 `dist/index.html` 继续引用这个独立资源（仅进入 Level ! 才加载），离线单文件则把引用替换成 data URL 内嵌。`AudioEngine.enterLevelMusic` / `setLevelMusicActive` 在 Level ! 播放、暂停或离层即停，经 `MediaElementSource → 增益 → master` 受静音按钮控制；合成警报仅在曲目加载/播放失败时兜底。`monsterMeshes` → 由 `buildMonsterModel(type)` 分派给各实体：潜行者沿用 v1.8 有机四足模型；**笑魇 v1.11 重做为 `buildSmilerFaceModel()` 的悬浮笑脸**（白眼＋21 对锥牙＋半透明暗雾，无躯干）；`buildPartygoerModel` / `buildSkinStealerModel` / `buildFacelingModel` / `buildBacteriaModel` / `buildClumpModel` / `buildWatcherModel` / `buildScratcherModel` / `buildDeathmothModel` / `buildWretchModel`。`animateMonster` 按 `userData.family` 驱动步态、漂浮与残肢；旧版方块模型与 `buildSmilerOrganicModel` 只在源码保留为对比。`remoteMeshes` → Minecraft 式方块队友；`taskGroups` → 十三种谜题终端：旧 8 种的 `panel/lockbox/pump/lantern/arcade/terminal/cake/files` 沿用旧模型或简化映射；**v1.12 的五种新终端 `ampbox/seedbed/gate/projector/infusion` 在 `buildTaskModel` 的 alias 解析之前直接进入各自的 `finishTaskDevice` 专用模型分支**（保险丝电表箱 / 4×4 滴灌盘 / 航班屏闸机 / 双胶片盘放映机 / 输液袋配药车）；Canvas 的 `buildTaskSprite` 同样为这五类增加专属像素分支。壁挂 / 落地由 TASK_INFO 的 mount 决定；`particles` → 加色 Sprite 池；`door` → 贴墙像素门 + 光晕。
  - **第一人称**：相机子节点里是一组方块手臂 + 手电筒模型，随移动 / 摆臂 / 互动 / 使用 / 受击下摆；手电开关改变镜片颜色与 SpotLight 强度。
  - **渲染器切换**：`main.js` 启动时探测 `webgl2`，默认以 `renderer:'webgl'` 创建 `Game`；若初始化抛错、WebGL 不可用或 URL 带 `?renderer=canvas`，则用新的 `<canvas>` 创建 `renderer:'canvas'` 的 `Game`。`Game._renderScene()` 在 WebGL 模式下调用 `_renderSceneGL()` 与 `_renderNameplatesGL()`，其余移动 / 网络 / HUD / 触屏 / AI 逻辑完全共用。
- **Canvas 2D 软件后备（`src/game.js`）**：
  - `Uint32Array` 帧缓冲 + `putImageData` + 最近邻放大；墙面 DDA 光线投射、地板 / 天花板扫描线、z-buffer 公告板精灵；主题像素表面、逐格光照与粒子；读 64 级色阶 LUT。无 WebGL / 无 GPU 环境会走这条路径。
  - 房间（`Game`）在两种渲染器下共享同一个由 `Room` 驱动的状态；WebGL 只是从这些状态同步三维几何 / 模型，不修改游戏规则。
- **地图**：现在是多套带种子的楼板生成器。v1.17 将常规关卡边长扩到 33–39 格（L0 35、L1 / L6 37、L2 / L8 / L9 / L11 / L13 39、L3 33、L4 / L5 / L10 35、L12 37、红室 37），Level ! 为 300 格单格宽直廊（约 1.16 km）。旧 0–8 层保留递归回溯迷宫 + 随机环路 / 开放方庭（L7 改为 300 格直廊）；**后期五层从 v1.12.2 起使用独立 `layout`，并在 v1.17 按新尺寸重新排布**：L9 `parking`（大平层 + 柱岛 + 宽车道）、L10 `greenhouse`（十字主通廊 + 按尺寸生成的更多花圃种植岛）、L11 `airport`（环形宽候机廊 + 中央服务核 + 四周密集的登机口休息室 + 值机支路）、L12 `cinema`（十字门厅 + 四角 7×7 放映厅 + 放映员短廊）、L13 `ward`（三条病房走廊 + 南北员工脊廊 + 按尺寸重复的多排 4×6 病房 / 治疗室）。`config.layout` 决定走哪个生成器；任务物品、补给（全部放进靠墙家具容器）、怪物出生按可达区域分散布置；种子由房间与等级派生，前后端共用 `shared/mapgen.js`。
- **AI**：潜行者与笑魇在房间模拟内按 20 Hz 运行，使用网格 A* 寻路、二维视线、声音 / 光照检测；客户端只负责模型同步与动画。
- **联机**：`ws` WebSocket；20 Hz 上报移动意图与位置、20 Hz 广播动态快照（客户端 90ms 插值缓冲 + 最多 120ms 外推），个人消息下发生命 / 理智 / 电量 / 背包；服务端校验位移与关卡。
- **单人**：浏览器内直接实例化同一个 `Room`；单人、联机、触屏规则一致。
- **构建与离线运行**：Vite 构建后 `scripts/build-single.mjs` 把 CSS 与包含 Three.js 的 JS 全部内联到单个 HTML，写出 `dist/index.html`、`play.html` 与 `后室回声_双击即玩.html`。文件内联时使用函数式 `replace` 以避免 Three.js 中的 `$&` 等替换标记破坏 HTML。页面在 `file://` 下也能运行；联机 WebSocket 回退到 `ws://127.0.0.1:8787/ws`。
- **Windows 启动器**：`启动游戏.bat` → `scripts/launch-game.ps1`：通过 `/api/health` 复用或隐藏启动 Node 服务，优先用本机 Edge 打开，其次 Chrome / 默认浏览器。
- **依赖**：运行时 `three`（客户端 WebGL，Inlined）与 `ws`（服务端）；开发依赖 `vite`、`concurrently`、`playwright-core`。

## 测试与验证

```bash
# 纯逻辑测试：30 项，覆盖地图可达性与布局族、完整通关、物品、七类实体 AI、十三种谜题、终端提示、v1.13 的侧门/理智/团灭重开/滑梯/撞墙过层、失败重试、观战复活、WebSocket 房间
npm test

# 浏览器端到端：WebGL 画质、离线单文件（Edge）、单人、双客户端联机、Canvas 极端后备、Level ! 真实竞速、Canvas 实体冒烟、触屏（共 8 套）
npm run test:e2e
```

端到端脚本需要本机安装 Chrome 或 Edge，并依赖 `playwright-core`（devDependency，不会额外下载浏览器）。脚本通过 `scripts/test-server.mjs` 自动启动临时服务器；`npm run test:e2e` 已包含 `npm run build`。大多数测试默认使用真实 WebGL 路径（本机 Intel UHD Graphics 620 / ANGLE D3D11）；`e2e-lowspec` 用 `--disable-3d-apis --disable-gpu --disable-software-rasterizer` 与 4× CPU 降速强制验证 Canvas 2D 后备；`e2e-standalone` 用 Edge 无头 + 断网打开单文件 HTML。

最近一次验证（2026-12-31，Node 26.15.1 / Edge 159 / Chrome 159 / Intel UHD Graphics 620 / 7.8 GB）：

- `npm test`：**30 / 30** 通过（v1.13.0 最终一轮，日志 `docs/verification/unit-v1.13.0.log`）。含 `tests/puzzles.test.js` 的 14 层 / **13 种谜题** / 5 套主题字段断言；五类实体地图数量断言；`new entities have distinct behaviours`；`late-wing mechanics enforce…`；`the five late-wing levels use genuinely different floor-plan families`；`Level ! gives a real sprinting head start, but a stationary runner is caught`；`Level ! dossier description matches the actual 11-entity roster`；`single-player entity cue events fire for the initial Level ! horde and for Facelings`；`task terminal prompts do not repeat the terminal name`；以及 v1.13 新增的 `v1.13 Level ! is a straight corridor with four side doors; the marked door releases six Smilers`、`v1.13 sanity collapse causes hallucinations but never hidden HP drain`、`v1.13 team wipe restarts the same level automatically`、`v1.13 slides spawn once in L1/pool, require unanimous voting, kill on the trap and teleport on the rest`、`v1.13 wall phase is low-probability, advances to the next level and is rate-limited`。
- `npm run test:e2e`：**8 套**全部通过：`E2E_WEBGL_OK`、`E2E_STANDALONE_OK`、`E2E_SINGLE_OK`、`E2E_MULTIPLAYER_OK`、`E2E_LOWSPEC_OK`、`E2E_ESCAPE_RUN_OK`、`E2E_ENTITIES_CANVAS_OK`、`E2E_TOUCH_OK`。
- WebGL 性能：启动确认 WebGL 2 / ANGLE Intel UHD 620、`rendererMode='webgl'`。**L0 均衡 1440×900**：35.4 fps / 239 draw calls / 177,008 triangles（单窗口）。**新增的 L9–L13 后期实测**为预热 1.6 秒后、三个 900 ms 窗口的**中位 fps**：L9 停车场 **36.6**（407 calls / 117,868 tris）、L10 温室 **29.9**（888 / 358,140）、L11 空港 **31.4**（438 / 168,034）、L12 影院 **38.5**（365 / 123,356）、L13 医院 **33.0**（581 / 132,104）；测试断言每层 ≥20 fps。原始数据：`docs/verification/webgl-late-wing-perf-v1.12.2.json`。`V` 切画质、低配（1036×648 内部画布、关闭阴影）生效；`?renderer=canvas` 强制后备成功。
- 单人流程（开发者模式 + 十四层 + 真实解谜 UI）：进入主菜单后先点选 L5 档案 → 勾选开发者模式 → 验证 `#dev-start-btn` 显示“L5 · 享乐层”并直接进入 L5 → 暂停工具跳到 L7 血红回廊（`tasks.length===0`）→ 回主菜单关闭开发者模式、选回 L0。随后正常开始、指针锁定、移动、手电；**Space 跳跃**；**被追时体力**力竭仍能冲刺、HUD ∞；**配电盘挂墙**。在 `#puzzle-modal` 中用真实点击解完 **十三个面板**：L0 Lights Out、L1 密码锁、L2 管道、L3 灯序、L4 翻牌、L5 滑块、L6 档案排序、L8 Mastermind、L9 **fuses**、L10 **garden**、L11 **cipher**、L12 **frames**、L13 **pouring**。L7 血红回廊没有面板：测试在出生点保护下走到出口离开。每层都截取了对应面板（含新增五张 `puzzle-fuses / garden / cipher / frames / pouring`）。最终通关结算 `14 / 14`，再验证失败、重试、暂停返回；全程无页面错误。
- **Level ! 真实逃跑流程**（`scripts/e2e-escape-run.mjs`）：经开发者模式直接进入 L7，不设 `spawnProtection`、不传送；真实按住 `Shift+W`，按地图 BFS 路线逐段调整朝向（25 个路点），跑完 U 形走廊到出口后真实按 `E`。最新一轮 **19.2 秒**完成；全程被咬一次，出口剩 84 HP；末段一度甩开追击（`chased:false`、体力约 57），说明尸潮不是贴脸裁判，而是可被完美路线甩开的真实追逐。进入 L8 后状态回满。同一脚本读到开局声纹 `cueCounts={hound:2, partygoer:6, skinstealer:1, clump:1}`；单元测试验证站立不动会在 20 秒内被肢丛杀死。
- 双客户端流程：创建 / 加入房间、错误房间码、准备室、两端进入游戏、远端 3D 队友与名牌、移动同步；**房主按 Space 起跳，客人端远端队友 `target.y` 升到约 0.14 并落回 0**；**房主在真实面板中解出 L0 Lights Out，客人端同步 tasks.done=1 与出口通电（客人无需重复解）**；进入仓库后**客人在真实密码键盘中解出 L1 并带队进入泳池**，倒下房主随之复活；同时过关、成员离开同步。
- 低配后备流程：强制关闭 WebGL / GPU 后自动切到 Canvas 2D（无 render-error），4× CPU 降速下移动、手电、拾取杏仁水、`V` 与暂停菜单切换画质均正常；悬浮笑脸、五个实体与五个专属任务装置像素图也在后备中渲染。基准改为三个窗口（FPS）与三批（软件渲染耗时）取中位数，避免 4× 降速下偶发 GC 抖动误判：本轮 L0 均衡 **25.1 fps**（软件渲染 18.8 ms/帧）、低配 **29.4 fps**（13.19 ms/帧）。**新增 L9–L13 Canvas 中位 fps**：L9 **24.1**、L10 **29.2**、L11 **18.8**、L12 **25.4**、L13 **18.6**（每层断言 ≥15 fps）；原始数据 `docs/verification/canvas-late-wing-perf-v1.12.2.json`。
- Canvas 新实体专项冒烟（`node scripts/e2e-entities-canvas.mjs`）：在 `--disable-3d-apis --disable-gpu` 下启动，确认 `rendererMode==='canvas'`、`voxel===null`，用开发者模式直接进入 Level !，确认 11 只怪（派对客 ×6、潜行者 ×2、笑魇、剥皮者、肢丛）全部通过 `monsterMeshes` 同步、没有 `pageerror` 或渲染错误；这补上了此前低配测试只在 L0 触发笑魇 / 无面者的空白。
- 触屏流程：竖屏主菜单、虚拟摇杆、拖动视角、手电、触屏拾取、暂停继续；**点击新增的「跳」按钮后 `local.y` 采样升到 0.22 并落地**；行走在 WebGL 3D 场景中。
- 离线单文件（Edge 断网）：样式生效、无外部脚本 / 样式 / 网络请求、WebGL 可启动、移动约 3.5m 与手电正常；源 `index.html` 在 `file://` 下跳转到 `play.html`。

## 原创性与后续扩展

本项目是一个 **原创网页同人原型**：

- 十四层关卡（潮湿大厅 / 废弃仓库 / 静谧泳池 / 青草方庭 / 余晖乐园 / 享乐层 / 静默办公层 / 血红回廊 / 无尽商厦 / 余温停车场 / 晨雾温室 / 空港候机厅 / 午夜影院 / 白夜医院）是受后室母题启发的原创主题关卡，不是对任何商业游戏地图的 1:1 复刻；大厅 / 仓库 / 泳池 / 享乐层 / 办公层 / 商厦 / 停车场 / 空港 / 影院 / 医院的迷宫每次开局都会重新生成，方庭、余晖乐园与温室是带随机道具摆放的开放式方块庭院，血红回廊是固定的 U 形逃生通道。七种实体的名称、行为与外观参考后室都市传说及 Escape the Backrooms 的公开资料，但全部程序化模型均为原创重建，没有使用任何第三方模型或游戏提取资产。
- 潜行者、笑魇、保险丝、门禁卡、杏仁水等名称属于后室共同都市传说 / 类型元素；全部方块贴图、像素精灵、界面、文案、关卡与音效均为本项目原创并由代码生成。
- 方块像素风参考了体素沙盒游戏的通用视觉语言，但没有使用《Minecraft》的任何贴图、模型、音效或代码；本项目与 Mojang / Microsoft 没有任何关联。
- 本项目与《Escape the Backrooms》的开发者 / 发行商没有任何关联，也不代表获得其授权；请勿将其作为官方产品发布或用于商业冒充。

如果后续希望继续扩展，当前结构已经为数据驱动留好接口：

1. 在 `shared/config.js` 的 `LEVELS` 中追加一层主题配置（尺寸、物品数量、实体数量、主题标识）。
2. 在 `src/textures.js` 中为新主题添加 16×16 像素纹理函数，并在 `surfaceBuilders` 与 `THEME_LOOKS` 登记。
3. 如需新实体，在 `shared/room.js` 增加 AI 更新函数，在 `src/textures.js` 里用 `Pix` 画像素精灵，并在 `src/game.js` 的精灵收集逻辑与 `MONSTER_INFO` 中登记。
4. 如需官方原作的精确地图、角色或音效，需要取得权利人的明确授权与素材文件；本仓库不会内置这些受保护资源。

其他可继续完善的方向：房间断线重连、语音 / 文字聊天、更多层数与实体、服务器持久化、更丰富的方块装饰与灯具变化、抗作弊校验等。

## 常见问题

**为什么我之前看到的是白底黑字的“无法启动像素渲染器 / 无法启动三维场景”？**

因为当时打开的是一个**没有成功加载外部 CSS / JS 的 HTML 文件**（常见于直接双击源 `index.html`、或在只显示 HTML 的预览器里打开）。复现结果是 `styleSheets = 0`、`window.__backrooms` 不存在，页面退化成白底默认字体，并把本来用于极端兼容提示的隐藏文字直接显示了出来；Canvas 2D 本身并没有坏。v1.2.0 已把构建产物做成纯内联的 `后室回声_双击即玩.html` / `play.html`，并用 `启动游戏.bat` 直接调用 Edge 打开带服务的地址。请使用这两个入口之一，不要再打开源码 `index.html`；如果仍看到旧白底页，请关闭该标签页并重新双击 `启动游戏.bat`（必要时 `Ctrl+F5`）。

**之前不是说不依赖 WebGL 吗？现在为什么又用了 WebGL？**

前一轮的“WebGL 报错”后来查明是直接打开源 HTML 导致 CSS / JS 没有加载，并不是这台电脑缺少 WebGL：实测 Edge / Chrome 的 Intel UHD Graphics 620 支持 WebGL 2。为了达到你要的图 2 那种真实 3D 方块画质，v1.5.0 把默认渲染器换成了 Three.js WebGL 2；同时完整保留 Canvas 2D 软件后备：WebGL 不可用、硬件加速被禁用、初始化失败或地址带 `?renderer=canvas` 时会自动选它。两条路径共用同一套关卡、AI、联机与存档逻辑。

**完全离线、没启动服务器时可以联机吗？**

不可以。离线单文件只保证**单人模式**；联机必须有一台运行 `server/index.js` 的主机。双击 `启动游戏.bat` 会在本机自动启动服务并用 Edge 打开 `http://127.0.0.1:8787/`；朋友在局域网内访问 `http://主机IP:8787/` 即可。若你在离线页面里点“创建联机房间”而本地服务没开，页面会提示先运行 `启动游戏.bat` / `npm start`。

**在哪里切换低配？**

游戏中按 `V`，或按 `Esc` 打开暂停菜单，点击底部的“画质”按钮。WebGL 的“低配”会把像素比降到 0.72×、关闭太阳阴影并减到 3 盏动态灯；均衡 / 清晰依次提高。也可以在地址后加 `?quality=low` 再打开页面。画面卡顿时选“低配”即可，实时生效、不会退出房间。如果显卡加速不可用或被关闭，会自动切到 Canvas 2D 后备（此时低配内部分辨率约为 273×154，1280×720 视口）。

**为什么界面上的指南针、雷达和状态条不见了？**

v1.4.0 起默认使用“清爽 HUD”：只保留左上角目标摘要、左下角生命条、底部快捷栏与准星，避免遮挡视野。按 `H`（或暂停菜单里的“界面”按钮）可切换回完整界面，里面有罗盘、探索雷达、目标卡片、体力 / 理智 / 手电电量与 SIGNAL 面板；在清爽模式下直接按 `M` 也会展开完整界面并显示雷达。完整 HUD 里的探索雷达仍可用 `M` 单独开关。

**朋友输入房间码提示“没有找到这个房间”？**

- 确认对方打开的是 **运行服务那台电脑的地址**，不是自己的 `localhost`。
- 确认房间码是 4 位字母数字（不含 `I`、`O`、`0`、`1`，输入框会自动转为大写）。
- 确认房主还没有点击“进入后室”：对局开始后房间会停止接受新成员。
- 检查系统防火墙是否允许 Node.js 入站，以及双方是否在同一局域网 / VPN。

**游戏里鼠标没有反应？**

浏览器只允许在用户点击后锁定鼠标。点击画面中央的“进入探索 / 继续探索”按钮即可。按 `Esc` 会释放指针并打开暂停界面；联机模式下服务器不会暂停。

**为什么画面是一块一块的像素？**

这是 Minecraft 式的方块美术：墙由 1m×1m×1m 的实体方块组成，每块用 16×16 像素贴图；地面 / 天花板贴图按米重复，物品和怪物由立方体拼成。WebGL 模式下是真实透视、光影和阴影；只有回退到 Canvas 2D 软件后备时才会额外将内部帧缓冲以低分辨率像素化放大。

**数据保存在哪里？**

称呼与画质档位会保存到浏览器 `localStorage`；游戏进度只存在于当前房间的服务器内存中。刷新页面或重启服务器都会丢失当前对局。
