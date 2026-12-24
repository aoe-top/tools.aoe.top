import { ids, languages } from "../registry";
import { faqList, type Page } from "../site";
import { relatedTo } from "../related";
import { siteProfile } from "../content/site-profile";
import type { Article as Body } from "../content/types";
import type { PageData } from "../content/load";
const examples = [
  "20 · A–Z · a–z · 0–9 · !@#",
  "AES-GCM · UTF-8 → Base64",
  "SHA-256 (abc) → ba7816bf…15ad",
  "HMAC-SHA-256 · key + message",
  "Hello → SGVsbG8=",
  "a b&c → a%20b%26c",
  "8.8.8.8 · 2001:4860:4860::8888",
  "example.com",
  "192.168.1.24/24 → 192.168.1.0/24",
  "例子.中国 → xn--fsqu00a.xn--fiqs8s",
  '{"id":1,"items":[2,3]}',
  '<items><item id="1"/></items>',
  "<main><p>Hello</p></main>",
  "h1{color:#2563eb}",
  "const sum=(a,b)=>a+b",
  "SELECT id FROM books WHERE id = 1",
  '{"id":1} → id: 1',
  "[0-9]+ → 123",
  "hello world → 2",
  "a,b,c ↔ a,b,d",
  "a ↵ b ↵ a → a ↵ b",
  "3 ↵ 2 ↵ 10 → 2 ↵ 3 ↵ 10",
  "hello world → helloWorld",
  "cat → dog",
  "# Hello → <h1>Hello</h1>",
  "A → \\u0041",
  "table.xlsx ⇄ table.csv",
  'id,name ↵ 1,Ada → [{"id":"1","name":"Ada"}]',
  "report.docx → report.txt / report.html",
  "a.pdf + b.pdf → ab.pdf",
  "1–3, 5",
  "1, 2, 3 → 3, 1, 2",
  "a.pdf → 01.png + 02.png",
  "a.jpg + b.jpg → album.pdf",
  "PNG → WebP",
  "JPEG · 85%",
  "1600 × 900 → 800 × 450",
  "16:9 → 1:1",
  "© 2026 · 40%",
  "RGB(37, 99, 235) → #2563EB",
  "https://tools.aoe.top → PNG",
  "QR.png → https://tools.aoe.top",
  "sqrt(144) + 2^3 = 20",
  "2.5 km → 2500 m",
  "FF₁₆ → 255₁₀",
  "1704067200 → 2024-01-01 00:00 UTC",
  "2024-02-28 + 1 → 2024-02-29",
  "80 × 25% = 20",
  "1–100 · × 5",
  "v4 · 550e8400-e29b-41d4-a716-446655440000",
  "#2563EB → RGB(37, 99, 235)",
  "1 MiB → 1024 KiB",
];
const copy = {
  about:
    "小莫工具箱为办公、编程和学习提供 52 个工具。搜索名称、关键词或拼音即可打开工具，点击星标可在这台设备上收藏。|XiaoMo offers 52 tools for work, coding and study. Search by name or keyword and star tools to save them on this device.|小莫は仕事、開発、学習向けの52のツールを提供します。名前やキーワードで検索し、星印でこの端末に保存できます。|업무, 개발, 학습에 필요한 도구 52개를 제공합니다. 이름이나 키워드로 검색하고 별표로 이 기기에 저장하세요.|XiaoMo ofrece 52 herramientas de oficina, programación y estudio. Busca por nombre o palabra clave y guarda tus favoritas con la estrella.|XiaoMo propose 52 outils pour le travail, le code et les études. Recherchez un nom ou un mot-clé et utilisez l’étoile pour enregistrer un favori sur cet appareil.|XiaoMo bietet 52 Werkzeuge für Büro, Entwicklung und Lernen. Mit Stichworten suchen und über den Stern auf diesem Gerät speichern.|XiaoMo reúne 52 ferramentas para trabalho, programação e estudo. Pesquise por nome ou palavra-chave e use a estrela para salvar neste dispositivo.|В XiaoMo 52 инструмента для работы, разработки и учёбы. Ищите по названию или ключевому слову. Звезда сохраняет инструмент на устройстве.|XiaoMo offre 52 strumenti per lavoro, sviluppo e studio. Cerca per nome o parola chiave e usa la stella per salvare su questo dispositivo.",
  privacy:
    "语言偏好使用 Cookie。主题、收藏、最近打开的工具和隐私选择保存在本机，可在本站或浏览器设置中清除。文件、密码与编辑内容不会上传。服务器接收访问 IP，域名查询结果会短期缓存。|A cookie stores your language. Theme, favorites, recent tools and privacy choices stay on this device. Clear them here or in your browser. Files, passwords and editor content are not uploaded. The server receives your IP and temporarily caches domain results.|言語は Cookie に、テーマ、お気に入り、履歴、同意設定は端末に保存し、ブラウザーで削除できます。ファイル、パスワード、編集内容は送信しません。サーバーは IP を受け取り、ドメイン検索結果を一時保存します。|언어 쿠키와 테마, 즐겨찾기, 사용 기록, 동의 설정은 브라우저에서 지울 수 있습니다. 파일, 암호, 편집 내용은 전송하지 않습니다. 서버는 IP를 받고 도메인 결과를 잠시 캐시합니다.|Una cookie guarda el idioma. El tema, los favoritos, los recientes y tus preferencias se pueden borrar en el navegador. No se suben archivos, contraseñas ni textos. El servidor recibe la IP y guarda temporalmente los resultados de dominios.|La langue utilise un cookie. Thème, favoris, historique et préférences peuvent être effacés dans le navigateur. Fichiers, mots de passe et textes restent locaux. Le serveur reçoit votre IP et met temporairement les résultats de domaine en cache.|Ein Cookie speichert die Sprache. Design, Favoriten, Verlauf und Einstellungen lassen sich im Browser löschen. Dateien, Passwörter und Texte bleiben lokal. Der Server empfängt Ihre IP und speichert Domain-Ergebnisse vorübergehend.|Um cookie guarda o idioma. Tema, favoritos, histórico e preferências podem ser apagados no navegador. Arquivos, senhas e textos ficam no dispositivo. O servidor recebe o IP e guarda temporariamente os resultados de domínios.|Язык хранится в cookie. Тему, избранное, историю и настройки можно удалить в браузере. Файлы, пароли и текст остаются на устройстве. Сервер получает IP и временно кэширует результаты запросов доменов.|Un cookie salva la lingua. Tema, preferiti, cronologia e scelte si cancellano nel browser. File, password e testi restano sul dispositivo. Il server riceve l’IP e memorizza temporaneamente i risultati dei domini.",
  tracking:
    "经你允许，Google Analytics 可记录页面访问，AdSense 可在部分页面展示广告并使用 Cookie。可在页脚撤回同意。|With permission, Google Analytics measures page views and AdSense can use cookies to display ads on eligible pages. Withdraw consent in the footer.|同意すると Google Analytics が閲覧を計測し、AdSense が一部のページで Cookie を使い広告を表示します。フッターで撤回できます。|동의하면 Google Analytics가 방문을 측정하고 AdSense가 일부 페이지에서 쿠키로 광고를 표시합니다. 하단에서 철회하세요.|Con permiso, Google Analytics mide visitas y AdSense usa cookies para anuncios en ciertas páginas. Retira el permiso al pie.|Avec votre accord, Google Analytics mesure les visites et AdSense utilise des cookies publicitaires sur certaines pages. Retrait en pied de page.|Mit Einwilligung erfasst Google Analytics Seitenaufrufe und AdSense verwendet Cookies für Werbung auf bestimmten Seiten. Widerruf in der Fußzeile.|Com permissão, o Google Analytics mede visitas e o AdSense usa cookies para anúncios em certas páginas. Revogue no rodapé.|С согласия пользователя Google Analytics считает просмотры, а AdSense использует cookie для рекламы на отдельных страницах. Отозвать согласие можно внизу страницы.|Con il consenso, Google Analytics misura le visite e AdSense usa cookie per annunci su alcune pagine. Revoca il consenso in fondo alla pagina.",
  terms:
    "仅处理你有权使用的内容。请保留原始文件并在使用前核对结果，格式转换可能改变排版或元数据。IP 位置为估算，注册资料可能缺失或延迟更新。请勿滥用查询服务。|Use content you are authorized to process. Keep originals and verify results. Conversions may alter formatting or metadata. IP locations are estimates and registration records may be incomplete or delayed. Do not abuse lookup services.|権利のある内容だけを使用してください。原本を保管し、変換後の書式やメタデータを確認してください。IP 位置は概算で登録情報に欠落や遅延があります。過剰な検索は禁止です。|사용 권한이 있는 자료만 처리하세요. 변환 시 서식과 메타데이터가 달라질 수 있으므로 원본을 보관하고 결과를 확인하세요. IP 위치는 추정치이며 등록 정보가 불완전할 수 있습니다. 조회를 남용하지 마세요.|Usa solo contenido autorizado. Conserva los originales y comprueba resultados, formato y metadatos. La ubicación IP es aproximada y el registro puede estar incompleto. No abuses del servicio.|Traitez uniquement des contenus autorisés. Conservez les originaux et vérifiez résultats, mise en forme et métadonnées. La localisation IP est approximative et les registres parfois incomplets. Évitez les requêtes abusives.|Nur autorisierte Inhalte verarbeiten. Originale sichern und Ergebnisse, Formatierung und Metadaten prüfen. IP-Standorte sind Schätzungen, Registerdaten können fehlen. Keine missbräuchlichen Abfragen.|Processe apenas conteúdo autorizado. Guarde os originais e confira resultados, formatação e metadados. A localização do IP é aproximada e os registros podem estar incompletos. Não abuse das consultas.|Используйте только разрешённые материалы. Храните оригиналы и проверяйте результаты, форматирование и метаданные. Геолокация IP приблизительна, данные реестра могут быть неполными. Не злоупотребляйте запросами.|Usa solo contenuti autorizzati. Conserva gli originali e verifica risultati, formattazione e metadati. La posizione IP è approssimativa e i registri possono essere incompleti. Non abusare delle ricerche.",
};
export function Info({ p }: { p: Page }) {
  const text = (k: keyof typeof copy) =>
    copy[k].split("|")[Object.keys(languages).indexOf(p.lang)];
  return (
    <article className="panel">
      <p>{text(p.section as keyof typeof copy)}</p>
      {p.section === "privacy" && (
        <>
          <p>{p.t.online}</p>
          <p>{text("tracking")}</p>
          <a
            className="link"
            href="https://policies.google.com/technologies/partner-sites"
            rel="noreferrer"
          >
            Google · {p.t.privacy}
          </a>
        </>
      )}
      {p.section === "about" && (
        <>
          {siteProfile.author.name && siteProfile.author.bio[p.lang] && (
            <p>{siteProfile.author.bio[p.lang]}</p>
          )}
          <p>{p.t.online}</p>
          <a className="link" href={p.base + "/sitemap"}>
            {p.t.sitemap}
          </a>
        </>
      )}
    </article>
  );
}
function List({ title, items }: { title: string; items?: readonly string[] }) {
  return items?.length ? (
    <>
      <h2>{title}</h2>
      <ul className="points">
        {items.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </>
  ) : null;
}
// A long-form body replaces the short guide's steps, so the page has one "How to use".
// The short guide's question and the data question move into the FAQ list (see faqList).
function Article({ p, a, data }: { p: Page; a: Body; data: PageData | null }) {
  const { t, id, updated } = p,
    author = siteProfile.author;
  return (
    <section className="article">
      <p>{a.intro}</p>
      <h2>{t.help}</h2>
      <ol className="points">
        {a.steps.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ol>
      {!a.examples?.length && !p.variant && (
        <code className="guide">
          {t.example}　{examples[ids.indexOf(id)]}
        </code>
      )}
      <List title={t.useCases} items={a.useCases} />
      <List title={t.examples} items={a.examples} />
      {a.sections?.map((s) => (
        <div key={s.heading}>
          <h2 id={s.id}>{s.heading}</h2>
          {s.body.map((text) => (
            <p key={text}>{text}</p>
          ))}
          {s.table && (
            // Only the table scrolls sideways on narrow screens; keyboard users can focus it.
            <div
              className="table-scroll"
              role="region"
              aria-label={s.heading}
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    {s.table.head.map((cell, i) => (
                      <th key={i} scope="col">
                        {cell}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.table.rows.map((row, i) => (
                    <tr key={i}>
                      {row.map((cell, j) => (
                        <td key={j}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!!s.links?.length && (
            <ul className="points">
              {s.links.map((l) => (
                <li key={l.href}>
                  <a className="link" href={l.href}>
                    {l.text}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      <List title={t.limits} items={a.limits} />
      <h2>{t.faqs}</h2>
      {faqList(p, data).map(({ q, a }, i) => (
        <details key={q} open={i === 0}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
      {updated && (
        <p className="byline">
          {t.updated} <time dateTime={updated}>{updated}</time>
          {author.name && (
            <>
              {" · "}
              {t.author}{" "}
              <a className="link" href={author.url || p.base + "/about"}>
                {author.name}
              </a>
            </>
          )}
        </p>
      )}
    </section>
  );
}
export function Guide({ p, data }: { p: Page; data: PageData | null }) {
  const { id, t, variant } = p,
    copy = data?.guide,
    article = data?.article,
    links = data?.links ?? [];
  return (
    <div className="info">
      {article ? (
        <Article p={p} a={article} data={data} />
      ) : (
        <section>
          <h2>{t.help}</h2>
          <p>{copy?.steps || p.description}</p>
          <code className="guide">
            {t.example}　{examples[ids.indexOf(id)]}
          </code>
          {copy?.question && (
            <details open>
              <summary>{copy.question}</summary>
              <p>{copy.answer}</p>
            </details>
          )}
          <details>
            <summary>{t.faq}</summary>
            <p>{["ip", "whois"].includes(id) ? t.online : t.local}</p>
          </details>
        </section>
      )}
      <section>
        <h2>{t.related}</h2>
        <div className="row">
          {relatedTo(id).map((k) => (
            <a key={k} className="chip" href={`${p.base}/tools/${k}`}>
              {p.name(k)}
            </a>
          ))}
        </div>
        {(variant || links.length > 0) && (
          <>
            <h2>{t.tasks}</h2>
            <div className="row">
              {variant && (
                <a className="chip" href={`${p.base}/tools/${id}`}>
                  {p.name(id)}
                </a>
              )}
              {links.map((v) => (
                <a key={v.href} className="chip" href={v.href}>
                  {v.name}
                </a>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
