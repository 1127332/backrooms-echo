# 公网联机部署指南（v1.76.0）

游戏使用同源 WebSocket（`/ws`）和一个 HTTP 健康检查（`/api/health`）。服务器可以整站托管：把公网地址发给好友，他们打开页面即可，无需安装任何东西。也可以只把静态单文件 HTML 发给好友，让他们在 **主菜单 → 联机服务器** 填入同一个公网地址。

## 方案 A：部署到渲染/云平台（推荐，固定域名）

仓库包含 `Dockerfile`、`render.yaml`、`railway.json`。服务器监听 `process.env.PORT || 8787` 和 `0.0.0.0`，静态文件来自 `dist/`（构建时由 `npm run build` 生成）。

### Render Blueprint（免费层可用，但会休眠）
1. 把本项目（尤其 `backrooms-echo/` 目录）推送到一个 GitHub 仓库。
2. Render Dashboard → **New → Blueprint** → 选该仓库；如果 `render.yaml` 在子目录，把 Blueprint 路径设为 `backrooms-echo/render.yaml`。
3. 部署完成后得到 `https://<name>.onrender.com`。打开该地址：页面由同一服务器提供，前端自动使用 `wss://<host>/ws`，不需要填服务器地址。
4. 房主点 **创建联机房间** 得到 4 位房间码，把 `https://<name>.onrender.com` + 房间码发给好友；好友用浏览器打开并加入。

- Render 免费实例空闲后会休眠：首次访问要等几十秒唤醒；休眠/重启会中断连接并清空内存。v1.19 起服务器会把进行中的房间写到 `saves/`，但免费实例的本地磁盘通常不是持久的，重启后仍可能丢失存档；需要稳定多人房间和可靠存档请选付费常驻实例并挂载持久卷。
- 不依赖平台特性；在 **Railway** 用同一仓库的 Dockerfile 也可部署（通常自动注入 `PORT`）。任何支持 Docker 的 VPS 同理：`docker build -t backrooms-echo . && docker run -p 8787:8787 backrooms-echo`。
- 平台自动提供 HTTPS，浏览器会使用 `wss://`；不需要改代码。若自己反代，请把 `/ws` 的 WebSocket Upgrade 和 `/api/health` 一起代理。

### 自建 VPS 的最小步骤
```bash
cd backrooms-echo
npm ci
npm run build
PORT=8787 npm start      # 监听 0.0.0.0:8787
# Nginx/Caddy 反代到 https://your.domain，WebSocket 路径 /ws（wss 由反代终止 TLS）
# 健康检查：curl https://your.domain/api/health → {"ok":true,...}
```

## 方案 B：本机 + Cloudflare 临时公网隧道（几分钟可用，电脑需开机）

不用云账号；需要 [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)（免费客户端）。

```powershell
cd backrooms-echo
# 仅首次：把 cloudflared-windows-amd64.exe 下载到 .tools\cloudflared.exe（或加入 PATH）
npm run build
npm run public
```

`npm run public` 会：如果本机没有运行游戏服务器，就启动 `node server/index.js`；然后执行 `cloudflared tunnel --url http://127.0.0.1:8787`，在终端打印形如 `https://xxxx.trycloudflare.com` 的地址。

- 把这个 `https://…trycloudflare.com` 地址 + 4 位房间码发给好友，异地就能打开并加入；由隧道提供 HTTPS，页面自动使用 `wss://<…>.trycloudflare.com/ws`。
- 也可以只发 **后室回声_双击即玩.html**：好友填同一个 `https://…trycloudflare.com` 到 **主菜单 → 联机服务器 → 保存并检测**（会显示 `/api/health` 的房间数）。
- **限制**：临时隧道地址每次启动都会变，只在本窗口和电脑在线时有效，没有可用性保证；适合试玩，不适合长期发给朋友。想固定地址请用方案 A 或自己注册的 Cloudflare Named Tunnel。
- 手动等价命令：`cloudflared tunnel --url http://127.0.0.1:8787`（需先 `npm start`）。

## 单文件 HTML 的服务器设置

在主菜单展开 **「联机服务器」**：

- 输入 `https://your-app.example.com`（自动规范化为 `wss://your-app.example.com/ws`）或直接输入 `wss://host/path/ws`。
- 点 **保存并检测**：地址保存到当前浏览器的 `localStorage['backrooms.publicServerUrl.v1']`，并请求 `https://…/api/health`；成功会显示房间 / 在线人数。
- **恢复默认**：在 `file://` 下回到 `ws://127.0.0.1:8787/ws`（仅本机）；在 `https://` 页面回到同源 `/ws`。
- 也支持 URL 参数：`后室回声_双击即玩.html?server=https://your.domain`（页面加载时保存并选用）。
- 房主和好友必须填**同一个**服务器地址；房间码只在该服务器进程内有效。一键大厅里的“已保存”仅是本机浏览器设置，不随 HTML 文件发给别人。

## 已验证 / 未验证

- 已实际验证：自定义服务器地址规范化（单测）；用 `file://` 单文件 HTML + `?server=ws://127.0.0.1:<端口>/ws` 连接测试服务器，跨源 `/api/health` 成功，两个独立浏览器上下文创建/加入房间成功（脚本 `scripts/e2e-public-url.mjs`，输出 `E2E_PUBLIC_URL_OK`）。`server/app.js` 的健康检查响应包含 `Access-Control-Allow-Origin: *`。
- **尚未实际跑通真实公网 URL**：本环境 GitHub 下载 cloudflared 极慢（约 25 KB/s），150 秒只下载了约 3.7 MB / 53 MB 后超时；`npx localtunnel` 一分钟内无输出。也没有部署到 Render/Railway（需要你的账号/授权）或购买任何域名。所以这是“已准备好的公网能力 + 本地等价验证”，不是已经有一个在线地址。部署后可先打开 `https://…/api/health`，看到 `{"ok":true,...}` 再让好友进；详见 `docs/VERIFICATION_v1.14.0.md`。
- 这里**没有**创建或拥有任何长期在线的公网服务器/域名：这需要你的 GitHub/Render/云账号（方案 A）或你运行隧道（方案 B）。不要在浏览器地址栏粘贴云平台的 API Token；部署由你在平台控制台点击完成。
- 房间状态由单个进程模拟并写入磁盘：同一实例重启后可以从 `saves/` 恢复（需要持久卷），但不支持跨实例共享或迁移。免费实例休眠/重启时连接会断开，客户端会自动重连；如果实例保留了磁盘，重连后会恢复原角色与进度，否则房间丢失。当前没有账号、封禁、聊天与限速；只适合和朋友玩，不要公开当高防服务。

## 2027-01-01 实际操作记录

- GitHub 公开仓库已创建：<https://github.com/1127332/backrooms-echo>（v1.14.0 源码，main 分支）。
- 在 Render 中已用 **New Web Service → Public Git Repository** 连接到该仓库，Docker 被自动识别，Branch=main、Instance Type=Free ($0/month)。
- 点击 Deploy 后 Render 强制弹出 **Add Card** 弹窗（“For verification, we'll perform a temporary authorization of $1”），只有添加卡/取消，没有跳过选项；**未添加任何银行卡，服务未创建**。你需要在自己的 Render 账号里完成支付方式验证后，才能继续用这个免费实例；如不愿绑卡，请改用其他平台或 Cloudflare 临时隧道。
- Cloudflare Quick Tunnel 在该网络连续返回 `429`（quick tunnel provisioning failed）；LocalTunnel 可拿到 `https://….loca.lt`，但普通浏览器首先会看到要求输入房主 IP 的警告页，不适合直接给朋友；localhost.run 的 TLS 握手失败；Pinggy 需要登录密钥。故没有把任何临时地址当成正式结果。

## 已启用的固定公网入口（2027-01-01，Tailscale Funnel）

**当前固定地址：<https://desktop-78mme3q.tail8be3c9.ts.net/>**

- 使用这台电脑的 Tailscale（Windows 客户端 1.106.6）+ **Tailscale Funnel**，免费套餐，无需域名或银行卡。设备名 `desktop-78mme3q`，tailnet `tail8be3c9.ts.net`，Tailscale IP `100.71.57.23`。
- 转发关系：`https://desktop-78mme3q.tail8be3c9.ts.net/` → `http://127.0.0.1:8787`（本机 `node server/index.js`，同时提供页面与 `/ws` WebSocket）。HTTPS 自动由 Tailscale 证书提供，页面同源调用 `wss://…ts.net/ws`，无需填服务器地址。把链接和 4 位房间码发给朋友即可异地加入。
- 开启步骤（已完成）：
  1. `winget install --id Tailscale.Tailscale --exact`；GitHub 登录 Tailscale → 用户在 GitHub 点 Authorize tailscale → 在 Tailscale 页面点 Connect 将 `DESKTOP-78MME3Q` 加入 `1127332.github` tailnet。
  2. 在 Tailscale 管理页启用 Funnel（HTTPS certificates + Funnel access control policy）→ 页面显示 “Tailscale Funnel is ready to use”。
  3. `tailscale funnel --bg 8787` → 终端显示 `Available on the internet: https://desktop-78mme3q.tail8be3c9.ts.net/`，`tailscale funnel status` 显示 Funnel on。
- **长期运行条件**：Funnel 配置保存在 Tailscale 中，Tailscale Windows 服务是 Automatic（开机自启），无需每次再执行 `tailscale funnel`。本机游戏服务已添加用户级启动项 `…\Start Menu\Programs\Startup\BackroomsEchoServer.vbs` → `scripts/ensure-game-server.ps1`，登录 Windows 时自动检查 8787，若健康检查失败则在后台启动 `node server/index.js`。
- **电脑必须开机且联网**；电脑休眠/关机、Tailscale 退出或本机游戏服务停止时公网地址不可用。这是家用电脑上的固定入口，不是 24/7 云托管；如要电脑关机也一直在线，需要 VPS / 付费云托管。免费 Tailscale 支持 Funnel 的当前套餐限制以 Tailscale 官网为准。
- **实测**：用 `scripts/e2e-public-live.mjs https://desktop-78mme3q.tail8be3c9.ts.net` 走真实公网 HTTPS：健康检查 `{ok:true,name:"backrooms-echo"}`；两个独立无头浏览器通过公网创建/加入房间（房间码 M4S3，2 人）并一同进入 L0，`E2E_PUBLIC_LIVE_OK`。日志：`docs/verification/live-public-funnel-v1.14.0.log`。
- 若要更换设备名或 tailnet，更新本文件的 URL；朋友无需改任何配置，直接使用新链接即可。若你给朋友发的是 `后室回声_双击即玩.html`，也可以在主菜单「联机服务器」填 `https://desktop-78mme3q.tail8be3c9.ts.net` 后保存并检测。

## 一键启动（2027-01-01 新增）

**双击 `backrooms-echo\一键启动公网联机.bat`，或桌面快捷方式 `后室回声-公网联机.lnk`。**

`一键启动公网联机.bat` 调用 `scripts/launch-public.ps1`，顺序执行：

1. 检查 `http://127.0.0.1:8787/api/health`；没有响应就调用 `scripts/ensure-game-server.ps1`，在后台启动 `node server/index.js`；
2. 检查 Tailscale 已安装并已登录在线（未登录会提示你打开 Tailscale 托盘登录）；
3. 执行 `tailscale funnel --bg 8787`，再用 `tailscale funnel status` 确认是 `Funnel on`；
4. 从**真实公网** `https://desktop-78mme3q.tail8be3c9.ts.net/api/health` 验证（最多重试 6 次，刚启动时证书/隧道可能需要几秒）；
5. 把固定 URL 复制到剪贴板（`-NoOpen` 时跳过），用 Edge（其次 Chrome、其次默认浏览器）打开公网页面，并显示：
   - 固定公网地址；
   - 你点「创建联机房间」→ 把 4 位房间码发给好友；
   - 好友打开该地址并输入房间码 → 加入。

已经用 Windows PowerShell 5.1 实测 `launch-public.ps1 -NoOpen`：本地服务、Tailscale、Funnel、公网健康检查均为 `OK`，退出码 0（输出在 `artifacts/launcher-test.log`，打包时 artifacts 不随 ZIP 发布）。脚本文件保存为 UTF-8 with BOM，保证中文输出在 Windows PowerShell 5.1 不乱码。

前提仍然是你已经完成一次：Tailscale 登录、在管理页启用 Funnel。这两步已完成；之后重启电脑时 Tailscale 服务自动启动、游戏服务通过 Startup VBS 自动启动，双击一键启动器即可恢复/验证。电脑必须保持开机联网；如果 Tailscale 掉线或 Funnel 被关闭，一键启动器会提示原因而不是假装成功。

## 2027-01-01 v1.14.1 客户端更新（地址和部署不变）

- **这不是新的部署**：Tailscale Funnel、端口 8787、开机自启和一键启动器都不需要重做。固定地址仍是 <https://desktop-78mme3q.tail8be3c9.ts.net/>。
- **更新内容**：修复非房主也能看到「重启本层（仅房主）」按钮的样式问题；修复点击「进入探索 / 继续探索」后若浏览器锁定鼠标失败或请求挂起，客人会永久停在开始遮罩页的问题。失败时自动进入关卡并使用“按住鼠标左键拖动观察四周”的拖拽视角，顶部显示提示条；按 Esc 可暂停，继续时重试鼠标锁定。
- **发布方式**：在本机运行 `npm run build` 后，`dist/` 已被更新；本机服务直接静态托管该目录，Funnel 无需重启，也不需要重新推送云端。已在浏览器从公网读取页面确认版本徽标变为 `v1.14.1`。
- **让朋友拿到新版本**：必须在 Edge 里刷新页面（Ctrl+F5）或重新打开固定链接；主菜单右侧档案卡显示 `PROTOTYPE v1.14.1`。老页面不会自动热更新。
- **重新开房**：房间开始后服务器不允许新玩家中途加入。请双方刷新后，由房主点「退出房间/放弃并返回主菜单」，重新「创建联机房间」，把新的 4 位房间码发给朋友；朋友刷新后输入新房间码加入。
- 详细修复与验证记录：`docs/VERIFICATION_v1.14.1.md`。

## 2027-01-01 v1.15.0 联机同步更新（地址和部署不变）

- **不是新部署**：Tailscale Funnel、8787 端口、开机自启、一键启动器全部不改；固定地址仍是 <https://desktop-78mme3q.tail8be3c9.ts.net/>。
- **联机更顺**：服务器动态快照 10Hz → **20Hz**，客户端上报位置约 13Hz → **20Hz**；客户端新增 90ms 插值缓冲（最多 120ms 外推、传送立即对齐）。服务器 tick 改为真实时间步进；慢客户端发送缓冲超过 96 KiB 时跳过旧的周期快照。
- **新增诊断**：右上角「联网 xx ms」延迟徽标（联机时显示）；暂停面板显示「网络：xx ms · 同步 20Hz · 平滑 90ms」。延迟每 2 秒用 WebSocket `ping/pong` 测量并平滑；超过 6.5 秒无响应显示「网络波动」。弱显卡可按 `V` 切到低配。
- **发布方式**：本机 `npm run build` 后 Funnel 直接读取新的 `dist/`，无需重启 Tailscale 或推送云端。已在公网页面确认 HTML 为 v1.15.0，并用真实公网执行双人 E2E：`E2E_PUBLIC_LIVE_OK`（房间码 `3WQ4`，2 人进入 L0）。
- **玩家侧操作**：刷新页面（Ctrl+F5），主菜单档案卡显示 `PROTOTYPE v1.15.0` 即已更新；老页面不会热更新。如果房间已开始，先让房主退回主菜单重新创建房间，再让朋友用新房间码加入。
- **验证记录**：`docs/VERIFICATION_v1.15.0.md`、`docs/verification/e2e-v1.15.0.log`、`docs/verification/live-public-funnel-v1.15.0.log`。

## 2027-01-01 v1.16.0 内容更新（地址与部署不变）

- **玩法更新**：新增窗灵、抓挠者、死亡飞蛾、悲尸 4 个可玩实体（模型、AI、提示音效），并为 11 类实体做了约 1.85 秒的原创程序化第一人称突脸击杀演出（致命 `death` 事件触发）。参考视频来自 Bilibili `BV1pYtH6MEY4`；只用于观察形象与节奏，没有把视频帧、音频或原游戏资产放进项目。
- **发布方式**：本机 `npm run build` 后 `dist/` 已自动更新，Funnel 直接读取，无需重做 Tailscale、端口或云端部署。固定地址仍是 <https://desktop-78mme3q.tail8be3c9.ts.net/>。
- **玩家侧获取**：刷新页面（Ctrl+F5）或重新打开固定链接；主菜单档案卡显示 `PROTOTYPE v1.16.0` 即已更新。旧页面不会热更新。
- **验证**：单测 44/44；全套 E2E 11/11（新增 `test:e2e:killcams`）；公网双人复测与页面版本检查见 `docs/VERIFICATION_v1.16.0.md` 及 `docs/verification/*-v1.16.0.log`。

## 2027-01-01 v1.17.0 内容更新（地址与部署不变）

- **玩法更新**：所有常规地图扩大约 40% 边长（面积约 1.8–2.1 倍）；观战相机加入墙壁碰撞与视线检测，观战时不再有低理智幻觉；Level ! 改用用户提供的 `Level!音乐.mp3`（3 分 20 秒）并把走廊加长到约 1.16 公里；全部补给改为墙边抽屉柜、储物柜、医药柜或补给箱中的可搜索容器。
- **发布方式**：本机 `npm run build` 后 `dist/` 已自动更新，Funnel 直接读取；无需重做 Tailscale、端口或云端部署。固定地址仍是 <https://desktop-78mme3q.tail8be3c9.ts.net/>。
- **玩家侧获取**：刷新页面（Ctrl+F5）或重新打开固定链接；主菜单档案卡显示 `PROTOTYPE v1.17.0` 即已更新。旧页面不会热更新。
- **加载体积提示**：线上服务器版 `dist/index.html` 仍约 **1.15 MB**，8 MB 的 Level ! 曲目是 Vite 输出的内容哈希独立资源，只有进入 Level ! 才会加载并由浏览器缓存，普通大厅与解谜层不会下载它。为了继续支持离线单文件，`play.html` / `后室回声_双击即玩.html` 仍内嵌完整曲目，约 11.9 MB；无需额外下载或填写音频地址。
- **验证**：单测 52/52；E2E 10 项功能/流程与公网双人复测通过；`e2e-lowspec` 的移动/拾取等功能通过，其 4× CPU 降速下的绝对 Canvas 帧率下限受本机后台重载影响（详见 `docs/VERIFICATION_v1.17.0.md` 第 7.2 节）。公网双人复测与页面版本检查见 `docs/VERIFICATION_v1.17.0.md` 及 `docs/verification/*-v1.17.0.log`。

## 2027-01-01 v1.18.0 内容更新（地址与部署不变）

- **玩法更新**：Level ! 的十只尸潮与红叉房的 6 只笑魇改为持续追猎，会贴着玩家身后保持压迫感、停下就会被追上；Level ! 尸潮的追击画面改成一张包含全部 11 类实体的原创像素追猎图（旧 CC0 单只幽灵贴图及其资产已删除）；修复重开同一层时 Voxel 世界缓存不重建导致侧门/容器模型消失的问题；踩空掉层在同一局内最多进入 2 次 Level !，达到 2 次后概率降为 0.1% 且只进入 L0.1 红室。
- **发布方式**：本机 `npm run build` 后 `dist/` 已自动更新，Funnel 直接读取；无需重做 Tailscale、端口或云端部署。固定地址仍是 <https://desktop-78mme3q.tail8be3c9.ts.net/>。
- **玩家侧获取**：刷新页面（Ctrl+F5）或重新打开固定链接；主菜单档案卡显示 `PROTOTYPE v1.18.0` 即已更新。旧页面不会热更新。
- **加载体积提示**：线上服务器版 `dist/index.html` 约 **1.11 MB**（移除幽灵贴图后略小），8 MB 的 Level ! 曲目仍是独立缓存、按需加载；离线单文件 `play.html` / `后室回声_双击即玩.html` 约 11.8 MB，内嵌完整曲目。
- **验证**：详见 `docs/VERIFICATION_v1.18.0.md` 与 `docs/verification/*-v1.18.0.log`。

## 2027-01-01 v1.19.0 内容更新（自动存档，地址与部署不变）

- **联机自动存档**：服务器把进行中的房间保存到项目根目录 `saves/<房间码>.json`（默认每 2 秒、关键进度事件和玩家离房/断线时立即写入）。玩家凭「同一浏览器」里的本地身份，在原房间码输入或点主菜单的「继续联机」即可恢复完整进度；服务器重启后会从 `saves/` 自动重新加载。无人在线的房间暂停模拟。详细规则见 README 顶部 v1.19.0。
- **单人自动存档**：保存在浏览器 `localStorage`，主菜单「继续单人」恢复；无需服务器。
- **部署注意**：`saves/` 不进入交付 ZIP、Git 或 Docker 镜像（已忽略）。如果用 Docker、Render、Railway 等临时/无状态实例，务必把 `saves/` 挂到持久卷，否则容器重启或重新部署后存档会丢失。**请勿把 `saves/` 发给别人**：其中包含房间码、玩家名、状态和本地玩家身份令牌。
- **发布方式**：本机执行 `npm run build` 并重启 8787 服务后生效；Funnel 地址不变。若更新时已有进行中的旧版本房间，重启会丢弃旧进程内存里的房间（旧版本没有存档逻辑），建议等房间结束或提醒玩家。
- **玩家侧获取**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.19.0`。本机 v1.19.0 更新后，进行中的新房间才会自动存档；同一浏览器才能继续原角色。
- **验证**：`npm test` 61/61；`scripts/e2e-save.mjs` 通过（单人/联机、服务器重启恢复、离线队友跨层后满状态复活）；`e2e-multiplayer.mjs` 复跑通过。日志见 `docs/VERIFICATION_v1.19.0.md`。

## 2027-01-01 v1.20.0 存档管理与联机打磨（地址与部署不变）

- **存档管理**：主菜单新增「存档管理」。列表只显示这个浏览器参与过的联机存档与当前浏览器的单人存档，可继续或删除；正在游玩的房间拒绝删除，暂停/等待重试的存档删除后同时清理服务器内存与 `saves/` 文件。服务器启动时最多保留最近 200 个存档文件。
- **自动重连**：联机探索中掉线（含 12 秒无回包的静默断线）会显示“正在回到房间……”并以逐渐拉长的间隔最多重试 6 次；服务器/网络恢复后自动恢复原角色、位置和血量。失败则提示并回主菜单，进度仍保留。大厅、结算界面与主动离开不触发自动重连；同一浏览器在另一页面继续同一存档时，旧页面会被提示并断开。
- **邀请链接**：联机大厅「复制邀请链接」生成带 `?room=房间码` 的链接，好友打开即自动加入。离线单文件页面会从已保存的服务器地址推导 http(s) 链接。
- **全员倒下自动重启**：修复联机房间进入失败阶段后不再推进模拟的问题；有人在线时全灭会在 2.4 秒后自动重启当前层。
- **主机迁移界面同步**：房主离开后新主机立即看到提示，重启本层、失败重试、胜利再来一局等房主专属按钮实时更新。
- **身份机制**：仍是浏览器本地身份（localStorage 的 `playerKey`），没有账号、云同步或跨设备认领。换电脑/浏览器或清除站点数据后无法恢复联机存档。
- **部署注意**：`saves/` 仍不进入交付 ZIP、Git 或 Docker 镜像；无状态托管必须为 `saves/` 挂载持久卷。存档未加密，不要外传 `saves/`。
- **发布方式**：本机执行 `npm run build`，确认 `/api/health` 显示 `rooms:0, players:0` 后重启 8787 服务。服务器端存档管理、重连接管与全灭自动重启都要靠重启加载新代码。
- **玩家侧获取**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.20.0`；已有的进行中房间仍可继续，旧页面不会自动热更新。
- **验证**：`npm test` 64/64；`scripts/e2e-save.mjs` 通过（邀请链接自动加入、存档管理弹窗、服务器重启后两页自动重连、房主转移界面同步、删除挂起存档、单人存档恢复）；复跑 `e2e-multiplayer.mjs`、`e2e-single.mjs` 通过；详见 `docs/VERIFICATION_v1.20.0.md`。

## 2027-01-01 v1.21.0 内容更新（紫晶圣堂 / 新实体 / 压迫感与视角修复）

- **新主线章节**：L14 **紫晶圣堂**（紫色哥特式巴西利卡：中殿、彩窗、尖拱、星图天花板、旋转玫瑰窗、星辉水母与紫晶装饰）、L15 **藏骨堂**、L16 **永夜派对厅**、L17 **凯蒂的玩具屋**、L18 **镜中马戏团**；主线由 13 章扩至 18 章，共有 20 个层级（含 L! 与 L0.1 红室）。五章复用 5 种现有谜题机制，但拥有新的任务名、终端文案与主题。
- **新增五类视频实体**：骨盗（抢走一瓶补给后逃走）、派对之主（加速附近派对客）、扫兴客（熄灭手电并吸理智）、猫灵 Kitty（只在没人看它时移动）、小丑（闪现到视野外贴近目标）。同时加入 L1/L3/L4/L5/L12 等旧层。
- **怪物压迫感**：群体警觉（14 米内猎人获得 2.4 秒循声追击）、追猎加速（7.5–10.7 秒冷却的 1 秒二次冲刺，最高 6.25 m/s）、周期性 roar 距离音、首次锁定的 chaseSting、屏幕“被追猎”警示/暗红脉动、WebGL 灯光与雾气随追击闪烁收紧。
- **两个修复**：Level ! 的尸潮追击图锁定直廊方向，不再随相机转向；房主死亡事件由服务端给出权威的 `othersAlive`，并带客户端远程玩家回退，队友活着时房主稳定进入第三人称观战。
- **部署注意**：本次修改了客户端、服务端共享的关卡/实体 AI 与 `dist/`，必须重新构建并重启 8787 服务；重启前确认 `/api/health` 无在线玩家（`players:0`）或在无人对局时进行。`saves/` 与存档格式未变，已有的续玩存档仍可读取；旧存档所在的当前层若在 L13 之后会继续进入新章节。
- **发布方式**：`npm run build` → 无活跃房间时重启 8787 → 公网验证页面包含 `PROTOTYPE v1.21.0`、`紫晶圣堂`、`hunt-layer` 等标记。Funnel 地址不变。
- **玩家侧获取**：刷新页面（Ctrl+F5）后主菜单档案卡显示 `PROTOTYPE v1.21.0`；HUD 层级总数变为 `/ 18`，预览页新增 L14–L18 标签。
- **验证**：`npm test` 71/71；`scripts/e2e-v121.mjs` 通过（追猎图朝向、圣堂及四个新章节渲染、五类实体模型、Canvas 后备）；复跑 `e2e-multiplayer.mjs`（含房主队伍列表过期仍可观战的回归）与 `e2e-single.mjs`（18 章全流程）通过；详见 `docs/VERIFICATION_v1.21.0.md`。

## 2027-01-01 v1.22.0 内容更新（LEVEL 188 百叶窗 / 窗户实体 / 低理智幻觉与故障）

- **新最终章 LEVEL 188「百叶窗」**：主线在 L18 之后新增第 19 章（总层级 21）。主题 `blinds`：泛黄壁纸、成排百叶窗、旧地毯与阴影；谜题“百叶窗开合盘”（lightsout 第六个主题副本）；HUD 显示 `LEVEL 188 / FINALE`。预览/开发者模式新增 L188 标签。
- **墙上「窗户」实体**：每局 5 扇，固定嵌在房间/走廊墙上，不追人、不巡逻。直视且中间无墙时每秒扣 3.2 理智并重置背身计时；背对同一扇窗且仍在同一房间时，计时超过 10 秒直接贴脸秒杀（无视当前生命值）；离开视线或回头会清零。6/9 秒有提示，屏幕下方显示剩余秒数倒计时。
- **低理智幻觉与故障层（仅客户端）**：理智低于 50 时随机出现半透明闪烁怪物幻影（含窗户、潜行者、笑魇、派对客、悲尸、猫灵等），并叠加扫描线/RGB 错位/画面跳动的故障层；理智 0 时持续保持 1–3 个幻影、故障最大并持续抖动。观察者/死亡/观战不触发，不写入服务器、不影响队友。
- **其他**：HUD 理智阶段改为 ≥50 清醒 / 25–49 动摇 / <25 崩溃；存档格式不变；在线恢复/换层清空旧 `windowWatch`；窗灵 KillCam 复用作窗户的贴脸演出。
- **部署注意**：本次修改客户端、服务端共享关卡/实体逻辑与 `dist/`，必须重新构建并在无活跃在线玩家时重启 8787；`saves/` 与续玩存档保留。
- **发布方式**：`npm run build` → 确认 `/api/health` 无在线玩家 → 重启 8787 → 公网验证页面含 `PROTOTYPE v1.22.0`、`百叶窗`、`glitch-layer`。Funnel 地址不变。
- **玩家侧获取**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.22.0`；L18 通关后进入 LEVEL 188。
- **验证**：`npm test` 73/73；`scripts/e2e-v122.mjs` 通过（Level 188、窗户模型/警告/直视/秒杀、低理智幻觉与故障、0 理智持续幻觉、Canvas）；`e2e-v121.mjs`、`e2e-multiplayer.mjs`、`e2e-save.mjs`、`e2e-single.mjs`（19 章）最终构建通过；详见 `docs/VERIFICATION_v1.22.0.md`。

## 2027-01-01 v1.23.0 内容更新（沉浸式传送门 / 马尼拉房间 / 回廊镜像 / 红室陷阱）

- **Level 0 传送门网络**：四个角落新增 4 扇深色橡木门，底部的 1 扇红门；门在可行走地面上形成 3×3 清场，并清除从门口通往大厅中心的 L 形步行通道，保证回程后能离开门口。进入触发半径约 1.35 m 自动传送。
- **马尼拉房间（LEVEL 0.2，特殊层）**：暖黄安全屋，无怪物、生命 +1.2/s、理智 +2.2/s；6 种即食补给 + 2 份 M.E.G. 文件。文件为每人单独发事件（仅拾取者看到弹窗），同一局读取后不再刷新；食物每次进入安全屋重建。未实现每玩家独立补给、物资箱保底 3 件与定时刷新。
- **阈限回廊（LEVEL 0.3，特殊层）**：中央枢纽 + 隔离的三格宽回环长廊 + 隔离的镜像房；回环两端传送门成对；长廊中段侧门回枢纽；镜像房入口/出口分别设置重力 true/false。
- **红室（LEVEL 0.1，改造）**：红门单向；进入后 `items=[]`、无怪物，生命 -2.4/s、理智 -4.2/s；全员死亡 2.4 秒后回到进入前的大厅（满血、新背包）。修复了单人失败画面计时器不推进的问题（`LocalSession.pump` 与 `tick` 现在允许 `failed` 阶段继续更新/泵送）。
- **存档与兼容**：`ROOM_SAVE_VERSION=1` 不变。新增 `megFilesTaken`、玩家 `portalCooldown`/`gravityFlipped`；旧存档缺字段时按默认值运行。已保存的旧地图没有 `portals`，不会获得传送门，只有重新生成/进入的层级才带门。
- **验证**：`npm test` 78/78；`scripts/e2e-v123.mjs` 通过（Level 0 五门、马尼拉、M.E.G. 弹窗、即食食物、回廊循环/屏幕撕裂、镜像翻转与反向移动、侧门、返回大厅、红室死亡回大厅、Canvas 后备）；`e2e-v122`、`e2e-v121`、`e2e-multiplayer`、`e2e-save`、`e2e-single`（19 章）最终构建回归通过。
- **发布方式**：`npm run build` → 确认 `/api/health` 无在线玩家 → 重启 8787 → 公网验证页面含 `PROTOTYPE v1.23.0`、`马尼拉房间`、`meg-modal`、`portal`。Funnel 地址不变。
- **玩家侧获取**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.23.0`；预览页新增 `L0.2 马尼拉`、`L0.3 传送门`。

## 2027-01-01 v1.24.0 内容更新（不可见接缝 / 无限地图 / 无缝热切换 / 红室预取）

- **纠正方向**：v1.23 的可见门框/门面/光效已全部退出渲染。客户端不再绘制 `portalGroups`、不再调用 `buildPortalModel`、不再显示 `is-portal-jump` 撕裂层；服务端不再发送 `portal` 事件、toast 或传送音提示。
- **全部 23 层的隐藏循环**：地图生成在出口确定之后，为每层寻找一对朝向相反的墙角/死路（首选 dead-end），生成 `seam-loop-a/b`；触发半径 0.95 m、到达点距门 1.9 m、保持进入方向，循环只在同层单玩家坐标上发生，不重建地图。Level ! 的隐藏循环放在跑道外两个小凹槽，不占主直廊与撤离门；画廊沿用既有东西回环。
- **跨层无缝**：隐藏跨层接缝写 `seamless: true`，客户端 `enterSeamless()` 不调用 `setScreen/showIntro/pause/pointerLock release`，`game.loadLevel(..., {seamless:true})` 保留按住的键、体力、能量加速、视角 pitch、生命/电量/背包等，直到权威 `you` 包确认；服务端 `_loadLevel` 只在非无缝时发送“进入层”toast。Level 0 四角与马尼拉四角按对侧配对，红室与画廊增加定向到达锚点，避免朝向反转。
- **提前准备**：每次进入运行层，客户端在空闲帧为固定目标 `[14, 21, 22]` 及当前接缝的目标层 `generateMap(worldSeed, target)` 并 `getThemeTextures(theme)`；prefetch 使用与服务器相同的 `worldSeed`，实测红室预取网格与实时网格逐格一致。**未实现**常驻双 WebGL 世界或区块流式渲染；切换仍在该帧同步重建 WebGL 场景。
- **存档/协议**：`ROOM_SAVE_VERSION=1` 不变；level 消息新增 `worldSeed`（客户端预取用）；`map.portals` 新增 `hidden`/`seamless` 字段与锚点。旧存档如没有 seam 字段，客户端不渲染任何门体也不会报错。
- **验证**：`npm test` 80/80；`scripts/e2e-v124.mjs` 通过（真实按住 W 穿过 L1 同层循环；Level 0→马尼拉跨层标题/暂停/鼠标锁定/按键/朝向不打断；红室预取网格匹配并无加载页进入；无门体、无 portal 事件）；`e2e-v123`、`e2e-v122`、`e2e-v121`、`e2e-multiplayer`、`e2e-save`、`e2e-escape-run`、`e2e-single` 最终构建通过。
- **发布方式**：`npm run build` → 确认 `/api/health` 无在线玩家 → 重启 8787 → 公网验证页面含 `PROTOTYPE v1.24.0`、`v1.24 看不见的接缝传送`。Funnel 地址不变。
- **玩家侧获取**：刷新页面（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.24.0`；L0.3 标签改为“回廊”。

## 2027-01-01 v1.25.0 内容更新（联机卡顿定位 / 快照压缩 / 自适应远端插值 / 接缝直廊）

- **定位结果**：房主与访客都走 `RemoteSession` + 服务端权威 `Room`，没有房主本地模拟分支。房主通常在本机 loopback/局域网，访客走 Tailscale Funnel/WAN/DERP；另外快照原始文本 3.3–6.4KB/次、20Hz 下约 68–129KB/s/客户端，且访客远端实体固定 90ms 插值缓冲，遇高 RTT/抖动容易卡顿回弹。访客本地 FPS 低也会造成“卡”，需用新诊断区分。
- **服务端优化**：`WebSocketServer` 启用 `permessage-deflate`（threshold 512B、level 1、两端 no context takeover）；`makeTransport.send(null,msg)` 每房间广播只 `JSON.stringify` 一次并复用；`sendText` 保留 snap 的 96KB `bufferedAmount` 背压丢弃。Node 实测握手 extensions=permessage-deflate，原始 ~50KB/s 的 snap 文本对应 socket 约 23KB/s（含控制帧）。
- **客户端优化**：`recommendedInterpolationDelay(pingMs,jitterMs)` 计算 90–260ms 的**远端**平滑缓冲；`handlePong` 用相邻 RTT 估计抖动并调用 `game.setInterpolationDelay()`，同步更新现有远程玩家/怪物 motion；本地输入不受影响。
- **诊断 UI**：右上角徽章、title 与暂停菜单 `#net-detail` 显示 RTT、抖动、远端缓冲、快照频率、最大快照间隔、应用层下行负载、本地 FPS；RAF 循环维护 `frameMs` 供 FPS 显示。帮助手册更新。
- **地图/接缝**：`findGenericSeamPair` 要求接缝点沿朝向有 3 个连续直廊格（共 4 格）；Level ! 两个离道凹槽延长到 4 格，并强制跑酷电梯固定在主直廊最东端，避免较长凹槽成为最远出口。
- **验证**：`npm test` 81/81；新增 `scripts/e2e-v125.mjs` 双客户端通过（两端 permessage-deflate、RTT/抖动/快照/FPS 诊断、setInterpolationDelay 传播）；`e2e-v124`、`e2e-v123`、`e2e-v122`、`e2e-v121`、`e2e-multiplayer`、`e2e-save`、`e2e-escape-run`、`e2e-single` 最终构建通过。
- **发布方式**：`npm run build` → 确认 `/api/health` 无在线玩家 → 重启 8787 → 公网验证页面含 `PROTOTYPE v1.25.0`、`v1.25 联机延迟诊断与优化`。
- **玩家侧获取**：刷新（Ctrl+F5）后档案卡显示 `PROTOTYPE v1.25.0`；联机进游戏后查看右上角网络徽章或暂停菜单底部的 RTT/抖动/快照间隔/本地 FPS。

## 2027-01-01 v1.26.0 内容更新（开发者碰撞箱 / LEVEL 188 重做 / 蜘蛛彩蛋与 LEVEL 363）

- **开发者碰撞箱**：档案页开发者面板新增「显示碰撞箱」复选框；游戏内按 `B` 切换；偏好存 `localStorage`。WebGL 画出附近墙体（青色）、逃生障碍（橙色）、全部传送门/隐藏接缝触发圆柱（黄色，带 ID 标签）、玩家（绿色）与怪物（红色）；Canvas 回退只在雷达上绘制对应标记。颜色图例与操作已写入帮助。
- **LEVEL 188 重做**：主题 `hotel188`（酒店/公寓、木门、地毯、枝形吊灯、油画、188 铜牌）；4 台 CRT 电视机必须先从客房搬回，电视墙才解锁 Mastermind 四路频道；旧窗户怪与百叶窗开合盘不再生成。HUD 增加 `CRT 电视 0 / 4`。
- **蜘蛛与彩蛋**：主厅东侧玻璃长廊有蜘蛛巡逻与北侧蹲伏躲藏带；东端 `(41,4)` 的隐藏接缝无缝进入 LEVEL 363「你作弊了」——白色空房间，无物品、无任务、无怪物、无出口。总层数 24，主线仍 19 章。
- **边界**：没有真正二层/楼梯（“上楼搬电视”用同平面电视室近似）；玻璃是隔墙 + 躲藏带规则；蜘蛛 AI 是教程节奏近似；L363 是有限空房间 + 同层循环；未搬运视频素材。
- **发布方式**：`npm run build` → 确认 `/api/health` 的 `players:0` → 重启 8787 → 验证本机与公网页面含 `PROTOTYPE v1.26.0`、`显示碰撞箱`、`LEVEL 363`。公网地址不变。
- **本次实测**：停止旧 pid 6576；PowerShell 直接执行 `ensure-game-server.ps1` 被执行策略拦截后，用 `node server/index.js` 后台启动成功（新 pid 21064）。本机/公网 `/api/health` 均正常；`rooms:30, players:0`，`saves/` 30 个存档保留。后续优先使用 `powershell.exe -ExecutionPolicy Bypass -File scripts\ensure-game-server.ps1` 或原有登录启动项。
- **验证**：`npm test` 83/83；`e2e-v126`、`e2e-v122`（重写）、`e2e-single`、`e2e-v125`、`e2e-v124`、`e2e-v123`、`e2e-v121`、`e2e-v118`、`e2e-webgl`（复跑）、`e2e-entities-canvas`、`e2e-escape-run`、`e2e-lowspec` 通过。未重跑的历史项见 `docs/VERIFICATION_v1.26.0.md`。
- **产物**：`dist/index.html` 1,267,259 B；`play.html` / `后室回声_双击即玩.html` 各 11,964,290 B。日志 `docs/verification/*-v1.26.0.log`，截图 `docs/screenshots/99-level188-hotel-v126.png` 至 `104-tvwall-mastermind-v126.png`。
- **玩家侧获取**：Ctrl+F5 刷新后档案卡显示 `PROTOTYPE v1.26.0`；总档案为 `01 / 24`，开发预览新增 `L363 你作弊了`。

## 2027-01-01 v1.27.0 内容更新（零理智不掉速 / 拐角触发盒 / 同层接缝本地预测）

- **低理智性能**：WebGL 的 `is-glitching`/`is-glitch-zero` 故障层改为正常混合的静态扫描线与色幕，关闭整屏混合动画与 WebGL 画布 CSS 晃动；Canvas 2D 保留原动画。主循环将慢帧切成≤60ms 模拟小步（总追赶上限 0.4s），单人 `LocalSession` 以≤120ms、最多 4 段追赶；低帧率不再让疾跑变成慢动作。
- **传送触发体**：所有可交互门、回廊环与隐藏接缝升级为方形触发盒；凸角覆盖 2×2 格（8×8m），死路/普通门覆盖整格（4×4m）。到达点自动移到盒外并留净空。开发者碰撞箱用黄色盒画完整触发体，Canvas 雷达画矩形。
- **同层无缝**：生成拐角接缝 `seam-loop-a/b` 由客户端本地预测，先发 `portal` 再发离场 `state`；服务器校验出发盒后执行同一出发，保留朝向、俯仰、跳跃高度与前进动量。跨层接缝仍为服务器热切，无标题/暂停/松鼠标，本轮未做跨层客户端预测。
- **发布方式**：`npm run build` → 确认 `/api/health` 的 `players:0` → 重启 8787 → 验证公网页面含 `PROTOTYPE v1.27.0` 与 `v1.27 接缝触发区与低理智流畅性`。地址不变。
- **本次实测**：旧 pid 21064（v1.26.0）停止后新 pid 5852 启动；重启载入 35 个存档，`/api/health` 为 `ok:true, rooms:35, players:0`；公网返回 200，页面含 v1.27.0、v1.27 帮助段，长度 1,233,373 字符。
- **验证**：`npm test` 85/85；最终构建 `e2e-v127`、`e2e-v124`、`e2e-v126`、`e2e-single`、`e2e-lowspec`、`e2e-save` 通过；候选构建设有 `e2e-v122/v123/v125/v121/v118/multiplayer/entities-canvas/escape-run/webgl` 通过。`save` 的短提示竞态用 MutationObserver 修复；低配帧率阈值通过调整单步 cap 恢复。未重跑 `guest-entry/killcams/touch/public-url` 与整套串联。
- **产物**：`dist/index.html` 1,272,063 B；`play.html` / `后室回声_双击即玩.html` 各 11,969,094 B。日志 `docs/verification/*-v1.27.0.log`，截图 `docs/screenshots/106-whole-corner-portal-v127.png`、`107-zero-sanity-v127.png`。
- **玩家侧获取**：Ctrl+F5 后档案卡显示 `PROTOTYPE v1.27.0`；黄色方盒就是完整触发区。

## 2027-01-01 v1.28.0 内容更新（LEVEL 0 实体马尼拉 / 阈限回廊同层 / 统一 1m 墙纸方块）

- **马尼拉实体化**：LEVEL 0 主走廊北侧第一分支直接通向一间 3×3 格、带 5×5 墙环和唯一北门的实体小房间；不再有 `manila-door-*` 传送门，也不再加载旧 L0.2。房内 5 个补给柜（2 杏仁水、电池、绷带、M.E.G. 文件），进入后生命/理智缓慢恢复，hound/faceling/smiler 不再锁定房内玩家。旧 L0.2 return 门改为落到 L0 `l0-manila-arrive` 只到达锚点；旧 L0.2/L0.3 开发标签从预览页移除。
- **阈限回廊同层化**：主走廊北侧第二分支入口大厅尽头是四列三行木格墙（一红色错误格）。错误格 → 重力翻转的倒立镜像房 → 恢复重力进入 6 格循环故障长廊 → 北侧凹位双面传送门 → 另一面黑暗房间（黑色地板/天花/墙壳 + 紫色光柱）并可原路返回。全程 `room.level=0`，无旧 L0.3 加载/标题卡。
- **统一方块墙面**：L0 墙面改为每 1m 分格的黄色墙纸块（细菱形纹/接缝/灰色踢脚线），去掉霉斑/海报告示/通风口/深木腰线；地面格纹地毯、天花方格板和灯板同步更新。注意碰撞网格仍是 4m 格，统一方块是贴图/视觉分格而非 1m 体素碰撞。
- **测试/范围**：`npm test` 85/85；最终构建 `e2e-v128`、`v126`、`v127`、`v125`、`single`、`multiplayer`、`v122` 通过，`lowspec`（测试改为选普通抽屉杏仁水）与 `save` 单项重跑通过。旧 `v123/v124` 的 L0 马尼拉传送门断言已过时，已从聚合链移除并由 `v128` 取代。未重跑 guest-entry/killcams/touch/public-url 与整套串联；本轮未扩写其它 Escape the Backrooms 层级/实体。
- **发布方式**：`npm run build` → 确认 `players:0` → 重启 8787 → 验证公网含 `PROTOTYPE v1.28.0` 与 `v1.28 LEVEL 0 实体重做`。地址不变。
- **本次实测**：旧 pid 5852 停止后新 pid 3648 启动；`/api/health` 为 `rooms:43,players:0`，`saves/` 43 个；公网 HTTP 200，页面长度 1,238,838 字符。
- **产物**：`dist/index.html` 1,278,207 B；`play.html` / `后室回声_双击即玩.html` 各 11,975,238 B。日志 `docs/verification/*-v1.28.0.log`，截图 `docs/screenshots/109-level0-uniform-v128.png` 至 `115-v128-overview.png`。
- **边界**：没有真正的实时双视角 Portal 渲染/自己背影；木格、镜像、循环、双面门是传送门/重力/局部模型近似；没有完整重做整个 Escape the Backrooms 的所有层级与实体。

## 2027-01-01 v1.29.0 内容更新（阶段 A1：LEVEL 0 官方主线）

- **LEVEL 0 主线替换**：从原创九宫配电盘改为 4 块梯子零件→`(20,1)` 梯子组装点→钥匙→`(22,1)` Q/E 六段平衡陷阱→通电→通风管出口。配置文件 `tasks=[ladder,pitfalls]`、`puzzle='balance'`、`ladderParts=4`、`ladderKey=true`、`exitKind='pipe'`。
- **新系统**：`balance` 谜题生成/校验；`PuzzleUI._render_balance` 横梁与 Q/E 键盘/按钮 UI；HUD `obj-ladder` 4 格进度；`Room._taskLockReason` 统一锁逻辑；梯子完成才给 `hasKeycard`；地图不再随机刷 keycard；补给柜生成 4 个 ladder_part。旧九宫配电盘保留在旧关卡/测试中，不在 L0 生成。
- **保留**：实体马尼拉与阈限回廊、v1.27 的碰撞盒/同层预测、v1.28 的 1m 视觉方块墙。
- **测试**：`npm test` 86/86；最终构建 `e2e-single`（真实 E 取 4 块零件、搭梯子、取钥匙、按 Q/E 解平衡、通风管、19 章胜利）、`e2e-v128/v125/v126/v127/v122/lowspec` 通过；`e2e-multiplayer` 与 `e2e-save` 单项复跑通过。旧 `v123/v124` L0 马尼拉传送门断言未迁移，聚合链已移除。未重跑 guest-entry/killcams/touch/public-url 与整套串联。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 公网验证 `PROTOTYPE v1.29.0` 与 `v1.29 阶段 A1`。
- **本次实测**：旧 pid 3648 停止后新 pid 24860 启动；`/api/health` 为 `rooms:46,players:0`，`saves/` 46 个；公网 HTTP 200，页面 1,246,175 字符。
- **产物**：`dist/index.html` 1,286,642 B；`play.html` / `后室回声_双击即玩.html` 各 11,983,673 B。日志 `docs/verification/*-v1.29.0.log`；截图 `docs/screenshots/116-pitfalls-balance-v129.png`、`117-ladder-terminal-v129.png`。
- **范围**：这是阶段 A1，**不是**全流程完成；A2–A6（Level 1、Hub、Level 2–4）与 B–E 仍未做，目标继续 active。

## 2027-01-01 v1.30.0 内容更新（阶段 A2：LEVEL 1 宜居带）

- **LEVEL 1 重做**：`parking`/`garage` 地下车库；四角 4×4 侧房各 1 把 `elevator_key`（4 把），车库中部四辆彩车自西向东红/蓝/绿/黄作为线索；Skin-Stealer ×1、Smiler ×1（去掉 Hound/Faceling/Scratcher/Bone Thief）。
- **电梯机制**：新增 `colorcopy` 四色不重复序列谜题与 UI（四格、四色按钮、退格/清空、填满自动提交）；电梯面板需 4 把钥匙解锁，正确颜色序列才给出口通电；出口 kind 改为 elevator。Floor 4 闸门/Hub 联动未做（A3）。
- **测试/范围**：`npm test` 87/87；最终构建 `e2e-single`、`v128/v125/v126/v122/save/multiplayer` 通过；性能敏感 `v127/lowspec` 单项复跑通过。`e2e-single` 的 4 把电梯钥匙通过服务器 Room open/pickup 消息收集，colorcopy 用真实 UI；旧 v123/v124 仍未迁移，未重跑 guest-entry/killcams/touch/public-url 与整套串联。这是阶段 A2，不是全流程完成。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.30.0` 与 `v1.30 阶段 A2`。
- **本次实测**：旧 pid 24860 停止后新 pid 9676 启动；`/api/health` `rooms:49,players:0`，`saves/` 49 个；公网 HTTP 200，页面长度 1,253,717 字符。
- **产物**：`dist/index.html` 1,295,236 B；`play.html`/`后室回声_双击即玩.html` 各 11,992,267 B。日志 `docs/verification/*-v1.30.0.log`，截图 `docs/screenshots/118-colorcopy-elevator-v130.png`、`119-garage-v130.png`。

## 2027-01-01 v1.31.0 内容更新（阶段 A3：The Hub 主线段）

- **主线接入**：`MAIN_LEVEL_INDICES = [0,1,22,2,3,4,5,6,8,9,10,11,12,13,15,16,17,18,19,20]`，主线 20 章；`nextMainLevelIndex()` 按数组位置查找。L1 电梯进入 Hub，Gate.exe 后进入 Level 2。Level 22 改为 `office`/`hub` The Hub；旧 `manila-gallery` 门删除，L0 马尼拉与同层阈限支线保留。
- **Hub 任务链**：3 台 `hubterminal`（独立四位 keypad）→ `hubcomputer`（3 台齐全才解锁，password `itheardyou`，trim+lowercase）→ `hubgate`（电脑未登录锁定，按 E 运行 Gate.exe）。`Room._taskLockReason` 返回具体中文原因。
- **Hub 地图/实体**：35×35 开放大厅；东南双格宽灯光走廊（x=32..33、z=6..33，x=31 墙、z=5 入口），出口固定 `(33,33)`；Smiler ×1 固定走廊内 `(33,32)`。
- **UI**：password 输入框；HUD 按 `FINAL_MAIN_INDEX` 判定终章，Hub 显示 `HUB / 20`；预览 L1 标签改“宜居带”，新增 HUB 标签；帮助更新主线 20 章。
- **测试/范围**：`npm test` **89/89**；最终构建 `e2e-single/e2e-multiplayer/v128/v125/v126/v122` 通过；`save`、`v127` 单独复跑通过，`lowspec` 通过。`e2e-single` 的 L1 4 把钥匙仍为 Room pickup 预置；Hub 5 任务与出口 E 为真实 UI；任务/出口到达由测试传送到附近而非全程步行。`save` 首轮房主迁移 toast 时序超时、`v127` 首轮 CPU 节流速度 3.24 m/s 低于阈值，均单独复跑通过。这是阶段 A3 的 Hub 主线段，不是全流程完成；Floor 4 支线/闸门、A4–A6 与 B–E 未做。
- **存档隔离**：修复 `tests/persistence.test.js` 一处 `persist:true` 无 `saveDir` 导致每次单测污染 `saves/` 的问题（改用临时目录并清理）。53 个夹具存档备份到 `artifacts/saves-fixture-pollution-v131/`，真实存档 `MPP9.json` 保留。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.31.0`、`v1.31 阶段 A3`、`data-level="22"`。
- **出口模型**：L1 显式 `exitKind='elevator'`（`parking` 无映射时会退回普通门），Hub 显式 `exitKind='door'`（不再继承 `office` 的电梯），L2 保持 `pipe`。
- **本次实测**：旧 pid 9676 停止后先启动 pid 9172，清理夹具存档后 880，最终 exitKind 修正构建后为 pid **25040**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,257,247 字符，含上述三个标记。
- **产物**：`dist/index.html` 1,299,456 B；`play.html`/`后室回声_双击即玩.html` 各 11,996,487 B。日志 `docs/verification/*-v1.31.0.log`，截图 `docs/screenshots/120-hub-password-v131.png`、`121-hub-hall-v131.png`。

## 2027-01-02 v1.32.0 内容更新（阶段 A4：Level 2 管道梦主线）

- **主线接入**：Level 2 由 `pool`/原创水泵谜题改为 `power`/`pipedreams`、55×55、`tasks=[]`、`puzzle=null`、`chaseRun=true`，无终端/钥匙/保险丝，出口开局通电；主线仍 20 章，`pipes` 机制保留在共享库但主线暂无使用。
- **地图**：入口竖井 `(1,1)`→`(1,27)`，主廊 `x=1..53,z=27..28`，北侧支路 `x=40..41,z=22..27`，出口 `(40,22)`，主廊尽头 `(53,28)` 为死路；出生点到出口 70 格、到死路 79 格。
- **追击**：Room 把玩家出生放到 `(1,17)` 并面朝 +z，把唯一 Smiler 放到 `(1,11)` 设为 `mode='chase'`/`runChaser=true`/`alert=999`；不占用 Level ! 的 `escapeRun`。
- **测试/范围**：`npm test` **91/91**（新增 `tests/pipedreams.test.js` 2 项）；最终构建 `e2e-single`（L0→L1→Hub→Level 2 无任务直达→Level 3→…→20 章胜利）与 `e2e-multiplayer` 通过。本轮未重复运行 v128/v125/v126/v122/save/v127/lowspec（v1.31 通过记录仍有效，本轮相关层级未改）。这是 A4 主线结构，不是完整官方 Pipe Dreams：蒸汽喷口周期伤害、独立黑暗段/手电拾取、返回 Level Fun 梯子分支未做；`power` 主题整体偏暗但无强制黑暗区。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.32.0`、`v1.32 阶段 A4`、`管道梦`。
- **本次实测**：旧 pid 25040 停止，新 pid **20848**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,259,157 字符，含三个标记。
- **产物**：`dist/index.html` 1,301,782 B；`play.html`/`后室回声_双击即玩.html` 各 11,998,813 B。日志 `docs/verification/*-v1.32.0.log`，截图 `docs/screenshots/123-pipedreams-arrival-v132.png`、`124-pipedreams-corridor-v132.png`。

## 2027-01-02 v1.33.0 内容更新（阶段 A5：Level 3 电力站主线）

- **主线接入**：Level 3 由 `courtyard`/lamp + Simon 改为 `power`/`electrical`：45×45、`tasks=[{type:'breaker',count:9}]`、`puzzle=null`、`houndLightRepel=true`、`exitKind='door'`；Hound ×2、其它怪物清零（同步改 `EXTRA_ENTITY_SQUADS[3]`）；新增墙上 `breaker` direct task。
- **三区地图**：x=15、x=30 两道隔墙，门洞在 z=12..13 与 z=30..31；三区各 3 个固定贴墙断路器（共 9）；出口 `(43,43)`，出生点到出口 84 格。
- **Hound 手电**：`Room._updateHound` 仅在本层启用 `houndLightRepel`；玩家手电开启、电量>0、距离≤14、有视线、`dot>0.9` 时 Hound `lit=true` 且不移动/不攻击，移开光束恢复。
- **测试/范围**：`npm test` **93/93**（新增 `tests/electrical.test.js` 2 项）；最终构建 `e2e-single`（9 次 breaker direct task → Level 4 → … → 20 章胜利）与 `e2e-multiplayer` 通过。本轮未重复运行 v128/v125/v126/v122/save/v127/lowspec（其 v1.31/v1.32 记录仍有效）。这是 A5 主线结构，不是完整官方站：无爬行空间/通风管细节、合闸动画/区域供电视觉；Hound 只有手电钉住/恢复的简化判定，无恐惧条或驱退撤退演出。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.33.0`、`v1.33 阶段 A5`、`电力站`。
- **本次实测**：旧 pid 20848 停止，新 pid **15740**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,260,948 字符，含三个标记。
- **产物**：`dist/index.html` 1,303,915 B；`play.html`/`后室回声_双击即玩.html` 各 12,000,946 B。日志 `docs/verification/*-v1.33.0.log`，截图 `docs/screenshots/125-electrical-station-arrival-v133.png`、`126-electrical-station-hall-v133.png`。

## 2027-01-02 v1.34.0 内容更新（阶段 A6：Level 4 废弃办公室主线）

- **主线接入**：Level 4 由 `carnival`/pairs 改为 `office`/`officecount`：41×41、`noThemeProps=true`、`tasks=[{type:'officecode',count:1}]`、`puzzle='keypad'`、`exitKind='door'`；Hound×2 + Smiler×1，其它怪物清零（同步改 `EXTRA_ENTITY_SQUADS[4]`）；新增 `TASK_INFO.officecode`。
- **计数房**：48×48 米封闭房间（内部 x=4..15,z=14..25；墙环 x=3/16,z=13/26；北墙 x=8..10,z=13 唯一门洞）；固定 25 件家具：椅子 6、桌子 7、饮水机 3、书堆 9；门禁在 `(17,20)`，按“椅子→桌子→饮水机→书堆”输入 **6739**；出口 `(39,39)`，出生点到出口 76 格。
- **客户端**：`noThemeProps` 关闭随机 office 家具；新增 `officeChair/waterCooler/bookStack` WebGL 模型与 Canvas 贴图，桌子复用 desk；`officecode` 覆盖旧 keypad prompt 为计数规则、answer 6739。
- **测试/范围**：`npm test` **95/95**（新增 `tests/office.test.js` 2 项）；最终构建 `e2e-single`（计数房截图→真实 keypad UI→废弃办公室 cleared→20 章胜利）与 `e2e-multiplayer` 通过。本轮未重复运行 v128/v125/v126/v122/save/v127/lowspec（其 v1.31–v1.33 记录仍有效）。这是 A6 主线结构，不是完整官方 Abandoned Office：官方每 run 数量随机、四台售货机分别输入；本版固定 6/7/3/9 + 单 keypad；完整办公室迷宫与摄像头段未做。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.34.0`、`v1.34 阶段 A6`、`废弃办公室`。
- **本次实测**：旧 pid 15740 停止，新 pid **12196**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,265,154 字符，含三个标记。
- **产物**：`dist/index.html` 1,308,832 B；`play.html`/`后室回声_双击即玩.html` 各 12,005,863 B。日志 `docs/verification/*-v1.34.0.log`，截图 `docs/screenshots/127-office-count-room-v134.png`、`128-office-keypad-v134.png`。

## 2027-01-02 v1.35.0 内容更新（阶段 B1：Level 5 恐怖旅馆主线）

- **新主线层**：新增 `LEVELS[24]`（`displayIndex='5'`）：`hotel188`/`towerhotel`、43×43、`tasks=[hoteltrade×1, hotelcode×3]`、`puzzle=null`、`mothJellies=3`、`exitKind='door'`；Hound×1 + Smiler×1。插在 Level 4 与 Level Fun 之间，主线 20→21 章；现有 Level Fun（index 5）保留。现有 Level Fun 预览标签改为 `FUN 享乐层`，新增 `data-level="24"` 的 L5 旅馆标签。
- **地图/道具**：3 份 `moth_jelly` 木柜在 `(1,10)/(1,30)/(20,41)`；柜台 `(7,1)`，东墙三道 `hotelcode` 在 `(41,7)/(41,16)/(41,25)`；门码 `17564/05938/89472`（keypad prompt 会显示当前号码）；出口 `(41,41)`，出生点到出口 80 格。
- **Room 流程**：objectives 新增 `mothJellies/needMothJellies/hasHotelKey`；`_tryPickup` 累计果冻；hoteltrade 需 3 份果冻，完成后置 `hasHotelKey`；hotelcode 需柜台完成且前一道 hotelcode 完成；第三道完成后出口通电。
- **测试/范围**：`npm test` **97/97**（新增 `tests/hotel.test.js` 2 项）；最终构建 `e2e-single`（3 果冻预收集→真实柜台 E→3 次真实 keypad UI→恐怖旅馆 cleared→Level Fun→…→21 章胜利）与 `e2e-multiplayer` 通过。本轮未重复运行 v128/v125/v126/v122/save/v127/lowspec。这是 B1 主线结构，不是完整官方 Level 5：画像排序、完整客房/走廊迷宫与锅炉房内部未做；飞蛾果冻只用于换钥匙，门码固定且便签直接写出。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.35.0`、`v1.35 阶段 B1`、`data-level="24"`。
- **本次实测**：旧 pid 12196 停止，新 pid **7136**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,268,721 字符，含三个标记。
- **产物**：`dist/index.html` 1,313,529 B；`play.html`/`后室回声_双击即玩.html` 各 12,010,560 B。日志 `docs/verification/*-v1.35.0.log`，截图 `docs/screenshots/129-terror-hotel-hall-v135.png`、`130-hotel-keypad-v135.png`。

## 2027-01-02 v1.36.0 内容更新（阶段 B1b：Level 5 恐怖旅馆画像墙）

- **新任务**：`LEVELS[24].tasks` 改为 `[hoteltrade×1, portraitorder×1, hotelcode×3]`；新增 `TASK_INFO.portraitorder`，puzzle=`ordering`，wall mount，固定格 `(21,1)`。
- **画像谜题**：mapgen 对 portraitorder 覆盖 `kind='portrait'`、`items/secret=['童年','少年','青年','中年','老年']`、四条年龄线索；`puzzle-ui` 按 kind 显示“画像 X 比 画像 Y 年轻”，档案层不受影响。
- **流程**：柜台换钥匙 + 画像墙排序 + 三段门码 17564/05938/89472 全部完成才通电；倒序会被服务器拒绝。
- **测试/范围**：`npm test` **97/97**（hotel 测试 5 任务、画像 secret、倒序拒绝、正序通过）；最终构建 `e2e-single`（hoteltrade → portraitorder ordering → 3×keypad → 恐怖旅馆 cleared → 21 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。画像墙复用 ordering，无独立画像美术/过场；完整旅馆客房/走廊迷宫与锅炉房内部仍未做。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.36.0`、`v1.36 阶段 B1b`、`画像墙`。
- **本次实测**：旧 pid 7136 停止，新 pid **19064**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,269,781 字符，含三个标记。
- **产物**：`dist/index.html` 1,315,292 B；`play.html`/`后室回声_双击即玩.html` 各 12,012,323 B。日志 `docs/verification/*-v1.36.0.log`；截图沿用 `docs/screenshots/129-terror-hotel-hall-v135.png`、`130-hotel-keypad-v135.png`。

## 2027-01-02 v1.37.0 内容更新（阶段 B2：Level Fun 桌下躲藏与滑梯出口）

- **LEVEL FUN 重做**：index 5 改为 `fun`/`levelfun`、37×37、`noThemeProps=true`、`tasks=[]`、`puzzle=null`、`autoPowered=true`、`exitKind='slide'`、`exitName='彩色滑梯'`；只保留 4 名 Partygoer（去掉 Hound/Smiler 等，同步改 `EXTRA_ENTITY_SQUADS[5]`）。
- **桌下躲藏**：固定 16 张蛋糕桌（4×4 网格 x/z=7/14/21/28），`map.tableHides` 半径 1.75；Room `_inTableHide()`；蹲下在桌下时 Partygoer 检测跳过、已有目标清空回 patrol；站起重新暴露。5 气球 + 3 礼物固定装饰。
- **滑梯/自动通电**：无任务层开局 `powered=true`；出口 `(34,34)`、`exitKind='slide'`；游戏文案“滑入彩色滑梯 / 下一层滑梯尽头是 Poolrooms 水声”，WebGL 滑梯模型（橙黄管+彩环+EXIT 牌+光晕）。
- **测试/范围**：`npm test` **99/99**（新增 `tests/levelfun.test.js` 2 项；开发者模式 Level Fun 期望更新）；最终构建 `e2e-single`（Level 4 → Level Fun 无任务直达 → Level 6 → … → 21 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。这是 B2 主线结构，不是完整官方：无派对房选门/气球房、无完整多房间布局；桌下只做丢失目标/停追简化；桌子较稀疏；Canvas 出口仍用 door 像素贴图。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.37.0`、`v1.37 阶段 B2`、`彩色滑梯`。
- **本次实测**：旧 pid 19064 停止，新 pid **18592**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,272,808 字符，含三个标记。
- **产物**：`dist/index.html` 1,318,801 B；`play.html`/`后室回声_双击即玩.html` 各 12,015,832 B。日志 `docs/verification/*-v1.37.0.log`，截图 `docs/screenshots/131-levelfun-arena-v137.png`、`132-levelfun-arrival-v137.png`。

## 2027-01-02 v1.38.0 内容更新（阶段 B3：Level 37 泳池层）

- **新主线层**：新增 `LEVELS[25]`（display 37）：`pool`/`maze`、41×41、`tasks=[]`、`puzzle=null`、`autoPowered=true`、`exitKind='door'`、`exitName='红色短廊'`；所有怪物为 0。插在 Level Fun（index5）与 Level 6 之间，主线 21→22 章；`nextMainLevelIndex(5)=25`、`25→6`。
- **地图/流程**：复用 `carveMaze` + pool 主题；出口默认 `(39,35)`，出生点到出口寻路 84 格；dossier 新增通用 autoPowered 文案；新增 `data-level="25"` 的 L37 泳池标签，帮助改为 22 层 / 前九段。
- **测试/范围**：`npm test` **101/101**（新增 `tests/poolrooms.test.js` 2 项）；最终构建 `e2e-single`（Level Fun → 泳池层 → Level 6 → 22 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。这是 B3 主线结构，不是完整 Poolrooms：无游泳/浮力/换气、无黑瓷砖房、无多房间水下结构；干地网格步行、水面为地板贴图；出口普通 door，仅命名“红色短廊”。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.38.0`、`v1.38 阶段 B3`、`data-level="25"`。
- **本次实测**：旧 pid 18592 停止，新 pid **6268**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,273,860 字符，含三个标记。
- **产物**：`dist/index.html` 1,320,384 B；`play.html`/`后室回声_双击即玩.html` 各 12,017,415 B。日志 `docs/verification/*-v1.38.0.log`，截图 `docs/screenshots/133-poolrooms37-maze-v138.png`、`134-poolrooms37-arrival-v138.png`。

## 2027-01-02 v1.39.0 内容更新（阶段 B4：Level 6 熄灯层）

- **LEVEL 6 重做**：index 6 改为 `lightsout`/`maze`、47×47、`tasks=[]`、`puzzle=null`、`autoPowered=true`、`exitKind='door'`、`exitName='亮灯走廊'`、`wretchBlind=true`、`lidarReveal=7`；只保留 1 只 Wretch（其它怪物清零，同步改 `EXTRA_ENTITY_SQUADS[6]`）。
- **极暗主题**：`textures.js` 新增 `lightsout` palette（ambient 0.22/fog[4,5,6]/fogK 0.04），surface/props 复用 office；`voxel3d.js` 新增 LOOKS（fog 0x030405/fogDensity0.055/hemi0.22），`litMod=1000` 仅保留出生格顶灯；手电可用。
- **LiDAR/盲眼 Wretch**：`game._revealAround()` 半径取 `levelInfo.lidarReveal ?? 3`（Level6=7）；M 雷达墙线/怪物红点作为 LiDAR。Room `wretchBlind` 让 Wretch 视线 0、蹲下跳过检测并清已有目标；站起/走动有声会被听到。
- **测试/范围**：`npm test` **103/103**（新增 `tests/lightsout.test.js` 2 项；旧实体测试改到 Level1/8）；最终构建 `e2e-single`（Level37 → 熄灯层 → Level8 → 22 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。LiDAR 非独立扫描器/3D 点云，无扫描器电量/拾取/贴墙动画；Wretch 为现有 AI 盲眼简化；无闪烁灯房/完整工业设施；出口只是 door 模型。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.39.0`、`v1.39 阶段 B4`、`熄灯层`。
- **本次实测**：旧 pid 6268 停止，新 pid **18492**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,275,357 字符，含三个标记。
- **产物**：`dist/index.html` 1,322,302 B；`play.html`/`后室回声_双击即玩.html` 各 12,019,333 B。日志 `docs/verification/*-v1.39.0.log`，截图 `docs/screenshots/135-lightsout-maze-v139.png`、`136-lightsout-arrival-v139.png`。

## 2027-01-02 v1.40.0 内容更新（阶段 B5：Level ! 主线化 + The End 图书馆）

- **Level ! 主线化**：删除 `LEVELS[7].special`（保留 display '!'、escapeRun、1.16km 走廊、8 侧门、红叉 Smiler 巢、11 追击者与音乐）；`MAIN_LEVEL_INDICES` 插入 7，并在其后新增 26（The End），主线 22→24 章；`nextMainLevelIndex(25)=7`、`7→26`、`26→6`。
- **The End**：`LEVELS[26]`（display END、theme `manila`、layout `theend`、39×39、tasks `enddesk×1`、`vhsTapes=8`、door 出口“图书馆正门”、无怪物）；VHS 固定西/东墙 8 柜、前台 (19,1)；新增 `ITEM_INFO.vhs`、`TASK_INFO.enddesk`、objectives `vhsTapes/needVhsTapes`；enddesk 锁“前台还缺 N 盒录像带”。
- **兼容/测试/范围**：fall 只落红室、Level ! 出口→The End；旧 floor-fall/返回主线测试改写；新增 `tests/theend.test.js` 2 项，`npm test` **105/105**。最终构建 `e2e-single`（37→!→终章→熄灯→8→…→24 章）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。The End 只做单人固定 8 盒，非 24/32/48 缩放；无 90 秒熄灯、无完整图书馆迷宫/前台 UI/VHS 播放；Level ! 仅升主线未重做官方细节；Level 94 未插入（The End → Level6）。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.40.0`、`v1.40 阶段 B5`、`data-level="26"`。
- **本次实测**：旧 pid 18492 停止，新 pid **2384**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,277,766 字符，含三个标记。
- **产物**：`dist/index.html` 1,325,447 B；`play.html`/`后室回声_双击即玩.html` 各 12,022,478 B。日志 `docs/verification/*-v1.40.0.log`，截图 `docs/screenshots/137-theend-library-v140.png`、`138-theend-arrival-v140.png`。

## 2027-01-02 v1.41.0 内容更新（阶段 B6：Level 94 Motion）

- **新主线层**：`LEVELS[27]`（display94、theme courtyard、openYard、45×45、tasks motioncube×4、puzzle null、kingSurvival100、door 出口“城堡大门”、Hound×1+Smiler×1）；插在 The End（26）与 Level6 之间，主线 24→25 章；`26→27→6`。
- **机关/计时**：4 个 motioncube 为 floor mount 直接 E 交互；4 个全完成后 `_checkPower()` 置 `kingStarted=true/kingRemaining=100` 并锁出口，`update(dt)` 递减，归零才 powered；HUD 显示剩余秒数，dossier 加“撑过 Animated King 100 秒”。
- **测试/范围**：`npm test` **107/107**（新增 `tests/motion.test.js` 2 项；The End→27 期望、co-op 计时模拟、e2e 索引/名称更新）；最终构建 `e2e-single`（终章→Motion→熄灯→25 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。无独立 King 模型/AI/攻击、四个立方谜题、昼夜/过山丘/躲屋/城堡内部；计时仅锁出口，复用 Hound/Smiler。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.41.0`、`v1.41 阶段 B6`、`data-level="27"`。
- **本次实测**：旧 pid 2384 停止，新 pid **21708**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,279,719 字符，含三个标记。
- **产物**：`dist/index.html` 1,327,937 B；`play.html`/`后室回声_双击即玩.html` 各 12,024,968 B。日志 `docs/verification/*-v1.41.0.log`，截图 `docs/screenshots/140-motion-yard-v141.png`、`141-motion-arrival-v141.png`。

## 2027-01-02 v1.42.0 内容更新（阶段 B7：Level 3999 街机厅 + 6.1 零食间）

- **新主线层**：`LEVELS[28]`（display3999、街机厅、mall/maze 37×37、arcadepad×1、puzzle null、elevator 出口“街机厅电梯”、无怪物）；`LEVELS[29]`（display6.1、零食间、office/maze 33×33、typewriter×1、puzzle null、door 出口“休息室出口”、无怪物）。插在 10 与11 之间，主线 25→27 章；`10→28→29→11`。
- **任务**：`TASK_INFO.arcadepad`（keypad、verb 输入电梯码、票根 931）；`TASK_INFO.typewriter`（keypad、verb 敲下四位数字、顺序 3→7→5→2）。mapgen 覆盖答案 931/3752 与 prompt；两关任务/出口用通用可达格。
- **测试/范围**：`npm test` **109/109**（新增 `tests/stops.test.js` 2 项：配置/地图/主线顺序 + 错码 0000 拒绝、正确 931/3752 通电）；最终构建 `e2e-single`（Level10→街机厅→零食间→Level11→27 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。无街机小游戏/打字机交互/票根道具/NPC/独立美术；两关均普通 maze + keypad；Level 0.2 未插入（3999→6.1 直接相连），Level 7/8/0.11/188 两访等仍缺。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.42.0`、`v1.42 阶段 B7`、`data-level="28"`。
- **本次实测**：旧 pid 21708 停止，新 pid **26188**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,282,144 字符，含三个标记。
- **产物**：`dist/index.html` 1,331,341 B；`play.html`/`后室回声_双击即玩.html` 各 12,028,372 B。日志 `docs/verification/*-v1.42.0.log`，截图 `docs/screenshots/142-arcade-v142.png`、`143-snackrooms-v142.png`。

## 2027-01-02 v1.43.0 内容更新（阶段 B8：Level 0.2 重塑混乱）

- **新主线层**：`LEVELS[30]`（display0.2、重塑混乱、lobby/maze 35×35、tasks remodel×5、puzzle null、elevator 出口“翻新电梯”、Bone Thief×1、无 Hound/Smiler）；插在街机厅（28）与零食间（29）之间，主线 27→28 章；`28→30→29→11`。
- **任务/地图**：`TASK_INFO.remodel` wall mount 直接 E 交互；5 个配电箱由通用可达格放置；Bone Thief 复用旧 AI；默认 lobby 迷宫；出口最远格。
- **测试/范围**：`npm test` **111/111**（新增 `tests/remodel.test.js` 2 项；stops 顺序、puzzles 列表、e2e 索引/名称更新）；最终构建 `e2e-single`（街机厅→重塑混乱→零食间→Level11→28 章胜利）与 `e2e-multiplayer` 通过。未重复运行 v128/v125/v126/v122/save/v127/lowspec。缺官方 5 门、5 电箱回上电、Bone Thief 拉杆、冲刺电梯与专属绿光翻新美术。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.43.0`、`v1.43 阶段 B8`、`data-level="30"`。
- **本次实测**：旧 pid 26188 停止，新 pid **19812**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,283,315 字符，含三个标记。
- **产物**：`dist/index.html` 1,333,061 B；`play.html`/`后室回声_双击即玩.html` 各 12,030,092 B。日志 `docs/verification/*-v1.43.0.log`，截图 `docs/screenshots/144-remodel-v143.png`、`145-remodel-arrival-v143.png`。

## 2027-01-02 v1.45.0 内容更新（循环接缝重做 + LEVEL 5 实机走廊重做）

- **隐藏接缝**：`findGenericSeamPair` 只选单格宽直走廊切片（触发格与向内 2 格两侧实墙；向内第 3 格/向外 2 格中心可走）；成对同向；`seamArrival=true` 冻结到达点 = 触发格后方 2 格（8m）；`upgradePortalTriggers` 不再重算。短跑 5.8m/s × 1.35s = 7.83m < 10m，冷却结束时仍在触发盒内，持续循环。无直走廊时优先从厚墙开 7 格支路（不删手工地板），开放大厅才放 7×3 独立直走廊；出口/传送门/固定任务 BFS 验证；插入走廊排除任务/物品/怪物选点。Level ! 侧廊 ±6 格、Level 0 liminal 长走廊同样 8m 到达。
- **LEVEL 5 恐怖旅馆**：对照 `https://escapebackrooms.wiki/lvl-terror-hotel.webp` 实机截图，43×43 空厅改为：北侧大厅(14..28,1..7)+柜台(17,1)/画像墙(25,1)；单格宽走廊 x=21,z=8..36；两侧各 3 间 4×4 客房+单格门洞；服务支路 z=10 西 / z=26 东（接缝落点）；南端 9×4 锅炉房，出口(17,40)；果冻(16,16)/(16,21)/(26,30)；keypad(21,13)/(21,24)/(21,34)。流程与 Room 逻辑不变。
- **测试/范围**：`npm test` **112/112**（直走廊接缝、10 秒短跑循环、Level 5 新图布局/接缝落支路、31 层×24 种子 744 张图循环覆盖）；`e2e-single` 与 `e2e-multiplayer` 通过；本轮未跑 v128/v125/v126/v122/save/v127/lowspec。仍缺邮箱 LOOK UP 谜题、Deathmoth 蜂群/喷涂罐、完整锅炉房、门牌/挂锁美术；其它简化层地图未重做。
- **发布方式**：`npm run build` → 确认 `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.45.0`、`v1.45 循环接缝重做`、`data-level="24"`。
- **本次实测**：旧 pid 19812 停止，新 pid **20320**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,289,571 字符，含三个标记。
- **产物**：`dist/index.html` 1,340,047 B；`play.html`/`后室回声_双击即玩.html` 各 12,037,078 B。日志 `docs/verification/*-v1.45.0.log`，截图 `docs/screenshots/146-hotel-corridor-v145.png`，参考图 `docs/reference/level5-terror-hotel.webp`。

## 2027-01-02 v1.46.0 内容更新（真门 + 可用客房）

- **真门**：LEVEL 5 6 间客房（3×3 格、201/203/205/202/235/207）用真实 `sideDoors`：关门门格=实墙；按 E 客户端按视线方向选门并上传 doorId；服务器校验到面板距离 ≤ INTERACT_RANGE+0.8 后把门格改为 0，发 sideDoorOpened。修复 201/202 隔走廊误开对面门。
- **真房间**：每间房有床/衣柜/床头灯/扶手椅（voxel3d 3D 模型 + textures.js 2D 像素 fallback）；3 份果冻(17,14)/(17,19)/(25,30) + 3 份补给(17,30)/(25,14)/(25,19) 从随机池搬入，总数不变；hotel188 墙体移除随机 door/number 贴图，LEVEL 5 `noThemeProps:true`。keypad 改到(21,12)/(21,23)/(21,33)。
- **测试/范围**：`npm test` **113/113**；e2e-single 增加走门→按 E→门格变可走→进房实拍；e2e-multiplayer 通过；744 张图循环覆盖仍通过。门为二元开关无铰链动画；235 未接门码/挂锁；家具不可交互；The Hub/The End/Level Fun/Level 1 等仍未按实机重做。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.46.0`、`v1.46 真门与可用客房`、`data-level="24"`。
- **本次实测**：旧 pid 20320 → 新 pid **25344**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,294,671 字符，含三个标记。
- **产物**：`dist/index.html` 1,345,762 B；`play.html`/`后室回声_双击即玩.html` 各 12,042,793 B。截图 `docs/screenshots/148-hotel-door-closed-v146.png`、`149-hotel-door-open-v146.png`、`150-hotel-room-inside-v146.png`、`151-hotel-corridor-v146.png`。

## 2027-01-02 v1.47.0 内容更新（铰链门动画 + 可关门躲实体）

- **门状态机**：closed/opening/open/closing + progress；开/关 0.55s；开门 grid 先变 0、关门摆动结束才恢复 1；`_doorEntityInWay()` 在开始/结束检查玩家与怪物，防夹人；`_updateSideDoors(dt)` 每 tick 推进并在闭门完成时发 sideDoorClosed。
- **渲染**：voxel3d 门框固定、门扇挂左铰链 pivot，开≈100.8°，开门后仍存在并转入房间；`_syncSideDoors` 每帧转动；game.js 快照处理/grid 更新/本地进度平滑；HUD 打开状态显示“关上门 … 再按 E 可关上，挡住实体视线与追击”。
- **躲藏**：关闭后门格为墙，怪物寻路与视线（同一网格）被挡；单测验证 findPath 为空、hasLineOfSight=false；站门口关门被拒绝。
- **B 站参考**：BV1F2496RE2n 36 P；P6 开头 25 秒抽帧显示原版 Level 5 是豪华大堂+多厅室，非纯走廊；当前仅走廊+6 客房段，完整大堂/多厅室仍未做（未看完 160 分钟）。
- **测试/范围**：`npm test` **113/113**；e2e-single 实测 201 门开→进房→关→门格恢复（E2E_SINGLE_OK）；e2e-multiplayer 通过。235 无实机门码/挂锁；低配 Canvas 无 3D 铰链动画；其它层未重做。
- **发布方式**：`npm run build` → `players:0` → 重启 8787 → 验证 `PROTOTYPE v1.47.0`、`v1.47 铰链门与关门掩护`、`data-level="24"`。
- **本次实测**：旧 pid 25344 → 新 pid **9580**；`/api/health` `rooms:1, players:0`，`saves/` 1 个真实存档；公网 HTTP 200，页面长度 1,298,390 字符，含三个标记。
- **产物**：`dist/index.html` 1,350,147 B；`play.html`/`后室回声_双击即玩.html` 各 12,047,178 B。截图 `docs/screenshots/152-hotel-door-closing-v147.png`、`153-hotel-door-open-leaf-v147.png`、`154-hotel-door-closed-again-v147.png`；B 站参考 `docs/reference/bili-level5-p6-contact.jpg`。

## 2027-01-02 v1.48.0 内容更新（LEVEL 5 大堂扩大 + L0/L1/P6–P8 参考）

- **LEVEL 5 大堂**：19×13（x=12..30,z=1..13），8 个真实柱格、4 沙发、4 扶手椅、1 吧台绿瓶、4 盆栽；主走廊 x=21,z=14..36；6 间 3×3 客房 z=17/22/29（门 z=18/23/30）；支路 z=15/26；锅炉房不变。任务 trade(17,1)/portrait(25,1)/keypad(21,16)/(21,27)/(21,34)；果冻(17,18)/(17,23)/(25,30)；205 绷带(17,30)/202 杏仁水(25,18)/235 电池(25,23)。
- **参考核对**：桌面 L0/L1 抽帧（L0 黄墙柱廊/梯子/横梁 Q/E/通风管；L1 停车库/颜色密码电梯/白色钥匙房/枢纽隧道）；B 站 P6–P8 整段下载抽帧（P6 豪华大堂+长走廊；P8 管道/红阀暗锅炉房）。
- **测试/上线**：113/113；e2e-single（大堂实拍、真门开关、恐怖旅馆 cleared）/e2e-multiplayer 通过；dist/index.html 1,353,100 B；play/offline 12,050,131 B；旧 pid 9580→新 pid 8900；公网 1,300,923 字符含 v1.48.0/help。
- **范围**：仍未完成完整 LEVEL 5/Level 1 剩余段/其它层/全流程；未看完 160 分钟全片。

## 2027-01-02 v1.49.0 内容更新（Room 235 挂锁）

- 235 房默认 locked；唯一 hotelcode padlock 移到门旁 (21,23)，答案 17564；完成后解锁 235 门；原走廊三道 keypad 改一道。快照/ HUD 支持 locked；客户端显示“被挂锁锁住”。
- 单测 113/113；e2e-single/multiplayer 通过；dist/index.html 1,354,356 B；play/offline 12,051,387 B；旧 pid 8900→新 pid 25884；公网 1,301,872 字符含 v1.49.0/help。
- 未完成：邮箱 LOOK UP 拼字、三选一随机码、完整酒店多厅室与 P8 锅炉房流程、L0/L1 剩余段及其它层；全流程未完成。

## 2027-01-02 v1.50.0 内容更新（邮箱 LOOK UP + 235 随机挂锁码）

- 大堂 6 邮箱任务（letters L/O/O/K/U/P），全部完成揭示 235 锁码（三候选按种子随机）；邮箱未完成时 hotelcode 被锁；235 门挂锁解锁后按 E 可开。任务总数 9。
- 单测 113/113；e2e-single/multiplayer 通过；dist/index.html 1,356,184 B；play/offline 12,053,215 B；旧 pid 25884→新 pid 25344；公网 1,303,195 字符含 v1.50.0。
- 未完成：真实邮箱模型/笔记本 UI、完整酒店/P8/其它层；全流程未完成。

## 2027-01-02 v1.51.0 内容更新（锅炉房隔墙与设备）

- 锅炉房 13×5（x15..27,z37..41）+两道错位隔墙 S 路线；4 管道/1 红罐/2 红阀轮/3 温度计/1 绿出口灯；出口(15,37)；接缝未变。仍 hotel188 明亮主题，未做暗光照与可交互 P8 流程。
- 单测 113/113；e2e-single/multiplayer 通过；dist 1,360,043 B；play/offline 12,057,074 B；旧 pid 25344→新 pid 22428；公网 1,306,812 字符含 v1.51.0。

## 2027-01-02 v1.52.0 内容更新（Level 0 起点开放柱廊大厅）

- L0 `carveLobby0Extras` 新开 12×10 黄墙大厅、4 个真实柱格；保留顶部长廊/Manila/阈限/红室/迷宫支线与全部 L0 流程。
- 单测 114/114；e2e-single/multiplayer 通过；dist/index.html 1,360,508 B；play/offline 12,057,539 B；旧 pid 22428→新 pid 22340；公网 1,307,064 字符含 v1.52.0。
- 未重排 L0 全层；Level 1/5/其它层与全流程仍未完成。

## 2027-01-02 v1.53.0 内容更新（Level 1 白色钥匙房 + 扭钥匙）

- 车库南侧 7×7 白色钥匙房（x15..21,z25..31）+ 真实 sideDoor；keyturn 6 次快速 E、>1.2s 重置；L1 tasks=elevator+keyturn；出口需两者完成。
- 单测 116/116；e2e-single/multiplayer 通过；dist/index.html 1,362,305 B；play/offline 12,059,336 B；旧 pid 22340→新 pid 22312；公网 1,308,446 字符含 v1.53.0。
- 仍缺完整白色房间群/枢纽隧道/P2 后段/其它层；全流程未完成。

## 2027-01-02 v1.54.0 内容更新（The Hub 基地+隧道+编号门）

- Hub 新布局：北侧 MEG 基地（任务坐标不变）+隔墙门洞、南下通道、30×5 公路隧道、6 扇真实编号门/3×3 alcove、右侧灯光出口走廊 wallX=31 实墙；3 终端→itheardyou→Gate.exe→灯光走廊不变。
- 单测 116/116；e2e-single/multiplayer 通过；dist 1,364,233 B；play/offline 12,061,264 B；旧 pid 22312→新 pid 21480；公网 1,310,022 字符含 v1.54.0。
- 缺完整实机公路/门牌/门后内容/MEG 基地与其它层；全流程未完成。

## 2027-01-02 v1.55.0 内容更新（Level 2 蒸汽喷口）

- 主走廊 5 个 steamVent（x=12/20/28/36/44，两管道道交替）；5s 周期/1.5s 热窗口；喷口格每 0.65s 扣 6HP/4 理智，切道可躲；3D+2D 实体。
- 单测 117/117；e2e-single/multiplayer 通过；dist 1,365,834 B；play/offline 12,062,865 B；旧 pid 21480→新 pid 26592；公网 1,311,409 字符含 v1.55.0。
- 未做喷口动画/声效/独立节奏及 L2 其它实机段；其它层/全流程未完成。

## 2027-01-02 v1.56.0 内容更新（The End 90 秒熄灯）

- 归档 VHS 后出口锁 90 秒，HUD 倒计时，归零通电；24/32/48 缩放/黑暗视觉/追逐实体未做。
- 单测 117/117；e2e-single/multiplayer 通过；dist 1,367,049 B；play/offline 12,064,080 B；旧 pid 26592→新 pid 11128；公网 1,312,379 字符含 v1.56.0。

## 2027-01-02 v1.57.0 内容更新（The End 录像带按人数缩放）

- 官方/社区资料：单人 24、双人 32、3–4 人 48；地图扩为 48 柜位（z4..27 两侧），Room 进层按人数保留 24/32/48 并设置 needVhsTapes，5–6 人按 48 封顶；保留 90 秒熄灯。
- 单测 118/118；e2e-single/multiplayer 通过；dist/index.html 1,367,755 B；play/offline 12,064,786 B；旧 pid 11128→新 pid 17980；公网 1,312,849 字符含 v1.57.0。
- 未做：进层后人员变动重算、空柜保留/重排、熄灭视觉/追逐实体/音效、完整 The End 迷宫；其它层与全流程未完成。

## 2027-01-02 v1.58.0 内容更新（Level 1 白色附楼）

- 白色钥匙房东侧新增白色走廊（x22..30,z26..28）+ 白色办公室（x24..28,z20..24）+ 白色书架间（x24..28,z30..34），两扇真实 whiteRoom 铰链门；WebGL 浅色墙/地/顶覆层与白色门框，房内放书架/办公桌/办公椅/书堆（现有道具模型）；可选探索，不改主线。
- 单测 120/120；e2e-single（含白色附楼截图）/multiplayer 通过；dist/index.html 1,371,225 B；play/offline 12,068,256 B；旧 pid 17980→新 pid 13032；公网 1,315,795 字符含 v1.58.0。
- 未做：完整白色房间群、家具交互、2D 白色覆层、专属音效、Level 1 其余段；其它层与全流程未完成。

## 2027-01-02 v1.59.0 内容更新（Level 5 锅炉房 Deathmoth）

- Level 5 新增 1 只 Deathmoth，固定出生在锅炉房东侧 (25,40)；复用既有 hunter AI（手电光下 sight ×1.35）、3D/2D 模型、振翅音频、击杀镜头。
- 单测 121/121；e2e-single（锅炉房 Deathmoth 截图）/multiplayer 通过；dist/index.html 1,371,885 B；play/offline 12,068,916 B；旧 pid 13032→新 pid 25388；公网 1,316,149 字符含 v1.59.0。
- 未做：蜂群/巢穴/喷涂罐、暗 P8 锅炉房光照与喷气、Deathmoth 专属新 AI、Level 5 其余多厅室/客房；其它层与全流程未完成。

## 2027-01-02 v1.60.0 内容更新（Level 5 锅炉房暗混凝土覆层）

- WebGL 锅炉房增加暗色混凝土墙/地/顶与两列隔墙立方，按入口 (21,37) 和出口墙格 (15,37) 留空，加绿色工业点光；红罐/阀轮/仪表/管道/Deathmoth 保留；任务/门/碰撞不变。
- 单测 122/122；e2e-single（暗锅炉房与暗色 Deathmoth 截图）/multiplayer 通过；dist/index.html 1,373,550 B；play/offline 12,070,581 B；旧 pid 25388→新 pid 5504；公网 1,317,604 字符含 v1.60.0。
- 未做：2D 暗色 fallback、独立黑暗光照/雾、喷气/蜂群/喷涂罐、可交互温度计/阀门、Level 5 多厅室/更多客房与完整 P8 流程；其它层与全流程未完成。

## 2027-01-02 v1.61.0 内容更新（Level 5 锅炉房双阀轮任务）

- 锅炉房两只阀轮成为 boilervalve×2 直接交互任务，格位 (18,39)/(22,41)；未换到锅炉房钥匙时锁定，交易后解锁；总任务 11，全部完成后出口通电。
- 单测 123/123；e2e-single（两次 completed direct task boilervalve、恐怖旅馆 cleared）/multiplayer 通过（首次联机 Level 0 跳跃 3s 超时，原样重跑通过）；dist/index.html 1,374,580 B；play/offline 12,071,611 B；旧 pid 5504→新 pid 2392；公网 1,318,221 字符含 v1.61.0。
- 未做：压力/温度计交互、阀门转动动画/音效、物理锅炉房门、喷涂罐/蜂群、Level 5 多厅室/更多客房与完整 P8 流程；其它层与全流程未完成。

## 2027-01-02 v1.62.0 内容更新（Level 5 锅炉房物理挂锁门）

- 锅炉房入口 (21,37) 新增真实 boiler-door：初始墙/锁，hoteltrade 交易后通用解锁逻辑开锁，E 可开/关；出口固定 (15,37)，锅炉房加入缝合走廊禁区；235 门码门不变。
- 单测 124/124；e2e-single（真实 E 开 201、两次 boilervalve、真实 E 开锅炉门、恐怖旅馆 cleared）/multiplayer 通过；dist/index.html 1,375,963 B；play/offline 12,072,994 B；旧 pid 25384→新 pid 22228；公网 1,319,235 字符含 v1.62.0。
- 未做：锅炉门独立金属美术/音效、压力/温度计交互、阀门动画、喷涂罐/蜂群/完整 P8 流程、Level 5 多厅室/更多客房；其它层与全流程未完成。

## 2027-01-02 v1.63.0 内容更新（按实机流程纠错）

- L0 梯子未完成只显示散件、完成后保留完整梯子；平衡陷阱改为真实房间单梁+Q/E 校准+踩偏/失衡回入口（到对岸自动完成，无弹窗）；Level 2 改为单条直管道（删除入口竖井/支路/死路/自造蒸汽喷口）；红室删除红门，改为踩 L0 塌落地板掉入。
- 单测 128/128；e2e-single（梯子未搭/已搭、平衡房间、直管道截图）/multiplayer 通过；dist/index.html 1,380,264 B；play/offline 12,077,295 B；旧 pid 22228→新 pid 26472；公网 1,323,141 字符含 v1.63.0。
- 未做：完整实机 L0/L2 布局、官方精确平衡序列、Level 2 其余细节与其它层；全流程未完成。

## 2027-01-02 v1.64.0 内容更新（Level 0 平衡区梁格）

- 平衡房间由单条独梁改为 9×9 横梁网格（x3..11,z20..28；65 梁格/16 方孔坑格）；Q/E、踩空/失衡回入口、到对岸自动完成不变。
- 单测 128/128；e2e-single（梁格截图）/multiplayer 通过；dist/index.html 1,380,807 B；play/offline 12,077,838 B；旧 pid 26472→新 pid 24732；公网 1,323,469 字符含 v1.64.0。
- 未做：官方逐格复刻/精确六段平衡序列、2D 梁格覆层；其它层与全流程未完成。

## 2027-01-02 v1.65.0 内容更新（Level 0 手电筒拾取）

- L0 开局无手电；起点柱廊左侧柜子 (1,3) 拾取后才可按 F 开关并消耗电池；非 L0 层自动拥有。新增手电筒 3D/2D 美术、服务器/客户端 hasFlashlight 状态。
- 单测 130/130；e2e-single/multiplayer 通过；dist/index.html 1,382,530 B；play/offline 12,079,561 B；旧 pid 24732→新 pid 18752；公网 1,324,853 字符含 v1.65.0。
- 未做：独立白色手电筒房、拾取动画/音效、其它层与全流程细节。

## 2027-01-02 v1.66.0 内容更新（Level 0 白色手电筒房间）

- 新建起点柱廊东侧 5×7 白色房间（x18..22,z5..11，入口走廊 x13..17,z7），白覆层+书架/书桌/书堆；手电筒移到东墙柜子 (22,7)。F 门控与非 L0 自动拥有不变。
- 单测 130/130；e2e-single（白房间截图）/multiplayer 通过；dist/index.html 1,383,527 B；play/offline 12,080,558 B；旧 pid 18752→新 pid 24036；公网 1,325,607 字符含 v1.66.0。
- 未做：官方黄色楼梯/完整房间布局、2D 白色覆层与其它层/全流程细节。

## 2027-01-02 v1.67.0 内容更新（Hub 终端找相同谜题）

- 三台 hubterminal 改为四列图案匹配（matchcolumns）：目标 4 符号、4 列候选唯一正确列；错误列重看。电脑口令/Gate.exe/灯光走廊不变。
- 单测 130/130；e2e-single（3 次 matchcolumns、枢纽 cleared）/multiplayer 通过；dist/index.html 1,386,500 B；play/offline 12,083,531 B；旧 pid 24036→新 pid 24360；公网 1,328,168 字符含 v1.67.0。
- 未做：参考里的独立电闸滑块、终端精确图案/美术/音效；其它层与全流程未完成。

## 2027-01-02 v1.68.0 内容更新（Hub 前哨配电闸）

- 新增 5 个 hubpower 配电闸任务（基地南墙 x21..25,z5）：3 终端 → 5 闸全部扳上 → 解锁电脑 → itheardyou → Gate.exe；Hub 总任务 10；直接 E 任务，复用 breaker 模型。
- 单测 130/130；e2e-single（3 次 matchcolumns、5 次 hubpower、枢纽 cleared）/multiplayer 通过；dist/index.html 1,387,535 B；play/offline 12,084,566 B；旧 pid 24360→新 pid 14180；公网 1,328,873 字符含 v1.68.0。
- 未做：参考里的统一五滑块 POWER MANAGER 面板/供电百分比/灯光变化、精确终端美术；其它层与全流程未完成。

## 2027-01-02 v1.69.0 内容更新（Hub POWER MANAGER）

- 5 个独立 hubpower 任务合并为 1 个，新增 powergate 谜题界面：5 根竖向电闸、进度条、逐根切换，全部扳上后解锁电脑；Hub 总任务 6。
- 单测 130/130；e2e-single（powergate 截图、solved puzzle powergate、枢纽 cleared）/multiplayer 通过；dist/index.html 1,391,025 B；play/offline 12,088,056 B；旧 pid 14180→新 pid 20252；公网 1,332,005 字符含 v1.69.0。
- 未做：供电百分比数字、灯光变化、精确 3D 面板；其它层与全流程未完成。

## 2027-01-02 v1.70.0 内容更新（Level 0 平衡陷阱、红室唯一入口、物品栏/理智值）

- 红室只能踩 Level 0 的 `redFall` 塌陷地板块进入；随机踩空已排除红室，并删除达到次数后强制进红室的分支。
- 平衡房改为 65 个窄梁格/16 个方孔；Q/E 改为按住倾斜，踩出梁带（中心线 ±0.45m）或失稳落到下层 `(14,27)`，沿楼梯 `(19,20)` 回到通风管一侧并完成任务，不再重置入口。
- HUD 常驻血条/快捷栏隐藏；按 I 打开 12 格物品栏，右侧显示 SANITY 条 + 脑图标；数字键仍能使用补给。
- 无头 e2e 的 Pointer Lock 会通过 Windows `ClipCursor` 限制真实鼠标（最小复现：`23,102–733,572`）；`scripts/virtual-pointer-lock.mjs` 改为页面内虚拟锁定，e2e-single 采样系统 clip 始终为 `0,0–2160,1440`。
- 单测 129/129；e2e-single（12 格物品栏、落层 `(14,27)`、楼梯完成任务）/multiplayer 通过；dist/index.html 1,408,470 B；play/offline 12,105,501 B；旧 pid 20252→新 pid 17144；公网 1,348,665 字符含 v1.70.0。
- 未做：真正双层高差、下层大体量迷宫、绳子救援、完整官方平衡房地图、物品栏精确美术；其它层与全流程未完成。详见 `docs/VERIFICATION_v1.70.0.md`。

## 2027-01-02 v1.71.0 内容更新（Level 0 平衡梁放绳救援）

- 按 P1 补上平衡梁对岸的绳子：完成 `pitfalls` 后，对岸玩家按 E 放绳/收绳；下层落点 `(14,27)` 的队友看到提示后按 E 顺绳回到上层 `(7,28)`；楼梯路线仍可用。
- 服务器 `objectives.pitRopeLowered` 随存档保存；`you` 快照新增 `ropeCanLower/ropeCanClimb/ropeLowered`；客户端用现有交互提示显示“放下绳子/抓住绳子”；3D 对岸有盘绳/垂下绳状态。
- 新增 `tests/pit-rope.test.js` 两条；联机 e2e 验证 host 放绳 → guest 爬回。单测 131/131；e2e-single / e2e-multiplayer 通过；dist/index.html 1,412,209 B；play/offline 12,109,240 B；旧 pid 17144→新 pid 22008；公网 1,351,920 字符含 v1.71.0。
- 未做：绳子拾取、鼠标左键/F 交互、绳长物理/拉绳动画、真正双层高差、完整官方地图；其它层与全流程未完成。详见 `docs/VERIFICATION_v1.71.0.md`。

## 2027-01-02 v1.72.0 内容更新（Level 1 白色钥匙房真实钥匙门）

- `keyturn` 任务移到白色钥匙房东墙门旁；新增锁定的真实铰链门 `keyturn-door`（`(22,27)`，`unlockTaskType:'keyturn'`），白色附楼走廊从 `x=23` 起，三格入口封闭。
- 连续快速按 E 6 次：门解锁并自动开始打开（`opening → open`），之后才能进入白色走廊/办公室/书架间；直接按 E 会被锁住，慢速转动仍重置。
- `TASK_INFO.keyturn` 改为墙挂并新增黄铜钥匙模型；单测 130/130；e2e-single 记录 `completed direct task keyturn`；联机 e2e 通过；dist/index.html 1,413,410 B；play/offline 12,110,441 B；旧 pid 22008→新 pid 26048；公网 1,352,832 字符含 v1.72.0。
- 未做：完整 Level 1 地图重排、钥匙拾取/旋转动画/音效、Floor 4/Hub 独立支线、其它层与全流程。详见 `docs/VERIFICATION_v1.72.0.md`。

## 2027-01-02 v1.73.0 内容更新（The Hub Gate.exe 终端窗口）

- `hubgate` 改成 `gateexe` 谜题：登录 M.E.G. 电脑后打开老式 Gate.exe 窗口，点击“运行 Gate.exe”并等覆盖进度到 100% 才完成；直接 E/错误答案不算完成。
- 新增终端标题栏、文件图标、进度条、按钮和 CRT 样式；任务链仍为 3 终端 → POWER MANAGER → itheardyou → Gate.exe，Hub 总任务 6。
- 单测 130/130；e2e-single 记录 `screenshot puzzle-hub-gateexe`、`solved puzzle gateexe`、`枢纽 cleared`；联机 e2e 通过；dist/index.html 1,418,204 B；play/offline 12,115,235 B；旧 pid 26048→新 pid 14984；公网 1,357,206 字符含 v1.73.0。
- 未做：真实可执行文件/Windows 桌面、Gate.exe 与电脑同一界面的文件图标、Floor 4 往返链路、其它层与全流程。详见 `docs/VERIFICATION_v1.73.0.md`。

## 2027-01-02 v1.74.0 内容更新（The Hub 绿色门禁拨片）

- Hub 在 Gate.exe 之后新增 `huboverride` 绿色墙装拨片，位于隧道东墙 `(30,14)`；Gate.exe 完成后不再自动通电，走到拨片按 E 才解锁出口，Hub 总任务 7。
- 新增拨片模型、锁定提示“先运行 Gate.exe，才能按下前哨门禁拨片”与 Hub 测试；单测 130/130；e2e-single 含 `completed direct task huboverride`、`枢纽 cleared`；联机 e2e 通过；dist/index.html 1,419,257 B；play/offline 12,116,288 B；旧 pid 14984→新 pid 11068；公网 1,357,963 字符含 v1.74.0。
- 未做：Floor 4 闸门/往返、官方完整 Hub 隧道细节、拨片动画/音效、其它层与全流程。详见 `docs/VERIFICATION_v1.74.0.md`。

## 2027-01-02 v1.75.0 内容更新（Level 0 下层地面箭头）

- 在 8×9 下层房间的落点 `(14,27)` → 楼梯 `(19,20)` 路线铺 7 个黄色地面箭头；只做水平箭头视觉指引，不改服务器落层/楼梯/放绳逻辑。
- 单测 130/130；e2e-single 增加 `v175-l0-lower-arrows` 截图并继续通过；联机 e2e 通过；dist/index.html 1,432,742 B；play/offline 12,129,773 B；旧 pid 11068→新 pid 20940；公网 1,371,310 字符含 v1.75.0。
- 未做：官方贴图/动画箭头、更大的真实下层空间、其它层与全流程。详见 `docs/VERIFICATION_v1.75.0.md`。

## 2027-01-02 v1.76.0 内容更新（新增 Floor 4 中转层与 Level 1 ↔ Hub 往返）

- 新增 `LEVELS[31]` 停车库四层（1F4）：31×31 混凝土层、真实 Hub 门 `floor4-hub-door`（门格 15,15；门后 16,15 的 Portal 目标 22）、固定 Level 2 闸门 29,29、绿色拨片任务 29,27。
- 主线改为 `Level 1 → Floor 4 → Hub → Floor 4 → Level 2`；`hubGateCompleted` 跨层持久，Gate.exe 后 Hub 出口回 Floor 4，绿色拨片解锁后才打开 Level 2 闸门；Hub 任务回到 6，拨片从 Hub 移到 Floor 4。
- 单测 133/133；e2e-single 真实经过两次 Floor 4（`Floor 4 hub door entered The Hub`）；联机 e2e 通过；dist/index.html 1,435,060 B；play/offline 12,132,091 B；旧 pid 20940→新 pid 16680；公网 1,373,251 字符含 v1.76.0。
- 未做：官方 Floor 4 完整地图、正式 Hub 门到达点/动画、独立闸门模型/音效、其它层与全流程。详见 `docs/VERIFICATION_v1.76.0.md`。
