# SEO 内容框架交接说明

这份说明给下一轮的并行任务。按这里的规则只改自己的文件，就能上线工具长文页和长尾变体页。平台代码已经接好路由、标题、hreflang、JSON-LD、站点地图、面包屑、内链和语言切换，不需要再改。

## 1. 文件归属

| 任务 | 只改这些文件 |
| --- | --- |
| 办公组 | `web/app/content/office.ts`，`web/app/content/pages/{lang}/` 下 `office` 分类工具的正文，`web/app/tools/office/**` |
| 图片组 | `web/app/content/media.ts`，`web/app/content/pages/{lang}/` 下 `image` 分类工具的正文，`web/app/tools/media/**` |
| 计算组 | `web/app/content/calc.ts`、`web/app/content/developer.ts`，`web/app/content/pages/{lang}/` 下 `calculate` 和 `developer` 分类工具的正文，`web/app/tools/local/` 里计算类文件（`calculation-tools.tsx`、`converters.tsx`、`storage.tsx`、`calculator.ts`、`core.ts` 的计算函数），`web/app/tools/edit/**` |
| 内链与文案 | `web/app/related.ts` 的数据，`web/app/locales/meta.ts` 的值，`web/app/content/site-profile.ts` 的真实资料 |
| 统计 | `web/app/track.ts` 的发送部分，接到 `web/app/components/privacy.tsx` 的同意逻辑 |

- 清单按分类分文件。`office.ts` 只放 `office` 分类的工具，`media.ts` 只放 `image`，`calc.ts` 只放 `calculate`。单测会检查。
- 正文文件名带工具 ID，各组只建自己分类工具的文件，所以不会撞文件。
- 平台文件不要改：`registry.ts`、`site.ts`、`page.tsx`、`root.tsx`、`styles.css`、`components/content.tsx`、`components/directory.tsx`、`content/index.ts`、`content/load.ts`、`content/types.ts`、`locales/ui.ts`、`scripts/seo.mjs`、`react-router.config.ts`。需要改时先报 question。
- `media/shared.tsx`、`media/i18n.ts` 被办公组引用，图片组不要改它们现有的导出。`tools/local/index.tsx` 同时挂着加密类工具，计算组改它时只动计算类的分支。

## 2. 两种页面

| 页面 | 网址 | 清单行 | 正文文件 |
| --- | --- | --- | --- |
| 工具长文 | `/{lang}/tools/{tool}` | `{ tool, langs, updated }` | `pages/{lang}/{tool}.ts` |
| 长尾变体 | `/{lang}/tools/{tool}/{variant}` | `{ tool, variant, langs, updated, preset? }` | `pages/{lang}/{tool}--{variant}.ts` |

- 工具长文加在现有工具页上，不新增网址。这个页仍有 10 种语言，hreflang 仍是 10 个加 `x-default`。只有 `langs` 里的语言显示长文，其他语言保持短指南。
- 变体页是新网址，只在 `langs` 列出的语言生成。只有 `en` 时，页面只发 `en` 和指向自己的 `x-default`，其他语言访问返回 404。
- 变体不是新工具，不进 `ids`、`groups`、搜索和卡片。收藏和最近使用记父工具 ID。
- 只做有独立事实的变体，例如 PNG 转 JPG 会把透明区域铺白。只是换个说法的同一功能，不要再开网址，写进父工具长文即可。

## 3. 加一个页面

第一步，在本组清单加一行。`updated` 写正文最后一次实际修改的日期。

```ts
// web/app/content/media.ts
import type { Entry } from "./types.ts";

export const media: readonly Entry[] = [
  { tool: "image-compressor", langs: ["en"], updated: "2026-12-28" },
  {
    tool: "image-compressor",
    variant: "target-size",
    langs: ["en"],
    updated: "2026-12-28",
    // 键名用 sizeMode、targetValue、targetUnit；取值以 tools/media 的实现为准
    preset: { sizeMode: "target", targetValue: 100, targetUnit: "KB" },
  },
];
```

第二步，建正文文件。默认导出一个 `Article`。

```ts
// web/app/content/pages/en/image-compressor--target-size.ts
import type { Article } from "../../types.ts";

export default {
  title: "Compress an Image to a Target File Size", // 不含品牌，最多 43 个字符
  metaDescription: "…（50–160 个字符，写本页首屏要讲的独立事实）",
  h1: "Compress an Image to a Target Size",
  name: "Target file size", // 可选，链接和面包屑用的短名，默认用 h1
  intro: "…",
  steps: ["…", "…"],
  useCases: ["…"], // useCases 和 examples 至少有一个
  examples: ["photo.jpg 2.4 MB → 98 KB"],
  limits: ["…"],
  faq: [{ q: "…", a: "…" }],
  sections: [
    // 可选
    {
      heading: "Common size limits",
      id: "file-size", // 可选，渲染成 <h2 id="file-size">
      body: ["段落一", "段落二"],
      table: {
        // 可选，纯文本，每行列数等于表头
        head: ["Where", "Limit"],
        rows: [["…", "…"]],
      },
      links: [
        // 可选，渲染在正文和表格下面
        { href: "/en/tools/image-resize#…", text: "…" }, // 本组页面可以带锚点
        { href: "/en/tools/pdf-image", text: "…" }, // 跨组只连不带锚点的路径
      ],
    },
  ],
} satisfies Article;
```

第三步，运行第 8 节的检查命令。

不要动 `registry.ts`、`sitemap` 或测试里的计数。网址、站点地图、`lastmod`、hreflang、FAQPage、面包屑和内链都从这两处生成。

## 4. 清单与正文的规则

清单行（`web/app/content/types.ts` 的 `Entry`）

| 字段 | 规则 |
| --- | --- |
| `tool` | `registry.ts` 里的工具 ID，属于本组分类 |
| `variant` | 可选。小写字母、数字和连字符，如 `png-to-jpg` |
| `langs` | 有真实正文的语言，如 `["en"]`。不要为没写的语言列代码 |
| `updated` | `YYYY-MM-DD`，真实日期，不能晚于今天。写进站点地图的 `<lastmod>`，并在页面显示“Updated” |
| `preset` | 只给变体页。键值对，值只能是字符串、数字或布尔值，不能用数组或对象。单位对用 `from` 和 `to` 两个键，如 `{ from: "°F", to: "°C" }` |

正文（`Article`）

- 只写纯文本。页面会转义所有字符，HTML 标签会原样显示出来。
- `title` 不含品牌（`XiaoMo Toolbox`、`小莫工具箱`），站点会自动加 ` · XiaoMo Toolbox`，最长 43 个字符。keyword-map 的 Title 列带品牌，抄过来时要去掉。
- `metaDescription` 50 到 160 个字符。它就是 H1 下的副标题，也是首屏唯一的正文，本页要先讲的独立事实写在这里。`intro` 在工具下面。
- 同一语言里，每页的 `title` 和 `h1` 不能重复。构建还会检查所有可索引页的 `<title>` 和 description 都不重复，包括没有长文的旧页。
- `faq` 的问题不能重复。FAQ 会自动追加本工具短指南的问答和 "Where is my data processed?"，正文里不要再写意思相同的问题。
- 不要写评分、评论数、下载量、用户数，也不要编作者或审核人身份。

`sections` 的每一节（`Section`）

| 字段 | 规则 |
| --- | --- |
| `heading` | 必填，渲染成 `<h2>` |
| `body` | 必填，段落列表 |
| `id` | 可选。只能是小写字母、数字和连字符（`^[a-z0-9]+(?:-[a-z0-9]+)*$`），同一页内唯一，不能用站点自带的 `card-`、`radix-` 开头。渲染成 `<h2 id>`，网址 `#id` 指向这一节 |
| `table` | 可选。`{ head: string[]; rows: string[][] }`，单元格只放纯文本且不能为空，每行列数等于表头。渲染成 `<table>`，表头是 `th scope="col"`。窄屏时只有表格横向滚动，单元格不换行，所以内容要短 |
| `links` | 可选。`{ href: string; text: string }[]`，渲染在正文和表格下面 |

`links` 的 `href`

- 只能是 `registry.ts` 的 `paths` 里的站内路径，语言和本页相同，所以 en 页只连 `/en/...`。不要写域名、查询参数或结尾斜杠。
- 可以带 `#id`，锚点也只能是小写 slug。
- 锚点链接只连本组的页面，也就是同一分类的工具页或变体页，并且目标页要有这个 `id`。跨组只连不带锚点的路径，别组改锚点时不会把你的链接弄坏。
- 清单行和正文都只能用可擦除的 TypeScript 语法，相对导入要带 `.ts`，不要导入 `site.ts` 或 `locales/ui.ts`。Node 要能直接导入这些文件。

单测会检查以上规则，包括未知路径、格式不对的锚点、跨组锚点和不存在的 `id`。正文缺失时构建失败。构建时 `seo.mjs` 再核对一次：页面里每个站内 `#id` 链接都要指向目标页上真实存在的 `id`，同一页的 `id` 不能重复。

## 5. 页面上怎么显示

| 字段 | 位置 |
| --- | --- |
| `title`、`metaDescription` | `<title>`、`description`、`og:*`、WebApplication 描述。`metaDescription` 也是 H1 下的副标题 |
| `h1` | 页面唯一 H1，只覆盖本页，卡片、搜索和其他语言仍用 `catalog.ts` 的名称 |
| `intro`、`steps` | 工作区下方，先 `intro`，再“How to use”编号步骤 |
| `useCases`、`examples`、`sections`、`limits` | 按这个顺序排在步骤后面。每一节依次是 `<h2 id>`、段落、表格、链接列表 |
| `faq` | “FAQ”折叠列表，第一项展开 |
| `updated` | 正文末尾的“Updated 日期”。`site-profile.ts` 填了作者名时追加作者 |

- 有长文的工具页不再显示短指南的步骤，所以一页只有一个“How to use”。短指南的问答和“数据在哪里处理”这一问会接在 `faq` 后面。
- FAQPage JSON-LD 只出现在有长文的页面，内容和 FAQ 列表逐字相同。两者用同一个函数 `faqList()` 生成，构建时 `seo.mjs` 还会核对每个问答都出现在可见 HTML 里。没有长文的旧页面不加 FAQPage。
- JSON-LD：所有页有 WebSite，工具页和变体页有 WebApplication 和 BreadcrumbList，首页有 Organization。不加 HowTo、评分和评论。
- 面包屑：首页 › 分类 › 工具 › 变体。
- 内链会自动生成：父工具页、分类页和 `/{lang}/sitemap` 列出同语言的变体，标题为“Common tasks”；变体页列出父工具和同工具的其他变体。没有翻译的语言不放链接，所以不会出现孤儿页。
- 语言切换：目标语言有这页就去这页，否则去目标语言的父工具页，不会落到 404。
- 广告和统计的门控没有变。变体页沿用父工具的判断：计算类变体和父页一样允许广告，其他分类没有广告和统计。

## 6. preset

变体页把清单里的 `preset` 交给工具模块。类型是 `Preset`，即 `Readonly<Record<string, string | number | boolean>>`。

```tsx
// web/app/tools/media/index.tsx
import type { Preset } from "../../content/types";

export default function ImageWorkspace({ id, lang, preset }: { id: string; lang: string; preset?: Preset }) {
  // 只读自己认识的键，逐个校验；无效值按没有处理
  const format = preset?.format === "jpeg" ? "jpeg" : undefined;
  …
}
```

- 键名由各组自己定，并在本组工具目录里写注释。值只收字符串、数字和布尔值；单位对用 `from` 和 `to` 两个键。
- 预设只设定初始值，用户仍能修改。不认识的键要忽略。
- 不要另外读网址查询参数，避免多个网址出现同一内容。
- 父工具页不传 `preset`。

## 7. track、related、文案覆盖位

### track()

```ts
import { track, sizeBucket } from "../../track";

track("download", { tool: id, format: "webp", from: "png", count: files.length, size: sizeBucket(totalBytes) });
```

- 事件：`tool_use`（开始处理）、`tool_success`（得到结果）、`download`、`copy`。
- 字段只有 `tool`、`variant`、`format`、`from`、`count`、`size`。`clean()` 会丢掉其他字段和不合规的值。
- 绝不传文件内容、文件名、密码、密钥、原文、结果或用户输入的网址。
- 用户选了“仅统计”或“全部允许”，并且本页真的加载了 GA，`track()` 才会发送。不加载 GA 的页面（PDF、图片、JSON、密码等）调用了也不会发出任何东西。
- `format`、`from` 要以小写字母开头，`count` 按区间下限发送（0、1、2、6、21、101），`variant` 只取清单里有的变体。规则和 GA 后台设置见 `docs/seo/monetization.md` 第 2 节。

### related.ts

```ts
export const related: Readonly<Record<string, readonly string[]>> = {
  "image-compressor": ["image-resize", "image-converter", "image-crop"],
};
```

键是工具 ID，值是有序的工具 ID 列表，建议 3 到 6 个。未知 ID、重复项和自身会被去掉。表里没有的工具，继续显示同分类前 5 个。

### locales/meta.ts

```ts
export const pageCopy = {
  en: {
    homeTitle: "…",        // 首页 <title>，不含品牌
    homeDescription: "…",  // 首页 description
    homeH1: "…",           // 首页视觉隐藏的 H1
    homeIntro: "…",        // 首页目录之后的一段说明
    categories: {
      image: { title: "…", description: "…", intro: "…" }, // 分类页 <title>、description、标题下的说明
    },
  },
};
```

字段都可选。为空时保持现在的文字。分类页的可见 H1 仍是分类名。

### content/site-profile.ts

`organization.name` 为空时用站点品牌名，`sameAs` 只填站点自己的真实主页。`author.name` 为空时不显示作者。`author.bio` 按语言填写，显示在该语言的关于页。没有真实资料就留空。

## 8. 测试与检查命令

| 命令 | 内容 |
| --- | --- |
| `yarn --cwd web typecheck` | TypeScript |
| `yarn --cwd web test` | 原有单测和 `web/tests/unit/*.test.mjs`：清单与正文规则、变体解析、hreflang、JSON-LD、FAQ、lastmod、related、track |
| `yarn --cwd web build` | 构建 `build/client`，`seo.mjs` 逐页核对 canonical、H1、JSON-LD、按页 hreflang、FAQ 可见性；同一语言可索引页的 title 和 description 不重复；站内 `#id` 链接的目标存在。有问题就失败，并打印两边的路径。最后写站点地图 |
| `yarn --cwd web test:seo` | 用测试专用页构建到 `build/seo-fixture`，检查整条链 |

- 新单测放 `web/tests/unit/*.test.mjs`。浏览器测试文件不要用这个后缀。
- 重复检查没有放行表，任何两页撞 title 或 description 都会让构建失败。德语计算分类页的 title 在 `locales/meta.ts` 里单独写成 "Rechner und Umrechner"。
- 浏览器回归需要 Go 服务，见 README。`tests/site.browser.mjs` 和 `tests/locales.browser.mjs` 的页面数、hreflang 数都从 registry 推出，加页不用改测试。`locales.browser.mjs` 会核对长文的 H1、步骤和问答，并检查每页只有一个“How to use”。
- 查看页面和 CLS：`BASE_URL=http://127.0.0.1:<端口> node web/scripts/preview.mjs en/tools/<tool>/<variant>`，输出标题、页面宽度和 `cls`，截图在 `/tmp/xm-*.png`。
- 测试专用页在 `web/app/content/fixture/`，只在 `VITE_SEO_FIXTURE=1` 时生成，产物放 `build/seo-fixture`，不进 `build/client` 和正式站点地图。不要在这里放正式内容。

## 9. 性能与 CLS

- 工具模块按需懒加载，长文只经 loader 进入本页 HTML，不进任何 JS 包。内容区不加载工具库。
- 工具加载占位按工具挂载后的实测高度预留（`page.tsx` 的 `reserve` 表，宽于 950px 和 950px 及以下各一个值）。预设让工具变高或变矮的变体页，用 `工具/变体` 作键单独写一行，例如 `"excel-csv/csv-to-excel"`；没有单独一行的变体用父工具的值。值按英文页量。工具界面高度有明显变化时，要重新测量并更新这张表（平台文件，先报 question）。
- 2026-12-24 实测，Chrome，390×844 手机视口，关闭缓存，限速约 1.6 Mbps、150 ms 延迟，每页 3 次，结果相同：

| 页面 | 修改前 CLS | 修改后 CLS | 修改后 LCP |
| --- | ---: | ---: | ---: |
| `/en/tools/json-formatter`（测试长文） | 0.307 | 0 | 约 870 ms |
| `/en/tools/json-formatter/seo-fixture`（测试变体） | 无此页 | 0 | 约 850 ms |
| `/en/tools/image-compressor` | 0.111 | 0 | 约 850 ms |
| `/en/tools/percent` | 0.048 | 0 | 约 860 ms |

修改前的 LCP 约 820 ms。`page` 包增加约 2.2 KB（gzip）。

固定广告位：已存的同意是 `all` 时，`root.tsx` 的启动脚本让 `.ad-slot` 先预留广告高度（桌面 90px，手机 72px）；在本页第一次点“全部允许”时也马上预留。没有同意、配置请求失败或这个位置没有广告单元时，`.ad-slot` 不占空间。只涉及允许广告的首页、分类页和计算类工具页，细节见 `docs/seo/monetization.md` 第 3 节。
