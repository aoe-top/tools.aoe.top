// Disclosure labels for monetization.ts. Every language needs all four strings.
export type PromoLabels = {
  readonly sponsor: string;
  readonly sponsorNote: string;
  readonly affiliate: string;
  readonly affiliateNote: string;
  readonly app: string;
};
export const promoLabels: Readonly<Record<string, PromoLabels>> = {
  zh: {
    sponsor: "赞助",
    sponsorNote: "本站因展示此链接获得报酬。",
    affiliate: "联盟链接",
    affiliateNote: "通过此链接购买，本站可能获得佣金。",
    app: "本站 App",
  },
  en: {
    sponsor: "Sponsored",
    sponsorNote: "We are paid to show this link.",
    affiliate: "Affiliate link",
    affiliateNote: "We may earn a commission if you buy through this link.",
    app: "Our app",
  },
  jp: {
    sponsor: "スポンサー",
    sponsorNote: "このリンクの掲載により当サイトは報酬を受け取っています。",
    affiliate: "アフィリエイトリンク",
    affiliateNote:
      "このリンクから購入すると、当サイトが紹介料を受け取ることがあります。",
    app: "当サイトのアプリ",
  },
  ko: {
    sponsor: "스폰서",
    sponsorNote: "이 링크를 게시하는 대가로 보수를 받습니다.",
    affiliate: "제휴 링크",
    affiliateNote: "이 링크로 구매하면 저희가 수수료를 받을 수 있습니다.",
    app: "저희 앱",
  },
  es: {
    sponsor: "Patrocinado",
    sponsorNote: "Recibimos un pago por mostrar este enlace.",
    affiliate: "Enlace de afiliado",
    affiliateNote:
      "Podemos recibir una comisión si compras a través de este enlace.",
    app: "Nuestra app",
  },
  fr: {
    sponsor: "Sponsorisé",
    sponsorNote: "Nous sommes rémunérés pour afficher ce lien.",
    affiliate: "Lien affilié",
    affiliateNote:
      "Nous pouvons toucher une commission si vous achetez via ce lien.",
    app: "Notre application",
  },
  de: {
    sponsor: "Gesponsert",
    sponsorNote: "Für die Anzeige dieses Links werden wir bezahlt.",
    affiliate: "Affiliate-Link",
    affiliateNote:
      "Wenn Sie über diesen Link kaufen, erhalten wir eventuell eine Provision.",
    app: "Unsere App",
  },
  pt: {
    sponsor: "Patrocinado",
    sponsorNote: "Recebemos um pagamento para mostrar este link.",
    affiliate: "Link de afiliado",
    affiliateNote:
      "Podemos receber uma comissão se você comprar por este link.",
    app: "Nosso app",
  },
  ru: {
    sponsor: "Реклама",
    sponsorNote: "Нам платят за размещение этой ссылки.",
    affiliate: "Партнёрская ссылка",
    affiliateNote: "Если вы купите по этой ссылке, мы можем получить комиссию.",
    app: "Наше приложение",
  },
  it: {
    sponsor: "Sponsorizzato",
    sponsorNote: "Riceviamo un compenso per mostrare questo link.",
    affiliate: "Link di affiliazione",
    affiliateNote:
      "Potremmo ricevere una commissione se acquisti tramite questo link.",
    app: "La nostra app",
  },
};
