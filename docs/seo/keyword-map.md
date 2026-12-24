# tools.aoe.top 英文关键词图（keyword-map）

基线提交 `e171219`，写于 2026-12-24。目标市场先美国，其次英国、加拿大、澳大利亚。这份文档决定下一轮建哪些英文页面、每页写什么、哪些不建。

## 0. 怎么读

- **量级与难度**：一律“假设/待验证”。本文没有使用 Ahrefs、Semrush 或任何付费数据，也没有写任何搜索量数字。上线后用 Bing Webmaster Tools 和 Google Search Console 的真实展示数据回填（见 `docs/seo/growth-plan.md`）。
- **长尾变体的来源**：Google 搜索建议接口 `suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=us`，2026-12-24 11:51–11:55（北京时间）抓取。英国抽查用 `hl=en-GB&gl=gb`。原始结果存在 `/tmp/tools-aoe-seo/notes/google-suggest-2026-12-24.txt`（未提交）。建议词只能说明“有人这样搜”，不能说明搜得多。Bing 建议接口 `api.bing.com/osjson.aspx` 同日返回 204 空响应，没有可用数据。
- **竞争备注**：只写建议词里能直接看到的东西（例如出现了 `ilovepdf`、`adobe`、`canva` 等品牌词，或建议首条直接给出换算结果）。没有在美国 IP 下查看 SERP，SERP 排名一律“待人工核对”。
- **代码证据**：`path:line` 默认省略前缀 `web/app/`。例如 `tools/office/pdf.ts:29` 指 `web/app/tools/office/pdf.ts` 第 29 行。其他目录写全路径。
- **Title 列**：是完整的 `<title>`，沿用现有拼法 `{名称} · XiaoMo Toolbox`（`site.ts:90`），后缀占 17 个字符。所有 title 已用脚本数过，均不超过 60 个字符。
- **页面类型**：
  - 工具主页：`/en/tools/{id}`，现有页面，id 都在 `registry.ts:14-69`。
  - 长尾页：`/en/tools/{id}/{variant}`，**新页**，只有英文，加载时带工具预设参数，从父工具页、分类页、`/en/sitemap` 链入。
  - 锚点：父页（或长尾页）里的一个小节，用 `#id` 定位，不另开 URL。
  - 现状保留：本轮不改。
  - 不做 / backlog：现有工具做不到，不挂到任何页面上假装支持。
- **变现现状**：广告和统计只在首页、分类页和 `calculate` 类工具页（不含 `storage`）加载（`site.ts:53-56`，`components/privacy.tsx:110`）。PDF、图片、JSON 页面没有广告也没有统计。下表“变现”一列按这个现实写：
  - “AdSense（已有）”：现有页面已能展示广告（需用户同意）。
  - “无（现状）”：页面没有广告位；可选“赞助/联盟位（默认关闭）”或“App 导流（待定）”，都要用户先决定。
  - 计算类长尾页能否继承父页的 `allowAds`，取决于并行任务对变体页的实现，上线前要实测。

## 1. 重点工具页取舍（16 选 14）

| 候选 | 工具 id | 结论 | 理由 |
| --- | --- | --- | --- |
| PDF 合并 | `pdf-merge` | 入选 | 交易型意图，建议词含 `free`、`online`、`into one`。浏览器本地处理是相对 `ilovepdf`、`adobe` 的真实差异。 |
| PDF 拆分 | `pdf-split` | 入选 | 同一工具同时覆盖 split 和 extract pages 两类意图。 |
| PDF 页面整理 | `pdf-pages` | 入选 | 一页覆盖 rearrange、rotate、delete pages 三类意图。 |
| PDF 转图片 | `pdf-image` | 入选 | `pdf to jpg` 是独立意图，配一个长尾页。 |
| 图片转 PDF | `image-pdf` | 入选 | `jpg to pdf`、`combine images into one pdf`。JPEG 原样嵌入、不重压是可写的真实差异。 |
| 图片压缩 | `image-compressor` | 入选 | 建议词最丰富，大量是“压缩到 N KB”。下一轮加“压缩到指定 KB”。 |
| 图片格式转换 | `image-converter` | 入选 | `png to jpg`、`webp to png` 各有独立事实（透明区填白、保留透明）。 |
| 图片缩放 | `image-resize` | 入选 | 通用意图；支持像素、百分比、锁定比例、批量。 |
| 图片裁剪 | `image-crop` | **落选** | 建议词多是在 mac、photoshop、illustrator、inkscape、preview、canva 里怎么裁，或我们做不到的 `crop image to circle`。系统自带裁剪功能。本轮投入产出最低，页面现状保留。 |
| 单位换算 | `units` | 入选 | `calculate` 类，已有广告位。美、英、加、澳都要做公制与英制/美制互换。风险：建议首条直接给出换算结果（见 C27）。 |
| 百分比计算 | `percent` | 入选 | `calculate` 类，已有广告位。变化率、折扣两个长尾各有独立公式。 |
| 日期计算 | `date` | 入选 | `calculate` 类，已有广告位。覆盖 days between dates 和 add days to date。 |
| 二维码生成 | `qr-generator` | 入选 | 建议词 `no expiration`、`no sign up`、`no watermark` 正好是静态码的真实属性。 |
| JSON 格式化 | `json-formatter` | 入选 | 开发者高频意图。1,000,000 字符上限、在 Worker 中运行、报错带行列号。本地处理对含敏感数据的 JSON 有意义。没有广告。 |
| Excel ↔ CSV | `excel-csv` | 入选 | 办公意图。两个方向各有独立设置（编码、BOM、工作表）。 |
| CSV ↔ JSON | `csv-json` | **落选** | 建议词多是 `python`、`npm`、`node`、`bash`、`powershell`，搜的人多半在找代码。JSON → CSV 只接受数组输入。没有广告。现状保留。 |

入选 14 个：office 6 个（pdf-merge、pdf-split、pdf-pages、pdf-image、image-pdf、excel-csv），media 4 个（image-compressor、image-converter、image-resize、qr-generator），local/edit 4 个（percent、date、units、json-formatter）。

不在 16 个候选里、本轮也不做的 5 个本地工具（页面现状保留，下一轮用同一套建议词方法再评估）。行号指 `/tmp/tools-aoe-seo/notes/google-suggest-2026-12-24.txt`：

| 工具 id | 本轮不做的理由 |
| --- | --- |
| `word-count` | 建议词里有 `google docs`、`grammarly`、`word count on word`（第 57 行），不少人在找编辑器自带的字数统计，本站页面只能做通用统计。 |
| `timestamp` | 建议词第二多的是 `unix timestamp discord`（第 54 行），工具不输出 Discord 格式（第 6 节已列“不做”）；其余 `to date`、`milliseconds` 现有页面已能做，没有要新写的独立事实。 |
| `password` | 建议词大多是固定位数（8、12、14、15、16、20 characters，第 56 行），按位数建页是只换数字的薄页；`with words` 要单词口令，工具只按字符集生成（`tools/local/core.ts:189`）。 |
| `uuid` | 建议词多是 `python`、`java`、`javascript`、`minecraft`（第 58 行），搜的人多在找代码或游戏 UUID；`v4`、`v7` 现有工具已支持（`tools/local/calculation-tools.tsx:255-256`）。 |
| `base64` | 本轮没有抓 base64 的建议词，没有依据判断意图，不凭印象排期；页面属加密编码类，也没有广告位（`site.ts:53-56`）。 |

## 2. 查询簇总表（30 个）

| # | 主词 | 目标 URL | 页面类型 |
| --- | --- | --- | --- |
| C01 | merge pdf | `/en/tools/pdf-merge` | 工具主页 |
| C02 | split pdf | `/en/tools/pdf-split`（含 `#extract-pages`） | 工具主页 + 锚点 |
| C03 | rearrange pdf pages | `/en/tools/pdf-pages` | 工具主页 |
| C04 | rotate pdf | `/en/tools/pdf-pages#rotate` | 锚点 |
| C05 | delete pages from pdf | `/en/tools/pdf-pages#delete-pages` | 锚点 |
| C06 | pdf to jpg | `/en/tools/pdf-image/pdf-to-jpg`（新页） | 长尾页 |
| C07 | pdf to image / pdf to png | `/en/tools/pdf-image`（含 `#png`、`#dpi`） | 工具主页 + 锚点 |
| C08 | jpg to pdf / image to pdf | `/en/tools/image-pdf`（含 `#png-to-pdf`） | 工具主页 + 锚点 |
| C09 | excel to csv | `/en/tools/excel-csv` | 工具主页 |
| C10 | csv to excel | `/en/tools/excel-csv/csv-to-excel`（新页） | 长尾页 |
| C11 | csv to json / json to csv | `/en/tools/csv-json` | 现状保留 |
| C12 | compress image | `/en/tools/image-compressor`（含 `#png`、`#jpeg`） | 工具主页 + 锚点 |
| C13 | compress image to 100kb | `/en/tools/image-compressor/target-size`（新页） | 长尾页（依赖下一轮功能） |
| C14 | compress jpeg | `/en/tools/image-compressor#jpeg` | 锚点 |
| C15 | image converter | `/en/tools/image-converter`（含 `#to-webp`） | 工具主页 + 锚点 |
| C16 | png to jpg / webp to jpg | `/en/tools/image-converter/png-to-jpg`（新页） | 长尾页 |
| C17 | webp to png / jpg to png | `/en/tools/image-converter/webp-to-png`（新页） | 长尾页 |
| C18 | heic to jpg | — | backlog |
| C19 | resize image | `/en/tools/image-resize`（含 `#percent`、`#file-size`） | 工具主页 + 锚点 |
| C20 | crop image | `/en/tools/image-crop` | 现状保留 |
| C21 | qr code generator | `/en/tools/qr-generator` | 工具主页 |
| C22 | percentage calculator | `/en/tools/percent`（含 `#what-percent`） | 工具主页 + 锚点 |
| C23 | percentage change calculator | `/en/tools/percent/percentage-change`（新页） | 长尾页 |
| C24 | percent off calculator | `/en/tools/percent/percent-off`（新页） | 长尾页 |
| C25 | date calculator / days between dates | `/en/tools/date`（含 `#business-days`） | 工具主页 + 锚点 |
| C26 | add days to date | `/en/tools/date/add-days`（新页） | 长尾页 |
| C27 | unit converter | `/en/tools/units`（含 `#cm-to-inches`、`#kg-to-lbs`、`#kg-to-stone`） | 工具主页 + 锚点 |
| C28 | fahrenheit to celsius | `/en/tools/units/fahrenheit-to-celsius`（新页） | 长尾页 |
| C29 | gallons to liters | `/en/tools/units/gallons-to-liters`（新页） | 长尾页 |
| C30 | json formatter / json validator | `/en/tools/json-formatter`（含 `#validate`、`#tree-view`） | 工具主页 + 锚点 |

## 3. 逐簇明细

每簇的“量级/难度”都是“假设/待验证”，下文不再重复。

### Office

#### C01 merge pdf
- 长尾变体（Google 建议）：combine pdf, merge pdf files, merge pdfs into one, combine pdf files into one, merge pdf online free, combine pdfs into one file
- 意图：交易型，要马上把几个 PDF 合成一个。
- 目标：`/en/tools/pdf-merge` · 工具主页
- Title：`Merge PDF Files Without Uploading · XiaoMo Toolbox`（50）
- H1：`Merge PDF Files`
- 本站真实能力：至少 2 个 PDF（`tools/office/index.tsx:740`）；拖动或上下按钮排序（`tools/office/components.tsx:116,139`）；按列表顺序追加，每个文件内部页序不变（`tools/office/pdf.ts:29-36`）；用 pdf-lib 在浏览器内处理（`tools/office/pdf.ts:30`）。
- 不承诺：带密码的 PDF。`PDFDocument.load` 没有开 `ignoreEncryption`（`tools/office/pdf.ts:17`），按 pdf-lib 默认行为会被当作无效 PDF，待实测。书签（目录）是否保留未验证，`copyPages` 只复制页面（`tools/office/pdf.ts:36`），文案不写“保留书签”。代码里没有文件大小上限，实际受浏览器内存限制，大文件表现待实测。
- 变现：无（现状）；可选赞助/联盟位（默认关闭）。
- 竞争备注：建议词含 `merge pdf i love pdf`、`merge pdf adobe`、`combine pdf adobe`，品牌在位。

#### C02 split pdf
- 长尾变体：split pdf pages, split pdf into multiple files, split pdf into individual pages, extract pages from pdf, extract pages from pdf into new pdf
- 意图：交易型，把一个 PDF 拆成多个，或只取出几页。
- 目标：`/en/tools/pdf-split` · 工具主页；extract 意图放 `#extract-pages` 锚点。
- Title：`Split a PDF by Page Range · XiaoMo Toolbox`（42）
- H1：`Split a PDF into Separate Files`
- 本站真实能力：页组用分号或换行分隔，组内可写 `1-3, 6`（`tools/office/model.ts:104-110`，占位符 `tools/office/index.tsx:582`）；留空则每页单独成一个 PDF（`tools/office/model.ts:106`，文件名 `page-N`，`tools/office/pdf.ts:53`）；同一组里重复的页码会报错（`tools/office/model.ts:96`）；多个结果可一次下载 ZIP（`tools/office/components.tsx:284-285`）。
- `#extract-pages` 写法：只填一组，如 `3-7`，得到一个只含这几页的新 PDF（`tools/office/pdf.ts:44-56`）。原文件不变。
- 变现：无（现状）。
- 竞争备注：建议词含 `adobe`、`preview`、`mac`，很多人在找系统自带办法。页面可以先告诉 Mac 用户 Preview 也能做，再说明本站的分组拆分。

#### C03 rearrange pdf pages
- 长尾变体：reorder pdf pages, rearrange pdf pages free no sign up, rearrange pdf pages by page number, reorder pdf pages online free
- 意图：交易型，调整页面顺序。
- 目标：`/en/tools/pdf-pages` · 工具主页
- Title：`Rearrange, Rotate or Delete PDF Pages · XiaoMo Toolbox`（54）
- H1：`Rearrange PDF Pages`
- 本站真实能力：一次处理一个 PDF（`tools/office/index.tsx:58`）；每页可上移、下移、顺时针旋转 90°、删除（`tools/office/components.tsx:186-193`）；也可输入 `3, 1-2, 5:90` 一次设定顺序和旋转，未列出的页被省略（`tools/office/index.tsx:596`，`tools/office/model.ts:90`）；前 6 页显示缩略图（`tools/office/components.tsx:183`）。
- 变现：无（现状）。
- 竞争备注：建议词 `rearrange pdf pages by page number` 正好对应按页码输入顺序的功能。另有 `iphone`、`ipad`、`mac`、`preview` 等设备词。

#### C04 rotate pdf
- 长尾变体：rotate pdf pages, rotate pdf and save it that way, rotate pdf online free, rotate pdf file
- 意图：交易型，把扫描歪了的页面转正并保存。
- 目标：`/en/tools/pdf-pages#rotate` · 锚点（理由见第 5 节）
- 小节标题（H2）：`Rotate PDF pages and save the result`
- 本站真实能力：旋转角写进新 PDF 的页面属性，并在原有旋转上累加（`tools/office/pdf.ts:69-70`），导出的文件在任何阅读器里都保持新方向。建议词 `rotate pdf and save it that way` 说的就是这一点。输入 `1-5:90` 这类写法可一次旋转多页（`tools/office/model.ts:90`）。
- 变现：无（现状）。
- 竞争备注：建议词含 `firefox`、`google drive`，说明很多人在阅读器里只是临时旋转，存不下来。

#### C05 delete pages from pdf
- 长尾变体：remove pages from pdf, delete pages from pdf free, remove pages from pdf online free, delete pages from pdf mac
- 意图：交易型，删掉某几页。
- 目标：`/en/tools/pdf-pages#delete-pages` · 锚点
- 小节标题（H2）：`Delete pages from a PDF`
- 本站真实能力：每页有删除按钮，最后一页不能删（`tools/office/components.tsx:193`）；或在顺序框里只写要保留的页，其余页被省略（`tools/office/model.ts:84-101`，指南原文 `locales/guides.ts:383`）。
- 变现：无（现状）。
- 竞争备注：建议词含 `preview`、`mac`、`iphone`、`adobe acrobat`、`google drive`。

#### C06 pdf to jpg
- 长尾变体：pdf to jpg converter, pdf to jpg high quality, pdf to jpg high resolution, pdf to jpg high quality 600 dpi, pdf to jpg free
- 意图：交易型，把 PDF 页面存成 JPG。
- 目标：`/en/tools/pdf-image/pdf-to-jpg`（新页）· 长尾页
- Title：`PDF to JPG: Save Each Page as an Image · XiaoMo Toolbox`（55）
- H1：`Convert PDF to JPG`
- 预设参数：`imageFormat: "image/jpeg"`（状态名见 `tools/office/index.tsx:83`）
- 本站真实能力：JPEG 质量固定 0.92（`tools/office/pdf-render.ts:76`）；白色背景（`tools/office/pdf-render.ts:66`）；渲染倍率 1×、1.5×、2×、3×、4×，默认 2×（`tools/office/index.tsx:84,660`）；单页最大 8192 px 边长、2400 万像素（`tools/office/pdf-render.ts:62`）；可选页码范围（`tools/office/index.tsx:628`）；文件名 `-page-N.jpg`（`tools/office/pdf.ts:85`）；多页可下载 ZIP。PDF 在 pdf.js 的 Worker 里解析（`tools/office/pdf-render.ts:3,26`），JBIG2、JPEG 2000 用 WASM 解码（`tools/office/pdf-render.ts:9`）。
- 分辨率换算（推算：PDF 中 1 pt = 1/72 英寸，pdf.js 倍率 1 对应 72 DPI）：1× = 72 DPI，2× = 144 DPI，4× = 288 DPI。US Letter 页面在 2× 下是 1224 × 1584 px，4× 下是 2448 × 3168 px。**不支持 600 DPI**，页面不能出现“600 dpi”承诺。
- 变现：无（现状）。
- 竞争备注：建议词含 `i love pdf`、`canva`、`iphone`。`high quality`、`high resolution` 变体多，页面要讲清最大 4×（288 DPI）。

#### C07 pdf to image / pdf to png
- 长尾变体：pdf to image converter, pdf to png converter, pdf to png high quality, pdf to image png
- 意图：交易型。
- 目标：`/en/tools/pdf-image` · 工具主页；`#png` 说明 PNG 与 JPG 的取舍，`#dpi` 放上面那张倍率换算表（C06 链接到这里）。
- Title：`PDF to Image Converter (PNG or JPG) · XiaoMo Toolbox`（52）
- H1：`Convert PDF Pages to Images`
- 本站真实能力：默认输出 PNG（`tools/office/index.tsx:83`），可选 JPEG（`tools/office/index.tsx:647`）；其余同 C06。
- 为什么 `pdf-to-png` 不建长尾页：PNG 就是父页默认值，单独建页会和父页内容重复。
- 变现：无（现状）。
- 竞争备注：建议词含 `ilovepdf`、`canva`、`adobe`、`on mac`。

#### C08 jpg to pdf / image to pdf
- 长尾变体：jpg to pdf converter, jpg to pdf combiner, image to pdf converter, combine images into one pdf, png to pdf, png to pdf combiner
- 意图：交易型，把几张照片或扫描图合成一个 PDF。
- 目标：`/en/tools/image-pdf` · 工具主页；`#png-to-pdf` 锚点。
- Title：`JPG to PDF: Combine Images into One PDF · XiaoMo Toolbox`（56）
- H1：`Combine Images into One PDF`
- 本站真实能力：输入 PNG、JPG、WebP、GIF、BMP、AVIF（`tools/office/model.ts:9-10,15`）；可排序（`tools/office/components.tsx:116`）；纸张可选“按图片大小”、A4、US Letter（`tools/office/index.tsx:680-682`，`tools/office/pdf.ts:136`）；边距 0–100 pt（`tools/office/index.tsx:686-692`）；页面白底（`tools/office/pdf.ts:140`）；尺寸上限 8192 px 边长、2400 万像素（`tools/office/pdf.ts:103`）**只对先转成 PNG 的图片成立**：PNG、WebP、GIF、BMP、AVIF 和带旋转标记的 JPEG（`tools/office/pdf.ts:132`）。EXIF 方向为 1 的普通 JPEG 按原字节嵌入（`tools/office/pdf.ts:131`），不经过这道检查，文案不能写“所有图片最大 8192 px”。
- 独立事实：EXIF 方向为正常（1）的 JPEG 按原字节嵌入，不重新压缩（`tools/office/pdf.ts:131`）；其他格式和带旋转标记的 JPEG 先转成 PNG 再嵌入（`tools/office/pdf.ts:132`，转换函数 `tools/office/pdf.ts:92-120`）。
- `#png-to-pdf` 写法：PNG 会被重新编码为 PNG（无损）后嵌入；透明区域落在白色页面上。
- 变现：无（现状）。
- 竞争备注：建议词含 `i love pdf`、`adobe`、`canva`、`iphone`。

#### C09 excel to csv
- 长尾变体：xlsx to csv, excel to csv converter, excel to csv utf-8, excel to csv utf-8 converter, xlsx to csv converter online free
- 意图：交易型，导出 CSV 给其他系统导入。
- 目标：`/en/tools/excel-csv` · 工具主页（默认方向就是 Excel → CSV，`tools/office/index.tsx:59`）
- Title：`Excel to CSV: Export XLSX Sheets as CSV · XiaoMo Toolbox`（56）
- H1：`Convert Excel (XLSX) to CSV`
- 本站真实能力：只接受 `.xlsx`，**不接受 `.xls`**（`tools/office/model.ts:13`）；工作表编号填 0 时每个工作表各导出一个 CSV（`tools/office/index.tsx:519-531`，`tools/office/documents.worker.ts:97-99`）；公式导出缓存的计算结果（`tools/office/documents.worker.ts:25-26`）；日期导出为 ISO 8601 UTC 字符串（`tools/office/documents.worker.ts:24`）；默认加 UTF-8 BOM，可关（`tools/office/index.tsx:76,514`）；默认转义以公式符号开头的单元格，防 CSV 注入（`tools/office/index.tsx:77`，`tools/office/documents.worker.ts:113`）；在 Web Worker 中处理（`tools/office/documents.ts:7`）。
- 不承诺：保留 Excel 里显示的日期格式；`.xls` 旧格式。
- 变现：无（现状）。
- 竞争备注：建议词 `excel to csv utf-8` 有多个变体，对应 BOM 选项。还有 `python` 变体（找代码）。

#### C10 csv to excel
- 长尾变体：csv to excel converter, csv to excel converter online free, csv to excel table, csv to excel mac
- 意图：交易型，把 CSV 变成能直接发给别人的 XLSX。
- 目标：`/en/tools/excel-csv/csv-to-excel`（新页）· 长尾页
- Title：`CSV to Excel Without Losing Leading Zeros · XiaoMo Toolbox`（58）
- H1：`Convert CSV to Excel (XLSX)`
- 预设参数：`reverse: true`（`tools/office/index.tsx:59`）
- 本站真实能力：可选 CSV 编码 UTF-8、UTF-16LE/BE、GB18030、Big5、Shift_JIS、EUC-KR、Windows-1252、Windows-1251，或按 BOM 自动识别（`tools/office/index.tsx:478-500`）；输出一个名为 `CSV` 的工作表（`tools/office/documents.worker.ts:133`）；超过 1,048,576 行、16,384 列或单格超过 32,767 字符时拒绝（`tools/office/documents.worker.ts:125-128`）。
- 独立事实：解析时没有开类型推断（`tools/office/documents.worker.ts:58`），所有值按文本写入，所以邮编 `02134`、以 0 开头的编号不会丢 0。代价是数字在 Excel 里是文本，求和前要转成数字。**这是读代码得出的结论，上线前必须用真实 CSV 在 Excel 里实测**，实测不符就改 title。
- 变现：无（现状）。
- 竞争备注：建议词含 `mac`、`python`。

#### C11 csv to json / json to csv
- 长尾变体：csv to json converter, json to csv converter, json to csv excel；另有大量 `python`、`npm`、`node`、`bash`、`powershell` 变体。
- 意图：多为开发者找代码；少部分要在线转换。
- 目标：`/en/tools/csv-json` · 现状保留（本轮落选，见第 1 节）
- Title：沿用现有 `CSV ↔ JSON · XiaoMo Toolbox`（27）。H1 沿用现有。
- 本站真实能力（供以后参考）：CSV → JSON 可把首行当字段名（`tools/office/index.tsx:78`，`tools/office/documents.worker.ts:141-150`）；JSON → CSV 只接受对象数组或数组的数组（`tools/office/documents.worker.ts:169-200`），嵌套值写成 JSON 字符串（`tools/office/documents.worker.ts:76`），列取所有对象键的并集（`tools/office/documents.worker.ts:173`）。
- 变现：无（现状）。

### Media

#### C12 compress image
- 长尾变体：compress image size, reduce image size, reduce image size in kb, compress image without losing quality, compress png, compress png without losing quality
- 意图：交易型，让图片变小，常为了上传表单或网页。
- 目标：`/en/tools/image-compressor` · 工具主页；`#png` 锚点。
- Title：`Compress Images Without Uploading Them · XiaoMo Toolbox`（55）
- H1：`Compress Images in Your Browser`
- 本站真实能力：输入 JPG、PNG、WebP（`tools/media/image-core.ts:15,24-51`）；动图（APNG、动画 WebP）会被拒绝（`tools/media/image-core.ts:30,45`）；输出默认 WebP，可选 JPEG、PNG（`tools/media/image-transform.tsx:70,99`）；质量默认 82（`tools/media/image-transform.tsx:71`）；结果显示体积变化百分比（`tools/media/image-transform.tsx:26`）；导出会去掉原图元数据（`tools/media/image-transform.tsx:103`，`tools/media/image-messages.ts:20`）；可批量并打包 ZIP（`tools/media/image-transform.tsx:67`，`tools/media/image-core.ts:171`）；单图最大 16384 px 边长、4000 万像素（`tools/media/canvas.ts:55`）；浏览器不能编码 WebP 时（如部分 Safari）改用 WASM 编码器（`tools/media/canvas.ts:75-97`，`tools/media/webp.worker.ts:3`）。
- 注意：压缩器没有“保持原格式”选项（`FormatField` 没传 `same`，`tools/media/image-transform.tsx:99`），默认会把 JPG 变成 WebP。想保持 JPG 要手动选 JPEG 输出，这一点写进 `#jpeg` 小节（见 C14）。
- `#png` 写法（如实说明）：选 PNG 输出时是无损编码，没有质量滑块（`tools/media/image-transform.tsx:100-101`），体积不一定变小。想明显变小，可转 WebP（保留透明）或 JPEG（透明区填白）。保持 PNG 格式的有损压缩（调色板量化）不支持，列入 backlog。
- 变现：无（现状）；可选 App 导流（待定）。
- 竞争备注：美国与英国建议词都以具体 KB/MB 为主（英国建议里紧跟主词的是 `compress image to 50kb`）。`without losing quality` 是常见变体，页面不能承诺“不损失质量”，只能说明 PNG 无损、JPEG/WebP 可调质量。

#### C13 compress image to 100kb（目标体积）
- 长尾变体：compress image to 100kb, compress image to 200kb, compress image to 50kb, compress image to 20kb, compress image to 1mb, compress jpg to 100kb, resize image to 100kb, reduce image size in kb
- 意图：交易型，表单或网站对文件大小有硬性上限。
- 目标：`/en/tools/image-compressor/target-size`（新页）· 长尾页。**只建这一页**，不按 50/100/200 KB 各建一页（见第 5 节）。
- Title：`Compress an Image to a Target Size in KB · XiaoMo Toolbox`（57）
- H1：`Compress an Image to a Specific File Size`
- 预设参数：`sizeMode: "target"`，`targetValue`（字符串，如 `"100"`），`targetUnit`（`"KB"` 或 `"MB"`，1 KB = 1000 字节）。三个键和默认值见 seo/media-kb 分支的 `tools/media/image-transform.tsx:71-72,112-114` 与 `tools/media/target-size.ts:24-29`；页内快捷按钮 50 KB、100 KB、200 KB、500 KB、1 MB 由工具自带（`target-size.ts:27-29`），不用写进预设。
- 本站真实能力：**基线 `e171219` 没有目标体积模式**，只能手动调质量再看结果体积（`tools/media/image-transform.tsx:26,71`）。“压缩到指定 KB”在 seo/media-kb 分支实现（`c41d534`、`23ec698`），还没有合入。**功能合入并通过测试之前，这一页不发布。**
- 变现：无（现状）。
- 竞争备注：建议词中这类变体数量最多，且同时出现在 US 与 UK 建议中；`compress jpg to 200kb i love pdf` 说明品牌在位。

#### C14 compress jpeg
- 长尾变体：compress jpg, compress jpeg file size, compress jpg to smaller size, compress jpeg image, compress jpg online free
- 意图：交易型，体积变小但仍然是 JPG（很多上传表单只收 JPG）。
- 目标：`/en/tools/image-compressor#jpeg` · 锚点（**不再**另开 `jpeg` 变体页）
- 小节标题（H2）：`Compress a JPG and keep it as JPG`
- 为什么不建页：它和 C16 的 `/en/tools/image-converter/png-to-jpg`（新页）是同一个 `TransformTool`、同一条 JPEG 编码路径，差别只有默认质量 82 与 90 和文件名后缀（`tools/media/image-transform.tsx:66-71,81`）。“透明区填白”“去元数据”两条事实 png-to-jpg 页和父页都会写，第 5 节规则③（父页没有的可核对事实）不成立，单开一页就是近重复薄页。
- `#jpeg` 写法：父页默认输出 WebP，要保持 JPG 就把输出选成 JPEG，结果仍是 `.jpg`；质量默认 82（`tools/media/image-transform.tsx:71`）；透明区域填白（`tools/media/image-core.ts:70`，`tools/media/image-messages.ts:19`）；导出去掉 EXIF 等元数据（`tools/media/image-messages.ts:20`）。
- 变现：无（现状）。
- 竞争备注：建议词多带具体 KB 数，交给 C13。

#### C15 image converter
- 长尾变体：image converter to jpg, image converter to png, convert image format, png to webp, jpg to webp, png to webp without losing quality, jpg to webp bulk
- 意图：交易型。
- 目标：`/en/tools/image-converter` · 工具主页；`#to-webp` 锚点（PNG/JPG → WebP）。
- Title：`Convert Images to JPG, PNG or WebP · XiaoMo Toolbox`（51）
- H1：`Convert Images to JPG, PNG or WebP`
- 本站真实能力：输入只接受 JPG、PNG、WebP（`tools/media/image-core.ts:15,24-51`），其他格式报“请选择 JPG、PNG 或 WebP”（`tools/media/image-core.ts:51`）；输出 PNG、JPEG、WebP（`tools/media/canvas.ts:4`）；默认 WebP、质量 90（`tools/media/image-transform.tsx:70-71`）；可批量，ZIP 下载。
- 不承诺：GIF、BMP、TIFF、HEIC、AVIF、SVG 输入；动图；`image converter to svg`、`3000x3000`（尺寸交给 C19）。
- `#to-webp` 写法：WebP 保留透明，质量可调；需要“越小越好”时链接到压缩器。为什么不单独建 `png-to-webp` 页：输出状态与压缩器默认（WebP + 质量滑块）几乎相同，会和 `/en/tools/image-compressor` 重复。
- 变现：无（现状）。
- 竞争备注：`png to webp`、`jpg to webp` 建议词含 `picflow`、`ezgif`、`bulk`。

#### C16 png to jpg / webp to jpg
- 长尾变体：png to jpg converter, png to jpg free, webp to jpg, webp to jpg converter, webp to jpg bulk, webp to jpg without losing quality
- 意图：交易型，某个应用或网站不收 PNG/WebP。
- 目标：`/en/tools/image-converter/png-to-jpg`（新页）· 长尾页；页内小节 `#webp-to-jpg`。
- Title：`Convert PNG or WebP to JPG · XiaoMo Toolbox`（43）
- H1：`Convert PNG or WebP to JPG`
- 预设参数：`format: "image/jpeg"`（`tools/media/image-transform.tsx:70`）
- 独立事实：JPG 没有透明通道，透明区域一律填白（`tools/media/image-core.ts:70`，提示文案 `tools/media/image-messages.ts:19`）；质量可调，默认 90；动画 WebP 会被拒绝（`tools/media/image-core.ts:30`），不会悄悄只转第一帧。
- 为什么 webp-to-jpg 不单独建页：预设参数相同（都是输出 JPEG），只在本页用一个小节讲动画 WebP。
- 变现：无（现状）。
- 竞争备注：建议词含 `i love pdf`、`ezgif`、`canva`、`mac`、`iphone`。

#### C17 webp to png / jpg to png
- 长尾变体：webp to png converter, webp to png transparent, jpg to png, jpg to png converter, jpg to png transparent background
- 意图：交易型，要能在编辑软件里打开、要保留透明。
- 目标：`/en/tools/image-converter/webp-to-png`（新页）· 长尾页；页内小节 `#jpg-to-png`。
- Title：`Convert WebP to PNG and Keep Transparency · XiaoMo Toolbox`（58）
- H1：`Convert WebP or JPG to PNG`
- 预设参数：`format: "image/png"`（`tools/media/image-transform.tsx:70`）
- 独立事实：PNG 输出无损，没有质量滑块（`tools/media/image-transform.tsx:100-101`）；WebP 原图的透明区域保留（只有 JPEG 输出才填白，`tools/media/image-core.ts:70`）；结果显示体积变化，PNG 可能比原图大（`tools/media/image-transform.tsx:26`）。
- `#jpg-to-png` 必须写清：JPG 本身没有透明信息，转成 PNG 不会让背景变透明。本站没有抠图功能，`jpg to png transparent background` 意图标“不做”。
- 变现：无（现状）。
- 竞争备注：建议词含 `ezgif`、`cloudconvert`、`extension`、`background remover`。

#### C18 heic to jpg
- 长尾变体：heic to jpg converter, heic to jpg on mac, heic to jpg on iphone, heic to jpg android
- 意图：交易型，iPhone 照片在别处打不开。
- 目标：无。backlog（任务约定）。
- 本站真实能力：HEIC 不在可接受格式里，会被拒绝（`tools/media/image-core.ts:15,51`）。**不能**挂到图片转换器页面上。
- 竞争备注：建议词含 `mac`、`iphone`、`android`、`free download`。

#### C19 resize image
- 长尾变体：resize image online, resize image without losing quality, resize image to 1920x1080, resize image to 3000x3000, resize image by percentage, resize image to square, resize image to 100kb
- 意图：交易型。
- 目标：`/en/tools/image-resize` · 工具主页；`#percent`、`#file-size` 锚点。
- Title：`Resize Images by Pixels or Percent · XiaoMo Toolbox`（51）
- H1：`Resize Images`
- 本站真实能力：按像素或百分比（`tools/media/image-transform.tsx:84-88,105-107`）；百分比 1–1600%（`tools/media/image-transform.tsx:93,107`）；可锁定宽高比（`tools/media/image-transform.tsx:118`）；可保持原格式（`tools/media/image-transform.tsx:99`）；宽高最大 16384 px（`tools/media/image-transform.tsx:32,39-41`，`tools/media/canvas.ts:55`）；批量 + ZIP（`tools/media/image-transform.tsx:67`）。
- `#file-size` 写法：“resize to 100kb” 实际是文件体积要求，改尺寸不一定达到，链接到 C13 页（C13 上线后）。
- 不建页：`1920x1080`、`3000x3000` 等具体尺寸只换数字，属于模板换词；`resize image for instagram` 需要平台官方尺寸来源，暂不做。`resize image to square` 需要裁剪或补边，缩放工具不做，指向现有裁剪工具的 1:1 比例（`tools/media/image-transform.tsx:132`）。
- 变现：无（现状）。
- 竞争备注：建议词含 `gimp`、`canva`、`iphone`、`instagram`。

#### C20 crop image
- 长尾变体：crop image online, crop image to square, crop image to circle, crop image online keep transparency, crop image on mac
- 意图：多为“在某软件里怎么裁”，部分是在线裁剪。
- 目标：`/en/tools/image-crop` · 现状保留（本轮落选，见第 1 节）
- Title：沿用现有 `Image Cropper · XiaoMo Toolbox`（30）。H1 沿用现有。
- 本站真实能力（供以后参考）：比例 自由 / 1:1 / 4:3 / 3:2 / 16:9 / 9:16（`tools/media/image-transform.tsx:132`）；左右旋转 90°（`tools/media/image-transform.tsx:186`）；可保持原格式，PNG 透明保留（`tools/media/image-transform.tsx:197`，`tools/media/image-core.ts:70`）。圆形裁剪不支持（不做）。
- 变现：无（现状）。

#### C21 qr code generator
- 长尾变体：qr code generator free, qr code generator free no expiration, qr code generator no sign up, qr code generator no login, qr code generator no watermark, qr code generator free for pdf
- 意图：交易型，很多人怕“免费码过期”。
- 目标：`/en/tools/qr-generator` · 工具主页
- Title：`QR Code Generator: No Sign-Up, No Expiry · XiaoMo Toolbox`（57）
- H1：`Create a QR Code`
- 本站真实能力：输入任意文本或网址，内容直接编码进图案，没有经本站中转的跳转链接（`tools/media/image-utility.tsx:119-126`）。所以码本身不会过期，也没有扫码统计；网址失效时码也就失效，FAQ 要写这一句。尺寸 64–2048 px（`tools/media/image-utility.tsx:141`）；前景色、背景色可选；纠错级别 L/M/Q/H（`tools/media/image-utility.tsx:151`）；四周留 4 格边距（`tools/media/image-utility.tsx:123`）；导出 PNG（`tools/media/image-utility.tsx:126`）；前景与背景同色或尺寸太小会报错（`tools/media/image-utility.tsx:120`）。图上不加水印。
- 不承诺：SVG 导出、Logo、Wi-Fi 表单、动态码与扫码统计、`qr code for pdf`（需要托管文件，不做）。
- 变现：无（现状）。
- 竞争备注：建议词含 `canva`、`adobe`、`google`、`monkey`。

### Local / Edit

#### C22 percentage calculator
- 长尾变体：percentage calculator between two numbers, percentage calculator of marks, percentage calculator grade, percentage calculator money, percentage calculator formula
- 意图：计算型。
- 目标：`/en/tools/percent` · 工具主页；`#what-percent`（部分占整体）锚点。
- Title：`Percentage Calculator · XiaoMo Toolbox`（38）
- H1：`Percentage Calculator`
- 本站真实能力：5 种模式：X% of Y、部分占整体、变化率、按百分比增加、按百分比减少（`tools/local/calculation-tools.tsx:194-200`）；公式见 `tools/local/core.ts:144-148`；除数为 0 时报错（`tools/local/core.ts:146-147`）。
- `#what-percent` 写法：`of marks`、`grade` 这类意图（英国建议里紧跟主词）用“部分占整体”模式，例：45 out of 60 = 75%。
- 变现：AdSense（已有）。
- 竞争备注：英国建议词含 `uk`、`of marks`；美国含 `money`、`grade`。

#### C23 percentage change calculator
- 长尾变体：percent increase calculator, percentage increase calculator, percentage change between two numbers, percentage increase or decrease calculator, percent increase calculator salary
- 意图：计算型。
- 目标：`/en/tools/percent/percentage-change`（新页）· 长尾页
- Title：`Percentage Change Calculator · XiaoMo Toolbox`（45）
- H1：`Percentage Change Calculator`
- 预设参数：`mode: "change"`（`tools/local/calculation-tools.tsx:197`）
- 独立事实：公式是 (新值 − 旧值) ÷ |旧值| × 100（`tools/local/core.ts:147`），旧值为 0 时报错。用公式算出的例子：80 → 100 是 +25%，100 → 80 是 −20%，说明涨跌不对称。页面要区分“变化率”和父页的“按百分比增加/减少”。
- 变现：AdSense（需变体页继承父页 `allowAds`，上线前实测）。
- 竞争备注：建议词含 `excel`、`formula`、`omni`（品牌）、`year over year`。

#### C24 percent off calculator
- 长尾变体：percentage off calculator, percent off calculator price, discount calculator, discount calculator percentage, percent off calculator with sales tax
- 意图：计算型，购物时算折后价。
- 目标：`/en/tools/percent/percent-off`（新页）· 长尾页
- Title：`Percent Off Calculator for Sale Prices · XiaoMo Toolbox`（55）
- H1：`Percent Off Calculator`
- 预设参数：`mode: "decrease"`（`tools/local/calculation-tools.tsx:199`）
- 独立事实：折后价 = 原价 × (1 − 折扣% ÷ 100)（`tools/local/core.ts:148`）。例：$80 打 25% off 是 $60。`with sales tax` 本工具一步算不了：要先算折后价，再用“按百分比增加”加上当地税率。本站不提供各州税率数据，页面不写税率数字。
- 变现：AdSense（同 C23）。
- 竞争备注：建议词含 `omni`、`salestax`（品牌），还有 `uk`、`canada`、`nz`。

#### C25 date calculator / days between dates
- 长尾变体：date calculator between two dates, days between dates calculator, business days calculator, business days calculator between two dates, days between dates excluding weekends and holidays
- 意图：计算型。
- 目标：`/en/tools/date` · 工具主页（默认就是日期差模式，`tools/local/calculation-tools.tsx:85`）；`#business-days` 锚点。
- Title：`Date Calculator: Days Between Two Dates · XiaoMo Toolbox`（56）
- H1：`Date Calculator`
- 本站真实能力：输出天数、周数、工作日数（`tools/local/calculation-tools.tsx:99`）；工作日按周一至周五算，不含起始日、含结束日（`tools/local/core.ts:95-105`，`tools/local/i18n.ts:153`）；按 UTC 日历日计算（`tools/local/core.ts:88-93`），不受夏令时影响。
- `#business-days` 必须写清：**不排除节假日**（`locales/guides.ts:563`）。美国联邦假日选项列入 backlog。
- 变现：AdSense（已有）。
- 竞争备注：建议词含 `excel`、`sql`、`google sheets`（找公式），`business days` 含 `usa`、`uscis`、`uk`、`ontario` 等地区词。

#### C26 add days to date
- 长尾变体：add days to date calculator, date calculator add days, add months to date calculator, add days to date online
- 意图：计算型（期限、到期日）。
- 目标：`/en/tools/date/add-days`（新页）· 长尾页
- Title：`Add or Subtract Days from a Date · XiaoMo Toolbox`（49）
- H1：`Add Days to a Date`
- 预设参数：`mode: "dateShift"`、`period: "days"`（`tools/local/calculation-tools.tsx:81,85`）
- 独立事实：可加减天、周、月、年，输入负数即减（`tools/local/calculation-tools.tsx:81,95`）；加月时遇到月底会落到目标月最后一天，例如 2027-01-31 加 1 个月得 2027-02-28，2028-01-31 加 1 个月得 2028-02-29（`tools/local/core.ts:107-116`，已用同一逻辑验算）；年份范围 1–9999（`tools/local/core.ts:117`）。
- 变现：AdSense（同 C23）。
- 竞争备注：建议词大多是 `excel`、`sql`、`python`、`js` 等编程变体。

#### C27 unit converter
- 长尾变体：unit converter calculator, unit converter weight, unit converter length, cm to inches, kg to lbs, kg to lbs and oz, kg to stone, kg to stones and pounds
- 意图：计算型。
- 目标：`/en/tools/units` · 工具主页；`#cm-to-inches`、`#kg-to-lbs`、`#kg-to-stone` 锚点。
- Title：`Unit Converter: Metric, US and Imperial · XiaoMo Toolbox`（56）
- H1：`Unit Converter`
- 本站真实能力：10 类单位：长度、面积、质量、温度、体积、速度、时间、压力、能量、角度（`tools/local/core.ts:38-49`）；同时列出同类其他单位的结果（`tools/local/converters.tsx:35-38,76-79`）；系数用精确定义值：1 in = 0.0254 m，1 lb = 0.45359237 kg（`tools/local/core.ts:39,41`）。
- 锚点写法：`#cm-to-inches`（1 cm = 0.393700787… in）；`#kg-to-lbs`（1 kg = 2.20462262… lb）；`#kg-to-stone`（1 st = 6.35029318 kg，`tools/local/core.ts:41`，英国常用）。数值由工具系数算出。
- 不承诺：“5 ft 7 in”这种英尺加英寸组合显示，“11 st 3 lb”这种英石加磅组合显示。工具只输出单一单位的小数（backlog）。
- 变现：AdSense（已有）。
- 竞争备注：`cm to inches`、`kg to lbs`、`fahrenheit to celsius`、`gallons to liters` 的建议首条都直接给出换算结果（如 `= 2.20462262 pounds`），说明 Google 很可能在结果页直接回答，点击空间有限。SERP 待人工核对。

#### C28 fahrenheit to celsius
- 长尾变体：fahrenheit to celsius formula, fahrenheit to celsius chart, fahrenheit to celsius calculator, celsius to fahrenheit, celsius to fahrenheit chart
- 意图：计算 + 查表。
- 目标：`/en/tools/units/fahrenheit-to-celsius`（新页）· 长尾页
- Title：`Fahrenheit to Celsius: Formula and Chart · XiaoMo Toolbox`（57）
- H1：`Fahrenheit to Celsius`
- 预设参数：`category: "temperature"`，`pair: ["°F", "°C"]`（`tools/local/converters.tsx:12`）
- 独立事实：温度不是乘一个系数，要先减 32 再乘 5/9（`tools/local/core.ts:57-65`），这是它和其他单位对不同的地方；低于绝对零度（−459.67 °F）会报错（`tools/local/core.ts:61`）；同时给出开尔文。对照表用工具公式算：−40 °F = −40 °C，32 °F = 0 °C，68 °F = 20 °C，98.6 °F = 37 °C，212 °F = 100 °C，350 °F ≈ 176.67 °C。
- 变现：AdSense（同 C23）。
- 竞争备注：建议首条直接给出数值，见 C27。

#### C29 gallons to liters
- 长尾变体：gallons to liters conversion, gallons to liters chart, liters to gallons, uk gallons to liters, gallons to liters gas price conversion
- 意图：计算型，常见于油价、油箱、水量。
- 目标：`/en/tools/units/gallons-to-liters`（新页）· 长尾页
- Title：`Gallons to Liters: US and UK Gallons · XiaoMo Toolbox`（53）
- H1：`Gallons to Liters (US and UK)`
- 预设参数：`category: "volume"`，`pair: ["gal (US)", "L"]`（`tools/local/core.ts:43`）
- 独立事实：美制加仑 = 3.785411784 L，英制加仑 = 4.54609 L（`tools/local/core.ts:43`），英制约是美制的 1.2 倍（4.54609 ÷ 3.785411784 ≈ 1.20095）。这对美国和英国两个目标市场都有用。建议词 `= 3.78541178 liters` 用的是美制加仑，`uk gallons to liters` 是单独的建议词。同类还有 qt、cup、fl oz（均为美制，`tools/local/core.ts:43`）。
- 不承诺：油价换算（`gas price conversion`），本站没有价格数据。
- 变现：AdSense（同 C23）。
- 竞争备注：建议首条直接给出数值，见 C27。

#### C30 json formatter / json validator
- 长尾变体：json formatter online, json formatter and validator, json validator online, json viewer online, json formatter online free no login, json validator with schema, json validator and fixer
- 意图：开发者工具。
- 目标：`/en/tools/json-formatter` · 工具主页；`#validate`、`#tree-view` 锚点。
- Title：`JSON Formatter and Validator · XiaoMo Toolbox`（45）
- H1：`JSON Formatter and Validator`
- 本站真实能力：格式化、压缩、校验（`tools/edit/index.tsx:245-258`）；缩进 2 空格、4 空格或 Tab（`tools/edit/options.tsx:53-54`）；出错时显示行号和列号，并可跳到出错处（`tools/edit/index.tsx:303-305`，`tools/edit/process.ts:158-167`）；树形视图（`tools/edit/index.tsx:284`）；输入上限 1,000,000 字符（`tools/edit/model.ts:100`）；在 Web Worker 中运行（`tools/edit/index.tsx:136`）；格式化时保留原数字写法和重复键（`tools/edit/process.ts:6-7`）；按严格 JSON 校验，注释和尾逗号会报错（`tools/edit/process.ts:56`，`locales/guides.ts:131`）。
- 不承诺：JSON Schema 校验、自动修复、JSON5/带注释 JSON、`remove escape characters`。
- 变现：无（现状）。
- 竞争备注：建议词含 `chrome extension`、`vscode`、`notepad++`，很多人想要编辑器内方案。

## 4. 长尾页清单（10 个新页）

原计划 11 个。压缩器的 `jpeg` 变体页已改为压缩器页里的 `#jpeg` 小节（理由见 C14），所以是 10 个。

全部只有英文，不输出其他语言的 hreflang。每页必须：把预设显示在工具控件上，用户可以改；首屏讲清本页的独立事实；链接回父工具页；不复制父页的指南文字。

| 新页 URL | 独立事实（为什么不是近重复） | 预设参数 | 代码证据 |
| --- | --- | --- | --- |
| `/en/tools/pdf-image/pdf-to-jpg`（新页） | 输出 JPEG（质量 0.92、白底），父页默认 PNG；倍率与 DPI 上限 288 | `imageFormat: "image/jpeg"` | `tools/office/index.tsx:83,647`，`tools/office/pdf-render.ts:62,66,76` |
| `/en/tools/excel-csv/csv-to-excel`（新页） | 反方向；编码选择；值按文本写入，前导零保留（需实测） | `reverse: true` | `tools/office/index.tsx:59,478-500`，`tools/office/documents.worker.ts:58,125-133` |
| `/en/tools/image-converter/png-to-jpg`（新页） | 透明区填白；动画 WebP 被拒 | `format: "image/jpeg"` | `tools/media/image-core.ts:30,70`，`tools/media/image-transform.tsx:70` |
| `/en/tools/image-converter/webp-to-png`（新页） | 无损、保留透明；JPG 转 PNG 不会变透明 | `format: "image/png"` | `tools/media/image-core.ts:70`，`tools/media/image-transform.tsx:70,100-101` |
| `/en/tools/image-compressor/target-size`（新页） | 按目标 KB 压缩，父页默认按质量压缩 | `sizeMode: "target"`，`targetValue`，`targetUnit` | seo/media-kb 的 `tools/media/image-transform.tsx:71-72`、`tools/media/target-size.ts:24-29`；**功能合入前不发布** |
| `/en/tools/percent/percentage-change`（新页） | 变化率公式，涨跌不对称 | `mode: "change"` | `tools/local/core.ts:147`，`tools/local/calculation-tools.tsx:197` |
| `/en/tools/percent/percent-off`（新页） | 折后价公式；含税需两步 | `mode: "decrease"` | `tools/local/core.ts:148`，`tools/local/calculation-tools.tsx:199` |
| `/en/tools/date/add-days`（新页） | 日期推算；月底落到目标月最后一天 | `mode: "dateShift"`，`period: "days"` | `tools/local/core.ts:107-117`，`tools/local/calculation-tools.tsx:81,85,95` |
| `/en/tools/units/fahrenheit-to-celsius`（新页） | 偏移公式而非系数；绝对零度下限；对照表 | `category: "temperature"`，`pair: ["°F", "°C"]` | `tools/local/core.ts:57-65`，`tools/local/converters.tsx:12` |
| `/en/tools/units/gallons-to-liters`（新页） | 美制与英制加仑不同 | `category: "volume"`，`pair: ["gal (US)", "L"]` | `tools/local/core.ts:43` |

## 5. 不建页，改为父页小节锚点

判断规则：只有同时满足三条才建长尾页：①有独立搜索意图（有建议词佐证）；②工具加载时有一个与父页不同的预设状态；③能写出父页没有的、可核对的事实。缺一条就做锚点或不做。

| 意图 | 去处 | 不建页的理由 |
| --- | --- | --- |
| pdf to png | `/en/tools/pdf-image#png` | PNG 是父页默认值，没有不同预设 |
| PDF 分辨率 / DPI | `/en/tools/pdf-image#dpi` | 只是一张换算表，挂父页；C06 链过来 |
| png to pdf | `/en/tools/image-pdf#png-to-pdf` | 与父页同一状态 |
| extract pages from pdf | `/en/tools/pdf-split#extract-pages` | 与父页同一状态，只是输入不同 |
| rotate pdf | `/en/tools/pdf-pages#rotate` | 现有工具没有“整本旋转”预设，旋转靠逐页按钮或页码语法 |
| delete pages from pdf | `/en/tools/pdf-pages#delete-pages` | 同上，没有不同预设 |
| png to webp / jpg to webp | `/en/tools/image-converter#to-webp` | 与压缩器默认输出（WebP + 质量）几乎相同，会和 `/en/tools/image-compressor` 重复 |
| webp to jpg | `/en/tools/image-converter/png-to-jpg#webp-to-jpg`（新页内小节） | 与 png-to-jpg 预设相同 |
| jpg to png | `/en/tools/image-converter/webp-to-png#jpg-to-png`（新页内小节） | 与 webp-to-png 预设相同 |
| compress png | `/en/tools/image-compressor#png` | 保持 PNG 的有损压缩做不到，只能如实说明 |
| compress jpeg / compress jpg | `/en/tools/image-compressor#jpeg` | 和 png-to-jpg 走同一条 JPEG 编码路径，只差默认质量和文件名后缀，独有的事实太少（见 C14） |
| compress image to 50kb / 100kb / 200kb / 1mb | 只建一个 `/en/tools/image-compressor/target-size`（新页） | 每个数字一页就是模板换词的薄页 |
| resize image to 1920x1080 / 3000x3000 | `/en/tools/image-resize` | 只换数字，模板换词 |
| resize image to 100kb | `/en/tools/image-resize#file-size` → 链到 target-size | 实际是体积意图 |
| what percent is X of Y / of marks | `/en/tools/percent#what-percent` | 预设差异小，父页即可 |
| business days calculator | `/en/tools/date#business-days` | 与父页默认状态相同；节假日不支持 |
| cm to inches / kg to lbs / kg to stone | `/en/tools/units#cm-to-inches` 等 | 只换系数，和 F→C、加仑页不同，没有额外事实；结果页大概率有直接答案 |

## 6. 不做 / backlog

| 意图 | 结论 | 依据 |
| --- | --- | --- |
| heic to jpg | backlog | HEIC 不在可接受格式里（`tools/media/image-core.ts:15,51`） |
| compress pdf | backlog | 没有 PDF 压缩工具 |
| PNG 有损压缩（保持 PNG） | backlog | PNG 只有无损编码（`tools/media/image-transform.tsx:100-101`） |
| jpg to png transparent background（抠图） | 不做 | 没有背景移除功能 |
| crop image to circle | 不做 | 裁剪只有矩形比例（`tools/media/image-transform.tsx:132`） |
| pdf to jpg 600 dpi | 不做 | 最高 4×，约 288 DPI（`tools/office/index.tsx:660`） |
| xls to csv（旧格式） | 不做 | 只收 `.xlsx`（`tools/office/model.ts:13`） |
| 带密码的 PDF | 不做 | `tools/office/pdf.ts:17` 未开 `ignoreEncryption`，待实测 |
| pdf to word / word to pdf | 不做 | 没有对应工具；`docx` 工具只提取文本或 HTML（`tools/office/documents.ts:99-108`） |
| 英尺+英寸、英石+磅组合显示 | backlog | 工具只输出单一单位小数（`tools/local/converters.tsx:31-38`） |
| business days 排除美国联邦假日 | backlog | 现在不排除节假日（`locales/guides.ts:563`） |
| discount with sales tax 一步算 | backlog | 现在要两步；不提供税率数据 |
| Wi-Fi 二维码表单、Logo、SVG 导出 | backlog | 只导出 PNG（`tools/media/image-utility.tsx:126`） |
| discord timestamp | 不做 | 时间戳工具不输出 Discord 格式 |

## 7. 下一轮建页清单（按组，照做即可）

每组都要做：title、H1、meta description（英文，按本表方向写，不堆词）；可见 FAQ 与 FAQPage 同源同字；本表列出的锚点小节；长尾页从父工具页、分类页、`/en/sitemap` 链入。

### office（`tools/office`）
- 工具主页（6）：
  - `/en/tools/pdf-merge` — `Merge PDF Files Without Uploading · XiaoMo Toolbox` / H1 `Merge PDF Files`
  - `/en/tools/pdf-split` — `Split a PDF by Page Range · XiaoMo Toolbox` / H1 `Split a PDF into Separate Files`；锚点 `#extract-pages`
  - `/en/tools/pdf-pages` — `Rearrange, Rotate or Delete PDF Pages · XiaoMo Toolbox` / H1 `Rearrange PDF Pages`；锚点 `#rotate`、`#delete-pages`
  - `/en/tools/pdf-image` — `PDF to Image Converter (PNG or JPG) · XiaoMo Toolbox` / H1 `Convert PDF Pages to Images`；锚点 `#png`、`#dpi`
  - `/en/tools/image-pdf` — `JPG to PDF: Combine Images into One PDF · XiaoMo Toolbox` / H1 `Combine Images into One PDF`；锚点 `#png-to-pdf`
  - `/en/tools/excel-csv` — `Excel to CSV: Export XLSX Sheets as CSV · XiaoMo Toolbox` / H1 `Convert Excel (XLSX) to CSV`
- 长尾页（2）：`/en/tools/pdf-image/pdf-to-jpg`（新页）、`/en/tools/excel-csv/csv-to-excel`（新页，上线前实测前导零）
- 不动：`csv-json`、`docx`

### media（`tools/media`）
- 工具主页（4）：
  - `/en/tools/image-compressor` — `Compress Images Without Uploading Them · XiaoMo Toolbox` / H1 `Compress Images in Your Browser`；锚点 `#png`、`#jpeg`
  - `/en/tools/image-converter` — `Convert Images to JPG, PNG or WebP · XiaoMo Toolbox` / H1 `Convert Images to JPG, PNG or WebP`；锚点 `#to-webp`
  - `/en/tools/image-resize` — `Resize Images by Pixels or Percent · XiaoMo Toolbox` / H1 `Resize Images`；锚点 `#percent`、`#file-size`
  - `/en/tools/qr-generator` — `QR Code Generator: No Sign-Up, No Expiry · XiaoMo Toolbox` / H1 `Create a QR Code`
- 长尾页（3）：`/en/tools/image-converter/png-to-jpg`（新页，含 `#webp-to-jpg`）、`/en/tools/image-converter/webp-to-png`（新页，含 `#jpg-to-png`）、`/en/tools/image-compressor/target-size`（新页，等“压缩到指定 KB”合入并测试通过后再发布）。压缩器不建 `jpeg` 变体页，改写压缩器页的 `#jpeg` 小节。
- 新能力：图片压缩器加“压缩到指定 KB”（任务约定，下一轮实现）
- 不动：`image-crop`、`image-watermark`、`color-picker`、`qr-reader`

### local + edit（`tools/local`、`tools/edit`）
- 工具主页（4）：
  - `/en/tools/percent` — `Percentage Calculator · XiaoMo Toolbox` / H1 `Percentage Calculator`；锚点 `#what-percent`
  - `/en/tools/date` — `Date Calculator: Days Between Two Dates · XiaoMo Toolbox` / H1 `Date Calculator`；锚点 `#business-days`
  - `/en/tools/units` — `Unit Converter: Metric, US and Imperial · XiaoMo Toolbox` / H1 `Unit Converter`；锚点 `#cm-to-inches`、`#kg-to-lbs`、`#kg-to-stone`
  - `/en/tools/json-formatter` — `JSON Formatter and Validator · XiaoMo Toolbox` / H1 `JSON Formatter and Validator`；锚点 `#validate`、`#tree-view`
- 长尾页（5）：`/en/tools/percent/percentage-change`（新页）、`/en/tools/percent/percent-off`（新页）、`/en/tools/date/add-days`（新页）、`/en/tools/units/fahrenheit-to-celsius`（新页）、`/en/tools/units/gallons-to-liters`（新页）
- 计算类长尾页上线前确认继承父页的广告与统计范围（`site.ts:53-56`）。

合计：重点工具主页 14 个，长尾新页 10 个（其中 `target-size` 依赖新功能，可先建 9 个）。

## 8. 本文自查方法

- 现有 URL：文中每个 `/en/tools/{id}` 的 id 都能在 `registry.ts:14-69` 找到。提交前用脚本逐个核对。
- 新 URL：所有 `/en/tools/{id}/{variant}` 出现处都标了“新页”，或位于“新页 URL”表头下。
- title 长度：用 Python `len()` 数过，最长 58 个字符。
- 没有写任何搜索量、难度分、点击率、用户数或评分数字。文中的数字都来自代码常量、工具公式的计算结果或官方单位定义。
