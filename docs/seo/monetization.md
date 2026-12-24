# 统计、广告与变现位

这份说明讲统计事件、广告位和赞助、联盟、App 导流位在哪里开关，怎么打开，以及为什么开关放在构建时的数据文件里。

## 1. 开关在哪里

| 项 | 位置 | 默认 | 改完要做什么 |
| --- | --- | --- | --- |
| Google Analytics 编号 | 环境变量 `GOOGLE_ANALYTICS_ID`，经 `/api/v1/config` 下发 | 空，不加载 | 重启 Go 服务 |
| AdSense 发布商编号和固定广告位 | 环境变量 `GOOGLE_ADSENSE_ID`、`AD_SLOT_TOP`、`AD_SLOT_FEED`、`AD_SLOT_BOTTOM`、`AD_SLOT_SIDE` | 空，不加载 | 重启 Go 服务 |
| 赞助、联盟条目 | `web/app/monetization.ts` 的 `promos`，每条有自己的 `enabled` | 空数组 | 重新构建并部署 |
| App 导流 | `web/app/monetization.ts` 的 `appCtas`，每条有自己的 `enabled` | 空数组 | 重新构建并部署 |
| 披露文字 | `web/app/locales/monetization.ts`，10 种语言 | 已写好 | 重新构建并部署 |

为什么分两处：

- 这个项目没有后台，也没有数据库。网页是构建时预渲染的静态 HTML，Go 只负责静态文件和几个查询接口。
- 赞助、联盟和 App 导流的条目写在数据文件里，构建时直接渲染进 HTML。所以页面加载时不用再请求一次，也不会因为条目后出现而跳动。代价是改开关要重新构建。
- 每次改动都要经过代码评审并留在 git 历史里，谁在什么时候开了哪条一查就知道。付费链接的披露需要这样可追溯。
- AdSense 和 GA 仍然走环境变量。它们只是外部脚本的编号，换编号不该重新构建，Go 已经通过 `/api/v1/config` 下发。

## 2. 统计事件

- 工具代码调用 `track(event, props)`，见 `docs/seo/content-contract.md` 第 7 节。`track()`、`sizeBucket()` 的签名和 `TrackProps` 的字段都没有改。
- 事件只有 `tool_use`、`tool_success`、`download`、`copy` 四种，其他名字会被丢掉。
- 参数只保留白名单字段：`tool`、`variant`、`format`、`from`、`count`、`size`，再按格式校验。文件名、原文、密码这类字段，就算传进来也会在发出前丢掉（`clean()`）。
- `format`、`from` 必须以小写字母开头（`/^[a-z][a-z0-9-]{0,15}$/`），所以纯数字发不出去。`count` 只发区间下限：0、1、2（2–5）、6（6–20）、21（21–100）、101（大于 100）。
- `variant` 从 `location.pathname` 自动取，调用方传的值会被忽略。只有 `registry.ts` 的 `entryOf()` 在清单里查得到的变体才会发出。
- 只有用户选了“仅统计”或“全部允许”，并且 `components/privacy.tsx` 真正加载了 GA，事件才会发出。加载 GA 时会调用 `setSender()` 接上发送；在这之前 `track()` 什么也不做。同意逻辑和 AdSense 同意模式都没改：选“全部允许”时，仍要等 Google 的同意回调确认后才加载 GA。
- 统计门控没变，规则是 `site.ts` 的 `allowAds`：只有首页、分类页和计算类页面（不含本站存储查看）会加载统计和广告。PDF、图片、JSON、密码、加密等页面不加载 GA，那里的 `track()` 调用不会发出任何东西。
- 没有加新的第三方追踪器。事件走的是已经同意加载的同一个 GA 标签。
- 隐私政策页的同意说明（`components/content.tsx` 的 `tracking`，10 种语言）已经写明会记录哪些事件、带哪些字段、不会发送什么，以及统计只在哪些页面加载。
- 上线前在 GA 后台做两件事：
  1. 在网页数据流里关掉增强型衡量（滚动、出站点击、站内搜索、表单互动、文件下载、视频互动、基于浏览器历史记录的网页变化）。这些事件代码关不掉，只能在后台关。Google 信号保持关闭。
  2. 在“自定义定义”里把 `tool`、`variant`、`format`、`from`、`size` 注册成事件范围的自定义维度，把 `count` 注册成自定义指标。不注册的话，报表里看不到这些参数。
- 上线后用一次真实访问核对：只应出现 `page_view`、`user_engagement` 和上面四个工具事件。

## 3. 广告位预留高度

- 固定广告位仍由 `components/privacy.tsx` 的 `Ad` 渲染。没有同意、没有配置、页面不允许广告时，规则和以前一样。
- 允许广告的页面上，顶部、信息流和底部三个位置外面多了一层 `.ad-slot`。`root.tsx` 的启动脚本在水合前读取 localStorage：只有存的同意是 `all`，并且不是搜索页（网址不带 `?q=`，`history.state` 里也没有路由的 `query`，和 `privacy.tsx` 的 `eligible` 一致）时，才给 `<html>` 加 `data-ads="1"`。有这个标记时，`.ad-slot` 预留广告的高度（桌面 90px，手机 72px，上边距同广告），广告出现时不再推开下方内容。
- 用户在本页第一次点“全部允许”时，如果本页能放广告（`eligible`），`privacy.tsx` 的 `save()` 马上加 `data-ads="1"`，广告位先占好高度。
- 没有同意时，`.ad-slot` 用 `display: contents`，不占任何空间，页面上不会有空框。
- 配置读到后，如果这个位置没有广告单元，就去掉预留。`/api/v1/config` 请求失败或没返回数据时，广告位也按空位处理，不留空白框。没填充的广告会隐藏广告块本身，但保留预留高度，以免页面跳动；手机上会留下 72px 的空隙，这是有意的。
- 侧栏广告本来就是绝对定位，只在 1520px 以上显示，不需要预留。
- 广告都在正文流里，排在工具区之后，不会悬浮挡住输入、按钮和手机底栏。Google 自动广告的位置由 AdSense 后台控制。上线前要在自动广告设置里关掉锚定广告和插页式广告，或者至少把工具页排除在外：手机底栏是固定的，锚定广告会盖住它（见 README 的 Google 一节）。

## 4. 赞助、联盟与 App 导流

数据形状（`web/app/monetization.ts`）：

```ts
export const promos: readonly Promo[] = [
  {
    id: "partner-name",        // 小写 slug，唯一
    kind: "affiliate",         // sponsor：付费展示；affiliate：可能拿佣金
    enabled: false,            // 每条自己的开关，合作确认前保持 false
    href: "https://partner.example/offer",
    pages: ["image-compressor", "office"], // "home"、分类键或工具 ID；工具页也匹配它的分类
    copy: { en: { title: "…", text: "…" } }, // 没有该语言文案的页面不显示
  },
];

export const appCtas: readonly AppCta[] = [
  {
    id: "android-app",
    enabled: false,
    href: "https://…",         // 真实的商店或下载页
    pages: ["home"],
    copy: { en: { title: "…", text: "…", action: "Get the app" } },
  },
];
```

打开一条：

1. 确认合作或 App 真实存在。不要写不存在的合作、推荐、评分或用户数。
2. 填 `href`、`pages` 和每种要显示的语言的 `copy`，把 `enabled` 改成 `true`。
3. 运行 `yarn --cwd web test`。`measure-monetization.test.mjs` 会检查数据格式，以及关着不渲染、开着带披露。
4. 重新构建并部署。

渲染规则：

- 只在首页、分类页、工具页和变体页显示。收藏、最近使用、关于、隐私、条款、网站地图和 404 页不显示。
- 关着、语言没有文案、或者本页不在 `pages` 里时，不渲染任何 DOM，也不留空位。
- 赞助和联盟链接带 `rel="sponsored nofollow"`。每条前面有加粗的披露文字：赞助是 “Sponsored · We are paid to show this link.”，联盟是 “Affiliate link · We may earn a commission if you buy through this link.”，10 种语言都有。
- App 导流标为 “Our app”，按钮是普通链接，因为它是本站自己的应用，不是付费链接。
- 条目是静态 HTML，不加载任何第三方脚本，敏感工具页上也一样。

现在两个数组都是空的：还没有真实的合作方，也还没有 App。

## 5. 测试与证据

- 单测：`web/tests/unit/measure-track.test.mjs`（没同意不发，白名单，variant 从网址取）和 `web/tests/unit/measure-monetization.test.mjs`（默认关，关着不渲染，开着有 `rel` 和披露）。
- 回归：`tests/site.browser.mjs` 的同意、撤回和敏感页用例。
- 网络请求和手机 CLS 实测记录在 `/tmp/tools-aoe-seo/notes/measure/README.md`。
