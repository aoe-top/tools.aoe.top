# 小莫工具箱 · 本地验收记录

2026 年 12 月 13 日，在 macOS 上使用 Docker Compose 和 Playwright 测试。主服务仅绑定 `127.0.0.1:8080`。独立验收栈使用新建的 `xm-acceptance_geo` 数据卷，启动后完成 2026 年 12 月 City 和 ASN 库下载，`/readyz` 返回 200。验收栈已清理。最终镜像在主服务上完成回归。本机使用 Fake-IP DNS，设置 `UPSTREAM_FAKE_IP_CIDRS=198.18.0.0/15`。未部署到公网。

| 检查 | 结果 |
| --- | --- |
| TypeScript、Yarn 生产构建、Compose 配置 | 通过。预渲染 670 个 HTML，生成 10 份语言站点地图与索引 |
| `yarn test` | 36 项通过，覆盖加密、计算、开发与文本算法 |
| `yarn test:browser` | 78 项通过，无失败、无跳过。使用 Chrome 与 Chromium，计数包含组合测试的父项 |
| `node --test tests/locales.browser.mjs` | 在 375px 宽度逐个打开 10 种语言的 52 个工具，验证界面控件、标题、独立步骤和问答、横向溢出，共 520 页 |
| `yarn test:engines` | Firefox 和 WebKit 均通过 390px 暗色首页与 52 个工具的加载、宽度检查，并抽测密码、JSON、子网及真实 WebP 输出 |
| Go | `go vet`、竞态检查和 13 个顶层测试通过，包括真实本地数据库验证，语句覆盖率 59.7% |
| 真实查询 | 公网 IPv4、IPv6 使用本地 DB-IP 查询。`example.com` 返回 RDAP 的注册商、状态、名称服务器和日期。环境使用的代理和同一出口可能影响“我的 IP”结果 |
| 真实文件 | 使用 DOCX、XLSX、CSV、PDF、JPEG、PNG 和二维码样本验证格式、页数、文本、像素、压缩包及数据往返。浏览器测试未检测到文件上传 |
| SEO 与隐私 | 检查 640 个公开索引地址、语言链接、结构化数据、301/404、搜索页 noindex、收藏跨标签同步和广告排除。模拟 Google 配置与同意状态，外部脚本请求被测试拦截 |
| Lighthouse | 本机中文首页的移动端模拟，性能、无障碍和 SEO 各 100，LCP 约 0.8 秒，CLS 为 0。未接真实广告，结果不代表公网访问表现 |

精确的用例名称与 Lighthouse 版本见 [results.json](results.json)。功能细测以中文和英文为主，其余语言验证可访问性、控件、说明和布局。模拟 WebKit 视口不等同于真机测试。实际 AdSense 审核、广告单元、同意消息、Google Analytics 报表及搜索引擎收录未在生产后台核验。

## 最终容器页面截图

[桌面首页](home.png) · [手机暗色首页](home-mobile-dark.png) · [JSON 格式化](json.png) · [PDF 合并](pdf.png) · [暗色密码生成](password-mobile-dark.png) · [暗色图片压缩](image-mobile-dark.png)
