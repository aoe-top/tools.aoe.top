# 小莫工具箱

React、React Router、TypeScript、Tailwind CSS、shadcn/ui 风格组件与 Lucide 构建界面，Go 提供静态页面、IP 和域名注册信息查询。首页采用 Stitch A 版 的居中搜索、八个快捷入口与分组目录，并沿用工作区里的 MT 字标、亮暗 favicon 和分享图。设计预览不参与生产构建。

## 快速启动

准备 Docker 和 Compose v2。在仓库根目录执行以下命令。

```sh
docker compose up -d --build --wait
docker compose ps
curl -fsS http://127.0.0.1:8080/healthz
curl -fsS http://127.0.0.1:8080/readyz
```

在浏览器打开 [中文首页](http://127.0.0.1:8080/zh)。根路径按语言 Cookie、浏览器 `Accept-Language`、英语的顺序选择语言。指定语言的路径直接访问。按 `Ctrl K` 或 `⌘ K` 搜索名称、别名、拼音或首字母，方向键选中，回车打开。右上角切换语言和外观，星标收藏，页脚修改隐私选择。手机底栏可查看收藏和使用记录。

首次启动会下载并校验 DB-IP Lite 的城市和 ASN 数据。Compose 检查 `/healthz`，只有前端和数据库都就绪后 `/readyz` 才返回 200。下载期间其他本地工具仍能使用。若 `/readyz` 为 503，执行 `docker compose logs --tail 50 toolbox` 查看原因，检查出站 DNS、HTTPS 与数据卷权限。

- 默认只监听宿主机回环地址。生产部署请使用自己的 HTTPS 反向代理。Web Crypto、剪贴板等能力需要浏览器认可的安全环境。
- 配置示例见 [.env.example](.env.example)。需要覆盖默认值时，首次用 `cp -n .env.example .env` 建立本地配置，修改后重新执行启动命令。`SITE_URL` 是构建参数，填写没有路径的站点源地址，默认 `https://tools.aoe.top`。
- 常规停止用 `docker compose down`。更新源码后运行 `docker compose up -d --build --wait`。具名卷 `geo` 保留数据库。生产升级前保留当前镜像标签和配置，回退时切回相应版本重新建立容器。

## 使用发布镜像

在 GitHub Actions 手动运行 Docker 工作流。通过测试后，工作流会发布 `linux/amd64` 镜像。在生产目录放置同一提交的 `docker-compose.yml`，在 `.env` 中填写 `TOOLBOX_IMAGE=ghcr.io/aoe-top/tools.aoe.top@sha256:<镜像摘要>` 和空闲的 `PORT`，保留回环绑定。更新前记录当前摘要，回滚时恢复旧摘要并重新执行以下命令。私有包需要部署机已有读取权限。

```sh
docker compose pull toolbox
docker compose up -d --no-build --wait toolbox
docker compose ps
```

HTTPS 反向代理应转发原始 Host，并仅从可信上游获取客户端 IP。`TRUSTED_PROXY_CIDRS` 只填写已核实的代理地址。CDN 节点遵循源站缓存头，保留查询参数，不缓存 `/`、`/api/`、`/healthz` 和 `/readyz`。切换 DNS 前分别验证源站和 CDN 的语言跳转、静态资源、就绪状态与查询接口。

## 工具与数据边界

| 分类 | 工具 |
| --- | --- |
| 加密编码 · 6 | 密码、AES-GCM、文本与文件哈希、HMAC、Base64、URL 编解码 |
| 网络查询 · 4 | IP 地址、域名 WHOIS / RDAP、子网计算、Punycode |
| 开发工具 · 8 | JSON、XML、HTML、CSS、JavaScript、SQL 格式化，JSON 与 YAML 互转，正则测试 |
| 文本处理 · 8 | 字数统计、差异比较、去重、排序、命名格式、替换、Markdown、Unicode 与 HTML 实体 |
| 办公文档 · 8 | XLSX 与 CSV 互转、CSV 与 JSON 互转、DOCX 内容提取、PDF 合并、拆分、页面整理、转图片、图片转 PDF |
| 图片工具 · 8 | 格式转换、压缩、缩放、裁剪、水印、取色、二维码生成与识别 |
| 计算换算 · 10 | 科学计算、单位、进制、时间戳、日期、百分比、随机数、UUID、颜色、存储容量换算及本站存储查看 |

50 项在浏览器内执行。应用不提供文件上传接口。工具按类别加载，耗时的文本、表格和文档转换使用 Worker，原生 WebP 编码不可用时从本站加载 WebAssembly 编码器。文件处理时产生的静态资源请求不含文件内容。收藏、最近使用的工具 ID 和时间、偏好在本机保存，不保存生成的密码、原文和文件。清除站点数据会同时清除这些偏好。

- 文件结果请下载后核对，保留原件。表格按数据转换，不保留复杂样式和宏。工作表编号 `0` 表示全部，CSV 输入可选择 GB18030 等编码，输出支持带或不带 BOM 的 UTF-8。DOCX 提取 TXT 或 HTML，不做 Office 版式还原或 OCR。
- 图片转换接受静态 JPEG、PNG、WebP。JPEG 透明区域铺白。图片画布最多 4000 万像素，单边上限 16384，PDF 渲染每页最多 2400 万像素，单边上限 8192。实际限制还受浏览器和设备内存影响。请先解锁受密码保护的 PDF。
- 编辑器总输入上限 100 万字符，输出上限 200 万字符。超时可修改输入后重试。HTML 与 Markdown 预览不加载外部资源。XML 校验不展开 DTD 自定义实体。大型 JSON 树和差异视图会限制预览规模。
- Base64 文件上限 10 MiB。AES 使用带随机盐与 IV 的 `aesgcm-v1` 格式，需保留完整密文和口令。MD5、SHA 是摘要算法。日期工具的工作日按周一到周五计算，排除起始日，包含结束日，不处理法定节假日。

## 网络服务与配置

| 接口 | 输入与用途 |
| --- | --- |
| `GET /api/v1/ip/me` | 读取当前访问者的 IP。回环、容器网关和内网地址不会显示公网定位 |
| `POST /api/v1/ip/lookup` | `application/json`，如 `{"ip":"8.8.8.8"}`，IPv4 和 IPv6 均支持 |
| `POST /api/v1/whois` | `application/json`，如 `{"domain":"example.com"}`，输入域名，不要带协议和路径 |
| `GET /api/v1/config` | 返回可公开的统计编号、发布商编号、广告单元和备案号 |
| `GET /healthz`、`GET /readyz` | 进程存活、前端与地理数据库就绪状态 |

查询共用每分钟 30 次的来源限制，IPv6 按 `/64` 计。超过限制返回 429 和 `Retry-After`。错误以 `error.code` 标识。查询请求不写入应用访问日志。域名查询使用 IANA 的注册服务引导数据，通过 HTTPS 访问权威 RDAP。无对应 RDAP 服务时使用 TCP 43 查询 IANA 和注册局 WHOIS。部分注册局不公开全部字段，服务端短期缓存查询结果。网络禁用 TCP 43 时部分国家或地区域名可能查不到。

IP 地址由服务器在本地数据库中查询，不交给在线 IP API。数据来自 [DB-IP City Lite](https://db-ip.com/db/download/ip-to-city-lite) 和 [DB-IP ASN Lite](https://db-ip.com/db/download/ip-to-asn-lite)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。来源署名位于 IP 页。位置是估算值。默认每 12 小时检查数据更新，成功后切换版本，失败保留旧版。手动更新使用以下命令。

```sh
docker compose run --rm toolbox geoip-update
docker compose restart toolbox
```

| 环境变量 | 说明 |
| --- | --- |
| `BIND_ADDRESS`、`PORT` | Compose 宿主机默认 `127.0.0.1`、`8080`。容器内监听 8080 |
| `WEB_ROOT`、`GEOIP_DIR` | Go 服务本地默认 `../web/build/client`、`../data/geoip`，镜像中固定为 `/site`、`/data/geoip` |
| `GEOIP_AUTO_UPDATE` | 默认 `true`。设为 `false` 时预先放置 `YYYY-MM/city.mmdb` 和 `YYYY-MM/asn.mmdb` |
| `TRUSTED_PROXY_CIDRS` | 逗号分隔的可信代理网段，默认空。只信任实际代理，代理应正确写入 `X-Forwarded-For`，否则“我的 IP”会显示代理地址 |
| `UPSTREAM_FAKE_IP_CIDRS` | 默认空。仅在本机 DNS 明确使用 Fake-IP 映射时设置实际网段。本次开发机使用 `198.18.0.0/15`。正常公网 DNS 环境留空 |
| `ICP` | 默认 `湘ICP备2021011453号-1`，页脚保留原版版权文字并动态显示年份 |
| `GOOGLE_SITE_VERIFICATION`、`BING_SITE_VERIFICATION` | 默认空。填写 Search Console 或 Bing 给出的 meta 标签 `content` 值，服务端把 `google-site-verification` 或 `msvalidate.01` 标签加入 10 个语言首页的 `<head>`。留空不输出标签。只接受字母、数字和 `_.+/=-`，粘贴整段标签等其他输入会使服务拒绝启动 |
| `INDEXNOW_KEY` | 默认空。8 到 128 位字母、数字或 `-`，可用 `openssl rand -hex 16` 生成。设置后 `/<密钥>.txt` 以纯文本返回密钥，供 IndexNow 核对。留空时该地址返回 404 |

## Google 与隐私选择

本地和测试环境的 Google 脚本默认关闭。生产使用前请确认站点所有权、广告单元、隐私说明和 Google 后台设置。`web/public/ads.txt` 保留了原站发布商声明。公开配置中不要放密钥。

1. 在 `.env` 填入 `GOOGLE_ANALYTICS_ID=G-L04H04RSS7` 和 `GOOGLE_ADSENSE_ID=ca-pub-5978423097771370`。上线前在 GA4 网页数据流里关掉增强型衡量（滚动、出站点击、站内搜索、表单互动、文件下载、视频互动、基于浏览器历史记录的网页变化），Google 信号保持关闭。在“自定义定义”里把 `tool`、`variant`、`format`、`from`、`size` 注册成事件范围的自定义维度，把 `count` 注册成自定义指标。详见 [统计与变现说明](docs/seo/monetization.md) 第 2 节。
2. 在 AdSense 开启自动广告，并在自动广告设置里关掉锚定广告和插页式广告，或者至少把工具页排除在外：手机底栏是固定的，锚定广告会盖住它。设置导航、搜索、输入输出、按钮、下载和底栏等区域排除规则。在隐私与消息中配置并发布适用地区的同意消息，启用 Consent Mode 的分析存储选项。全量同意且启用 AdSense 时，本站等待 Google 同意回调确认允许或不适用后才加载 GA4。缺少回调时不会提前启动 GA4。
3. 将实际广告单元数字编号填入 `AD_SLOT_TOP`（常用工具之后）、`AD_SLOT_FEED`（网络分类之后）、`AD_SLOT_BOTTOM`（分类或适用工具工作区之后）、`AD_SLOT_SIDE`（宽屏工具边栏）。无单元 ID 不渲染相应固定广告。自动广告位置由 Google 后台控制。
4. 通过页脚的隐私设置切换仅必要项、仅统计或全部允许。敏感工具、搜索直达页、个人记录和法律页不启用统计及广告脚本。普通目录和获准的计算页使用不含查询参数的页面路径。站内跨工具跳转重新加载文档。浏览器测试使用隔离配置和模拟回调，不发送真实广告或分析请求。实际收录、广告审核、CMP 消息及 GA4 数据需要使用生产账号确认。

站点验证与收录：

- Search Console 选择“HTML 标记”验证，把标签里的 `content` 值写入 `.env` 的 `GOOGLE_SITE_VERIFICATION`，重新执行启动命令后点“验证”。`/` 按语言 302 跳到 `/zh`、`/en` 等首页，Search Console 会在跳转后的页面查找标签，所以 10 个语言首页都带标签，其他页面不带。
- Bing Webmaster Tools 两种方式都可用：把 `msvalidate.01` 的 `content` 值写入 `BING_SITE_VERIFICATION`，或使用 XML 文件验证。仓库已有 `web/public/BingSiteAuth.xml`，构建后由 `/BingSiteAuth.xml` 直接返回，不经过跳转。
- 首页带标签时由服务端插入并按请求压缩，`Last-Modified` 不早于本次启动时间，CDN 重新验证时会取到新页面。删除变量后 CDN 可能仍保留带标签的旧首页，请刷新语言首页缓存。
- 工具变体页的地址为 `/{语言}/tools/{工具}/{变体}`，预渲染为 `web/build/client/{语言}/tools/{工具}/{变体}/index.html`。工具和变体名只能由小写字母、数字和单个 `-` 组成。文件存在返回 200，不存在返回 404。更深的路径和 `/{语言}/category/` 下的第四级路径都返回 404。
- IndexNow 在上线后手动提交，不随构建运行。先在 `.env` 设置 `INDEXNOW_KEY` 并重新启动，确认 `https://tools.aoe.top/<密钥>.txt` 返回密钥。脚本只用 Node 内置模块，部署机不需要安装依赖。Google 不使用 IndexNow，仍以 sitemap 为准。

```sh
# 预览将要提交的请求，不发送，输出中遮住密钥
node --env-file=.env web/scripts/indexnow.mjs --sitemap https://tools.aoe.top/sitemap.xml
# 确认无误后提交
node --env-file=.env web/scripts/indexnow.mjs --sitemap https://tools.aoe.top/sitemap.xml --submit
```

不带 `--sitemap` 时读取本地构建的 `web/build/client/sitemap*.xml`。`--since 2026-12-24` 只提交 `lastmod` 不早于该日期的网址，没有 `lastmod` 的网址不提交。主机取自 `SITE_URL` 或 `VITE_SITE_URL`，默认 `https://tools.aoe.top`，其他主机的网址会被跳过。每个请求最多 10000 条网址，接口返回 200 或 202 视为成功。只在页面新增或改动后提交。

## 开发与测试

使用 Node.js 24、Yarn Classic 1.22、Go 1.26。生产镜像多阶段构建，运行时只保留 Go 服务和前端资源。以下命令从仓库根目录执行。

```sh
yarn --cwd web install --frozen-lockfile
yarn --cwd web typecheck
yarn --cwd web test
yarn --cwd web build
(cd server && go test -race ./... && go vet ./...)
```

本地开发时，若 Compose 已占用 8080，可直接启动 `yarn --cwd web dev --host 127.0.0.1`，访问 `http://127.0.0.1:5173/zh`，Vite 会把 `/api` 代理到 8080。也可停止 Compose，构建前端后在另一个终端运行下列命令。

```sh
(cd server && go run . geoip-update)
(cd server && TEST_GEOIP_DIR=../data/geoip go test -race -cover ./...)
(cd server && go run .)
```

完整浏览器回归要使用已就绪的 Go 或 Docker 服务，需要系统 Chrome、Playwright 浏览器、真实地理数据库和权威域名查询网络。`BASE_URL` 可替换为其他本地测试端口。使用无真实广告配置的测试实例。

```sh
yarn --cwd web playwright install chromium firefox webkit
BASE_URL=http://127.0.0.1:8080 yarn --cwd web test:browser
BASE_URL=http://127.0.0.1:8080 yarn --cwd web test:engines
```

工具路径和场景在 `web/app/registry.ts`，十语名称与指南在 `web/app/locales`。增加工具时同步更新目录、搜索别名和拼音、图标、模块入口、实例、说明及测试。`web/scripts/seo.mjs` 校验 670 个 HTML 页面并生成 10 份语言地图和索引。语言依次为 `/zh`、`/en`、`/jp`、`/ko`、`/es`、`/fr`、`/de`、`/pt`、`/ru`、`/it`，日语 HTML 标记为 `ja`。旧 `/tools`、`/tools/password`、`/tools/ip`、`/tools/md5` 以 301 跳转。未知网址返回 404，收藏、最近使用、搜索结果与错误页禁止索引。部署后在搜索管理平台提交 `/sitemap.xml`。

检查 520 个语言与工具组合可执行 `cd web && node --test tests/locales.browser.mjs`。查看[本地验收记录](docs/acceptance/README.md)及[实际测试用例清单](docs/acceptance/results.json)。
