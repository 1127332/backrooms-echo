# 公网联机部署指南（v1.14.0）

游戏使用同源 WebSocket（`/ws`）和一个 HTTP 健康检查（`/api/health`）。服务器可以整站托管：把公网地址发给好友，他们打开页面即可，无需安装任何东西。也可以只把静态单文件 HTML 发给好友，让他们在 **主菜单 → 联机服务器** 填入同一个公网地址。

## 方案 A：部署到渲染/云平台（推荐，固定域名）

仓库包含 `Dockerfile`、`render.yaml`、`railway.json`。服务器监听 `process.env.PORT || 8787` 和 `0.0.0.0`，静态文件来自 `dist/`（构建时由 `npm run build` 生成）。

### Render Blueprint（免费层可用，但会休眠）
1. 把本项目（尤其 `backrooms-echo/` 目录）推送到一个 GitHub 仓库。
2. Render Dashboard → **New → Blueprint** → 选该仓库；如果 `render.yaml` 在子目录，把 Blueprint 路径设为 `backrooms-echo/render.yaml`。
3. 部署完成后得到 `https://<name>.onrender.com`。打开该地址：页面由同一服务器提供，前端自动使用 `wss://<host>/ws`，不需要填服务器地址。
4. 房主点 **创建联机房间** 得到 4 位房间码，把 `https://<name>.onrender.com` + 房间码发给好友；好友用浏览器打开并加入。

- Render 免费实例空闲后会休眠：首次访问要等几十秒唤醒；**休眠/重启会清空内存里的房间**（房间码失效，重新创建即可）。需要稳定多人房间请选付费常驻实例。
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
- 房间状态只在单进程内存：不支持跨实例共享/重连恢复；免费实例休眠会丢失房间。当前没有账号、封禁、聊天与限速；只适合和朋友玩，不要公开当高防服务。

## 2027-01-01 实际操作记录

- GitHub 公开仓库已创建：<https://github.com/1127332/backrooms-echo>（v1.14.0 源码，main 分支）。
- 在 Render 中已用 **New Web Service → Public Git Repository** 连接到该仓库，Docker 被自动识别，Branch=main、Instance Type=Free ($0/month)。
- 点击 Deploy 后 Render 强制弹出 **Add Card** 弹窗（“For verification, we'll perform a temporary authorization of $1”），只有添加卡/取消，没有跳过选项；**未添加任何银行卡，服务未创建**。你需要在自己的 Render 账号里完成支付方式验证后，才能继续用这个免费实例；如不愿绑卡，请改用其他平台或 Cloudflare 临时隧道。
- Cloudflare Quick Tunnel 在该网络连续返回 `429`（quick tunnel provisioning failed）；LocalTunnel 可拿到 `https://….loca.lt`，但普通浏览器首先会看到要求输入房主 IP 的警告页，不适合直接给朋友；localhost.run 的 TLS 握手失败；Pinggy 需要登录密钥。故没有把任何临时地址当成正式结果。
