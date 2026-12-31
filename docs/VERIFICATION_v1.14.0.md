# 《后室：回声》v1.14.0 公网联机支持验证报告

日期：2026-12-31 · 用户需求：让公网也能玩。

## 1. 改了什么

### 客户端可配置公网服务器
- `src/net.js` 新增并导出：
  - `normalizeServerUrl(value)`：`https://host` → `wss://host/ws`；`http://host:8787` → `ws://host:8787/ws`；已以 `/ws` 结尾则保留；`wss://host/sub/` → `wss://host/sub/ws`；裸 `host` 默认 `https://`；只接受 http(s)/ws(s)，其他协议（例如 `ftp://`）抛错。
  - `getStoredServerUrl()` / `saveServerUrl(value)`：读写 `localStorage['backrooms.publicServerUrl.v1']`，保存空值即恢复默认。
  - `getWebSocketUrl()`：保存了公网地址时优先使用；否则 `file://` 页面回退 `ws://127.0.0.1:8787/ws`，`http(s)` 页面使用同源 `ws(s)://location.host/ws`。
  - `getHttpHealthUrl()`：从 WS 地址推出 `/api/health` 的 http(s) 地址。
  - `RemoteSession.connect()` 在离线单文件且没有配置公网地址时给出明确的中文提示（去「联机服务器」填房主给的 https:// / wss:// 地址）。
- `src/main.js` 新增 `setupPublicServerUI` / `refreshServerStatus`：读取 `?server=...` 参数并保存；主菜单「联机服务器」面板显示当前地址；「保存并检测」会保存并 `fetch(getHttpHealthUrl())`，成功显示 `已连接 · wss://… · 房间 N · 在线 M 人`；失败会提示 https 页面连 ws:// 的混合内容限制；「恢复默认」清空。状态文案在 `#server-status`。
- `index.html` 新增 `#server-config` 折叠面板、`#server-url` 输入、`#server-save-btn`、`#server-clear-btn`、`#server-test-result`；大厅/帮助文字改为“公网服务器 + 房间码”，不再只写局域网。版本号 v1.14.0。
- `server/app.js` 的 JSON 响应（含 `/api/health`）增加 `Access-Control-Allow-Origin: *`，让 `file://` 单文件页面也能检测公网健康状态；WebSocket 本身不受 CORS 限制。服务器仍监听 `PORT` 环境变量（默认 8787）与 `HOST || 0.0.0.0`，并提供 `dist/` 静态站点。

### 公网部署 / 临时隧道
- 新增 `Dockerfile`（Node 22-alpine，`npm ci` → `npm run build` → `npm prune --omit=dev` → `node server/index.js`，`HEALTHCHECK /api/health`）、`.dockerignore`。
- 新增 `render.yaml`（Render Blueprint，`runtime: docker`、`plan: free`、`healthCheckPath: /api/health`）、`railway.json`（Dockerfile + healthcheck）。
- 新增 `scripts/public-host.mjs` 与 `npm run public`：检查 `http://127.0.0.1:8787/api/health`，没服务则启动 `node server/index.js`；寻找 `cloudflared`（`CLOUDFLARED_PATH`、`.tools/cloudflared(.exe)`、PATH），运行 `cloudflared tunnel --url http://127.0.0.1:8787 --no-autoupdate`，从输出解析并打印 `https://*.trycloudflare.com`。缺少 cloudflared 时给出下载地址和云部署指引。Ctrl+C / 子进程退出会清理。
- 新增 `docs/DEPLOY_PUBLIC.md`：Render Blueprint 一键步骤、Railway/自建 Docker/VPS + 反向代理 `/ws` 与 `/api/health`、cloudflared 临时隧道、单文件 HTML 填写同一个服务器地址的方式与参数、免费层休眠丢房间等限制。

## 2. 已实际验证

- `npm test`：**36 / 36** 通过。新增 `tests/public-server.test.js`：`normalizeServerUrl` 的 https/http/wss/带路径/裸主机/空值/非法协议 7 类断言。
- 新增 `scripts/e2e-public-url.mjs`：真实 Chrome 用 **`file://` 打开单文件 HTML**（`?server=ws://127.0.0.1:<测试端口>/ws`），验证：
  - `?server=` 已保存到 localStorage 为规范化后的 ws URL；
  - 在面板填 `http://127.0.0.1:<port>`，点保存并检测，在 `file://` 页跨源请求 `http://…/api/health` 成功，显示 `已连接 · ws://127.0.0.1:23359/ws · 房间 0 · 在线 0 人`；
  - 两个独立浏览器上下文分别创建/加入同一房间，均进入 lobby，玩家数 2（真实 WebSocket 通信，房间码连接成功）。
  - 输出：`E2E_PUBLIC_URL_OK`。这是“自定义公网地址机制”的本地等价验证（用本地地址代替公网 https 地址），不是对真实公网链路/云平台/TLS 证书的验证。
- 完整 e2e 最终结果：**9 套全过**（原 8 套 + 新 `e2e-public-url`），日志 `docs/verification/e2e-v1.14.0.log`：`E2E_WEBGL_OK`、`E2E_STANDALONE_OK`、`E2E_SINGLE_OK`、`E2E_MULTIPLAYER_OK`、`E2E_LOWSPEC_OK`、`E2E_ESCAPE_RUN_OK`、`E2E_ENTITIES_CANVAS_OK`、`E2E_TOUCH_OK`、`E2E_PUBLIC_URL_OK`。

### 未能验证的部分（必须说明）
- **没有拿到真实公网地址**：GitHub 下载 cloudflared 只有约 25 KB/s，150 秒只下到 3.7 MB / 53 MB 后超时；Windows schannel 首次还有吊销检查错误。`npx localtunnel` 一分钟内没有输出，已被终止。故 **没有** 在本环境实际跑通 `https://*.trycloudflare.com` 的公网连接。
- **没有部署到 Render/Railway**：这需要用户的 GitHub 与云平台账号，以及平台授权/付费选择；本环境没有也不应擅自登录用户账号。交付的是部署配置与说明，不是“已经上线的公网站点”。
- **没有固定的公网域名/服务器**。要永久在线，用户需按 `docs/DEPLOY_PUBLIC.md` 自己部署（或把仓库给可信的人代部署）；不使用临时隧道时，必须保持一台机器/云实例在线。
- 未在任意外部网络下验证 WebSocket 穿过公司/校园防火墙与免费平台冷启动；`wss://` 依赖平台/反代的 HTTPS 终止；如果代理不支持 WebSocket Upgrade，会连接失败。

## 3. 回归与构建

- 最终 `npm test`：**36 / 36** 通过（`docs/verification/unit-v1.14.0.log`）；完整九套（原八套 + 新 `e2e-public-url`）回归 **全过**。构建的 WebGL L0 为 36.6 fps / 130 calls / 169,726 tris（1440×900 均衡），单文件 HTML **1061.5 kB**。`e2e-public-url` 最终日志显示同源检测 `已连接 · ws://127.0.0.1:22238/ws · 房间 0 · 在线 0 人`，离线 HTML 双端建房加入 2 人成功（房间码 FXU8）。
- 本次服务端改动只有 health 响应多一个 CORS 头，客户端默认路径（同源 / file 本机）保持原行为；完整回归覆盖了所有旧 e2e。

## 4. 使用流程（给用户）

**固定公网（推荐）**
1. 把仓库推送到你的 GitHub → Render 选 Blueprint 指向 `backrooms-echo/render.yaml`（或 Railway 用 `Dockerfile`）→ 得到 `https://<你的服务>`；免费实例可能休眠。
2. 把该 https 链接+4 位房间码发给好友；好友直接打开网页、填房间码加入；页面自动同源 `wss://`。

**临时公网（当前电脑在线期间）**
1. 安装 cloudflared 到 PATH 或 `backrooms-echo/.tools/cloudflared.exe`，`cd backrooms-echo && npm run build && npm run public`。
2. 把终端打印的 `https://xxxx.trycloudflare.com` 和房间码发给好友；对方打开该链接即可。
3. 只想发单文件 HTML：把同一个 `https://…` 填进「联机服务器 → 保存并检测」，或使用 `后室回声_双击即玩.html?server=https://…`。

**关键限制**：所有玩家必须连到同一个服务实例；房间在单进程内存中，免费平台休眠/重启会丢房；没有账号、好友系统、全局限速或反滥用，只适合小圈子联机。
