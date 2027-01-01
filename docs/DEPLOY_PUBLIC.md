# 公网联机部署指南（v1.21.0）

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
