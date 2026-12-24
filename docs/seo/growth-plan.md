# tools.aoe.top 英文增长计划（上线后 90 天）

写于 2026-12-24，基线提交 `e171219`。配合 `docs/seo/keyword-map.md` 使用。只列我们会做或你需要做的事。外部规则都在 2026-12-24 现场打开核对过，链接附在对应条目后。

## 0. 前提

- 站点地图：`/sitemap.xml` 是索引文件，指向 10 个语言子站点地图（`web/scripts/seo.mjs:9-33`）。`robots.txt` 已指向它（`web/scripts/seo.mjs:34-37`）。向搜索引擎只提交 `https://tools.aoe.top/sitemap.xml` 这一个地址。
- `web/public/BingSiteAuth.xml` 已存在，里面是一个 Bing 账号的用户 ID。需要你确认这是你自己的账号。
- 并行任务会加入环境变量 `GOOGLE_SITE_VERIFICATION`、`BING_SITE_VERIFICATION`（`msvalidate.01`）、`INDEXNOW_KEY`，以及脚本 `node web/scripts/indexnow.mjs`（默认只打印，加 `--submit` 才发送）。基线 `e171219` 上还没有这些，以合并后的实现为准。
- 根路径 `/` 会按 cookie 或 `Accept-Language` 302 跳到 `/{语言}`（`server/static.go:35-38`）。Google 的 HTML 标签验证会到跳转后的页面里找 meta。所以验证 meta 要出现在所有语言首页上，或者直接用 DNS 验证（推荐）。

## 1. 站长工具与提交（按上线后第几天）

| 时间 | 谁 | 做什么 | 怎么确认做成了 |
| --- | --- | --- | --- |
| 第 0 天 | 你 | **Google Search Console**：新建“网域”资源 `tools.aoe.top`（或 `aoe.top`，可覆盖所有子域），用 DNS TXT 记录验证。不方便改 DNS 时，改建“网址前缀”资源，用 HTML 标签验证，把 token 填进 `GOOGLE_SITE_VERIFICATION` 后重新部署。 | GSC 显示“已验证”。用 HTML 标签时：`curl -s https://tools.aoe.top/en \| grep -o 'google-site-verification[^>]*'` 有输出 |
| 第 0 天 | 你 | GSC → 站点地图 → 提交 `https://tools.aoe.top/sitemap.xml` | 状态为“成功”。发现的网址数接近 `yarn --cwd web build` 打印的页数减去 404、收藏、最近使用页 |
| 第 0 天 | 你 | **Bing Webmaster Tools**：添加站点。最快是从 GSC 导入，导入的站点自动验证，GSC 里的站点地图也会被导入。不导入时，用 `BingSiteAuth.xml`（已在仓库）或 `msvalidate.01` meta（填 `BING_SITE_VERIFICATION`）。然后同样提交 `/sitemap.xml`。 | Bing 显示已验证。`curl -s https://tools.aoe.top/BingSiteAuth.xml` 返回 XML。站点地图状态为成功 |
| 第 0 天 | 你 | **IndexNow 密钥**：生成 8–128 位密钥（只能用 a-z、A-Z、0-9 和 `-`），写入部署环境的 `INDEXNOW_KEY`，重新部署。 | `curl -s https://tools.aoe.top/<密钥>.txt` 返回同一串密钥 |
| 第 0 天 | 你或我们 | 先运行 `node web/scripts/indexnow.mjs`，核对要提交的网址列表；确认后运行 `node web/scripts/indexnow.mjs --submit` | 返回 200 或 202。202 表示密钥还在验证。403 表示密钥文件不对，422 表示网址不属于本站，429 表示提交太频繁 |
| 第 1–3 天 | 你 | GSC“网址检查”：对 keyword-map §7 的 14 个重点工具页逐个点“请求编入索引”（有每日配额）。Bing 用“提交网址”做同样的事。 | 两边都显示“已请求” |
| 第 1–3 天 | 你或我们 | 在 GSC 网址检查里看“已抓取的网页”：title、canonical、hreflang 是否与源码一致；长尾页只有英文，不应带其他语言的 hreflang | 与 `curl -s <url>` 的源码一致 |
| 第 7 天 | 我们 | 看 GSC“网页”报告和 Bing 站点资源管理器。长尾页如被判为“重复网页”或“已发现，尚未编入索引”，先检查独立事实是否写在可见正文里；写不出就并回父页锚点 | 问题清单写进 keyword-map 对应簇 |
| 第 14 天 | 我们 | 读 Bing 搜索效果的第一批查询数据，按簇填回 keyword-map 的“量级”栏，替换“假设/待验证” | keyword-map 有一次带日期的更新提交 |
| 第 28 天 | 我们 | 读 GSC 效果报告：国家筛选美国、英国、加拿大、澳大利亚，网页筛选 `/en/`。记录每簇的展示、点击、平均排名，之后再定第 2、3 个月的目标值（现在不写数字） | 数据表写进 keyword-map |
| 每次改内容 | 我们 | 只提交改动过的网址：先 dry-run 看列表，再 `--submit` | 同上 |

参考（2026-12-24 查看）：
- GSC 验证方式与“HTML 标签按跳转后页面查找”：[Verify your site ownership](https://support.google.com/webmasters/answer/9008080?hl=en)。同页说明：添加资源后要过几天才开始积累数据。
- Bing 从 GSC 导入并自动验证：[Bing 官方博客](https://blogs.bing.com/webmaster/2019/9/Import-sites-from-Search-Console-to-Bing-Webmaster-Tools/)。导入后定期同步站点地图：[Bing 帮助](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b)（该页无法直接抓取，内容取自搜索摘要）。
- IndexNow 密钥规则、根目录密钥文件、单次最多 10,000 个网址、返回码含义：[IndexNow documentation](https://www.indexnow.org/documentation)。参与的引擎是 Bing、Yandex、Seznam、Naver、Yep、Internet Archive、Amazonbot，**不含 Google**：[searchengines.json](https://www.indexnow.org/searchengines.json)。要让 Google 知道更新，用站点地图和 GSC 网址检查。

## 2. 90 天内容与外链优先级

### 第 1–30 天：上线页面，不做外链
1. 按 keyword-map §7 上线 14 个重点工具页和 10 个长尾页。`image-compressor/target-size` 等“压缩到指定 KB”实现并测试通过后再上线。
2. 每页上线当天跑 IndexNow。
3. 上线前逐页核对三件事：页面没有承诺工具做不到的格式或功能；FAQ 可见文字与 FAQPage 一字不差；计算类长尾页的广告范围与父页一致。

### 第 31–60 天：做能被引用的“数据型”内容
都放在现有或已规划的网址里，不新增文章类路由。
1. **PDF 分辨率对照表**：放在 `/en/tools/pdf-image#dpi`。内容是倍率、DPI、US Letter 与 A4 的像素尺寸，全部由公式算出（1 pt = 1/72 英寸）。
2. **图片格式实测**：放在 `/en/tools/image-compressor` 的一个小节。选 3–5 张许可清楚的公有领域样图（写明来源和许可），用本站工具导出 JPG、PNG、WebP 的几个质量档，公布实测体积和测试方法。数字测完再填，现在不预写。
3. **单位对照表**：华氏/摄氏、美制/英制加仑两张表已在长尾页里，检查数值和工具输出一致。
4. **“怎样确认文件没有上传”说明**：放在现有 `/en/privacy` 页。写清用浏览器开发者工具“网络”面板自己验证的步骤；如实列出需要服务器的工具（IP 查询、Whois：`web/app/components/content.tsx:60-61` 隐私文案与 `:122` 工具页说明已写明）。这是“本地处理”卖点最有说服力的证据，也适合在隐私相关讨论里被引用。

### 第 61–90 天：社区与问答分发（只做真实帮助）
1. **Super User 等 Stack Exchange 站点**：只回答“不想上传文件，怎么合并/拆分 PDF、压缩图片”这类具体问题。先给系统自带的办法（如 macOS 预览），再提本站。回答里必须写明你和本站的关系，这是 Stack Exchange 的明文规则：[Software Engineering SE · promotion](https://softwareengineering.stackexchange.com/help/promotion)（Law 等其他 SE 站点帮助页措辞相同；2026-12-24 经搜索摘要核对，页面本身有人机验证无法直接抓取）。
2. **Reddit**：只在版规允许推荐工具的版块回答具体问题，遵守各版规则，不批量发帖，不用小号。
3. **AlternativeTo**：把本站登记为在线 PDF/图片工具的替代品，卖点写“在浏览器本地处理，不上传文件”，并注明 IP、Whois 需要服务器。
4. **GitHub**：如果仓库公开，在 README 里放站点链接（仓库是否公开由你确认）。
5. 每个渠道都由你本人的账号发布。我们只起草回答，不替你注册账号。

全程不做：买链接、PBN、换链、评论区留链、目录站群发、刷点击或刷展示、AI 批量水文。任何赞助或合作链接都加 `rel="sponsored"`（[Qualify your outbound links](https://developers.google.com/search/docs/crawling-indexing/qualify-outbound-links)，2026-12-24 查看）。Google 把“批量生成、对用户价值很小的页面”列为 scaled content abuse（[Spam policies](https://developers.google.com/search/docs/essentials/spam-policies)，2026-12-24 查看），这也是长尾页宁少勿滥的原因。

外链效果只看 GSC 和 Bing 的“链接”报告。统计脚本只在首页、分类页和计算类页面加载（`web/app/site.ts:53-56`），PDF 和图片页的来访来源看不到。

## 3. 富结果政策（现场核对）

1. **2023 年 8 月 8 日**，Google 发文 [Changes to HowTo and FAQ rich results](https://developers.google.com/search/blog/2023/08/howto-faq-changes)（2026-12-24 查看）：
   - FAQ 富结果只给知名、权威的政府和健康网站，其他网站不再常规展示。
   - HowTo 富结果先只在桌面显示；文中 2023 年 9 月 14 日的更新说明，自 9 月 13 日起桌面也不再显示，HowTo 类型已弃用。
   - 用不上的结构化数据不会给搜索带来问题，但在 Google 搜索里也没有可见效果。
2. **2026 年的新变化**（同日在 [Search Central 更新日志](https://developers.google.com/search/updates) 核对）：
   - 2026 年 5 月 8 日条目“Deprecating the FAQ rich result feature”：自 2026 年 5 月 7 日起，FAQ 富结果不再出现在 Google 搜索中。
   - 2026 年 6 月条目“Removing documentation for the FAQ rich result feature”：FAQ 富结果文档已删除。原文档地址现在 301 跳到 [这个锚点](https://developers.google.com/search/updates#removing-faq-rich-result)。
3. **我们的做法**：
   - FAQPage 按已定约定加，与页面可见问答同源同字。它只用于语义一致，不指望 Google 展示任何富结果。Bing 是否使用 FAQPage 未核实，不写预期。
   - 不加 HowTo。
   - 不加评分（AggregateRating、Review）。
   - 首页加 Organization，字段只填真实信息（见第 4 节）。
4. **广告位提醒**：Google 把“声称提供 PDF 合并等功能，却把用户引向欺骗性广告”列为 misleading functionality（[Spam policies](https://developers.google.com/search/docs/essentials/spam-policies)，2026-12-24 查看）。以后工具页如果加广告或赞助位，不能挤占或冒充下载、转换按钮。

## 4. 待你完成的事项

账号与验证
- [ ] GSC 账号；DNS TXT 验证（或把 HTML 标签 token 填进 `GOOGLE_SITE_VERIFICATION`）。
- [ ] Bing Webmaster Tools 账号；确认 `web/public/BingSiteAuth.xml` 里的用户 ID 是你的。不是的话，从 GSC 导入，或换成你的 XML 文件，或填 `BING_SITE_VERIFICATION`。
- [ ] 生成 `INDEXNOW_KEY`，只放进部署环境，不提交到 git。这个密钥要公开放在网站根目录，不算机密，但不要拿它当其他系统的密码。

部署
- [ ] 部署环境加上 `GOOGLE_SITE_VERIFICATION`、`BING_SITE_VERIFICATION`、`INDEXNOW_KEY`。现有环境变量列在 `docker-compose.yml:11-21`；构建参数现在只有 `SITE_URL`（`Dockerfile:8-9`）。具体放哪里以并行任务的实现为准。
- [ ] 部署后按第 1 节表格里的 `curl` 命令逐条确认。
- [ ] 上线后手动运行 `node web/scripts/indexnow.mjs`，确认列表后再加 `--submit`。

广告与变现
- [ ] AdSense：确认 `tools.aoe.top` 在你的 AdSense 账号里已通过审核（`web/public/ads.txt` 的发布商 ID 是 `pub-5978423097771370`）；广告单元 ID 现在通过 `GOOGLE_ADSENSE_ID` 和 `AD_SLOT_*` 环境变量配置（`docker-compose.yml:16-20`）。你更偏好在管理后台配置，是否迁移由你决定。
- [ ] 英国是第二目标市场。Google 要求：向 EEA 和英国用户投放个性化广告，必须用 Google 认证、接入 IAB TCF 的同意管理平台（CMP），2024 年 1 月 16 日起生效；非认证 CMP 的流量最多只能拿到非个性化或有限广告（[AdSense 帮助](https://support.google.com/adsense/answer/13554116?hl=en)，2026-12-24 查看）。现在的同意弹窗是站内自写的（`web/app/components/privacy.tsx`）。要不要换认证 CMP，由你权衡费用和体验。
- [ ] 赞助/联盟位：默认关闭。要开的话，给出合作方、英文披露文案，链接一律 `rel="sponsored"`。
- [ ] App 导流、开屏广告、订阅：App 名称、商店链接、网页上是否放入口，待你定。
- [ ] 如果要在 PDF、图片、JSON 页面开统计或广告，隐私承诺要一起改（`web/app/components/content.tsx:60-61`），由你决定。

身份与可信度（Organization 结构化数据和 About 页用）
- [ ] 组织或个人的真实名称。
- [ ] Logo 选用哪个文件（现有 `web/public/logo.svg`、`web/public/logo-mt.png`）。
- [ ] 联系邮箱。
- [ ] 官方社交或代码主页（`sameAs`），没有就留空。
- [ ] 作者真实简介和相关经历。不填就不输出这些字段，不编。

人工核对
- [ ] 在美国 IP 下查看 C06、C09、C12、C21、C27 等主词的搜索结果首页，把真实竞争情况填进 keyword-map 的“竞争备注”。
- [ ] `csv-to-excel` 上线前，用含前导零的 CSV 在 Excel 里实测（keyword-map C10）。
- [ ] 社区回答由你本人账号发布。
