import { languages } from "../registry.ts";
const words = {
  brand:
    "小莫工具箱|XiaoMo Toolbox|小莫ツールボックス|샤오모 도구함|XiaoMo Toolbox|XiaoMo Toolbox|XiaoMo Toolbox|XiaoMo Toolbox|XiaoMo Toolbox|XiaoMo Toolbox",
  home: "全部工具|All tools|すべてのツール|전체 도구|Herramientas|Tous les outils|Alle Tools|Ferramentas|Все инструменты|Tutti gli strumenti",
  favorites:
    "收藏|Favorites|お気に入り|즐겨찾기|Favoritos|Favoris|Favoriten|Favoritos|Избранное|Preferiti",
  recent:
    "最近使用|Recent|履歴|최근 사용|Recientes|Récents|Zuletzt genutzt|Recentes|Недавние|Recenti",
  about:
    "关于|About|概要|소개|Acerca de|À propos|Über uns|Sobre|О проекте|Informazioni",
  privacy:
    "隐私政策|Privacy policy|プライバシー|개인정보 처리방침|Privacidad|Confidentialité|Datenschutz|Privacidade|Конфиденциальность|Privacy",
  terms:
    "使用条款|Terms of use|利用規約|이용 약관|Términos de uso|Conditions d’utilisation|Nutzungsbedingungen|Termos de uso|Условия использования|Termini di utilizzo",
  sitemap:
    "网站地图|Sitemap|サイトマップ|사이트맵|Mapa del sitio|Plan du site|Sitemap|Mapa do site|Карта сайта|Mappa del sito",
  "404":
    "页面不存在|Page not found|ページが見つかりません|페이지를 찾을 수 없습니다|Página no encontrada|Page introuvable|Seite nicht gefunden|Página não encontrada|Страница не найдена|Pagina non trovata",
  crypto:
    "加密编码|Encryption & encoding|暗号化・エンコード|암호화·인코딩|Cifrado y codificación|Chiffrement et encodage|Verschlüsselung|Criptografia|Шифрование|Crittografia",
  network:
    "网络查询|Network|ネットワーク|네트워크|Redes|Réseau|Netzwerk|Rede|Сеть|Rete",
  developer:
    "开发工具|Developer tools|開発|개발 도구|Desarrollo|Développement|Entwicklung|Desenvolvimento|Разработка|Sviluppo",
  text: "文本处理|Text|テキスト|텍스트|Texto|Texte|Text|Texto|Текст|Testo",
  office:
    "办公文档|Documents|文書|문서|Documentos|Documents|Dokumente|Documentos|Документы|Documenti",
  image:
    "图片工具|Images|画像|이미지|Imágenes|Images|Bilder|Imagens|Изображения|Immagini",
  calculate:
    "计算换算|Calculators|計算・変換|계산·변환|Cálculo|Calculs|Rechner|Cálculos|Вычисления|Calcoli",
  search:
    "搜索 52 个工具，支持关键词和拼音|Search 52 tools by name or keyword|52 件のツールを検索|52개 도구 검색|Buscar entre 52 herramientas|Rechercher parmi 52 outils|52 Tools durchsuchen|Pesquisar em 52 ferramentas|Поиск среди 52 инструментов|Cerca tra 52 strumenti",
  searchTitle:
    "搜索结果|Search results|検索結果|검색 결과|Resultados|Résultats|Suchergebnisse|Resultados|Результаты|Risultati",
  empty:
    "没有匹配的工具|No matching tools|一致するツールはありません|일치하는 도구 없음|Sin coincidencias|Aucun résultat|Keine Treffer|Sem resultados|Ничего не найдено|Nessun risultato",
  retry:
    "换个关键词试试|Try another keyword|別のキーワードで検索|다른 검색어로 시도|Prueba otra palabra|Essayer un autre mot|Anderen Suchbegriff eingeben|Tente outra palavra|Измените запрос|Prova un’altra parola",
  allScenes: "全部场景|All uses|すべて|전체|Todos|Tout|Alle|Todos|Все|Tutti",
  work: "办公|Office|仕事|업무|Oficina|Bureau|Büro|Trabalho|Офис|Ufficio",
  code: "开发|Coding|開発|개발|Código|Code|Code|Código|Код|Codice",
  study: "学习|Study|学習|학습|Estudio|Études|Lernen|Estudo|Учёба|Studio",
  all: "全部|All|すべて|전체|Todo|Tout|Alle|Tudo|Все|Tutto",
  popular:
    "常用工具|Popular tools|よく使うツール|자주 쓰는 도구|Herramientas populares|Outils populaires|Beliebte Tools|Ferramentas populares|Популярные инструменты|Strumenti popolari",
  more: "查看全部|View all|一覧|모두 보기|Ver todos|Tout voir|Alle anzeigen|Ver todos|Смотреть все|Vedi tutti",
  lang: "语言|Language|言語|언어|Idioma|Langue|Sprache|Idioma|Язык|Lingua",
  browser:
    "跟随浏览器语言|Use browser language|ブラウザーに合わせる|브라우저 언어 사용|Usar idioma del navegador|Langue du navigateur|Browsersprache|Idioma do navegador|Язык браузера|Lingua del browser",
  theme:
    "外观|Appearance|外観|테마|Aspecto|Apparence|Darstellung|Aparência|Внешний вид|Aspetto",
  light: "亮色|Light|ライト|라이트|Claro|Clair|Hell|Claro|Светлая|Chiaro",
  dark: "暗色|Dark|ダーク|다크|Oscuro|Sombre|Dunkel|Escuro|Тёмная|Scuro",
  auto: "跟随系统|System|システム|시스템|Sistema|Système|System|Sistema|Системная|Sistema",
  added:
    "已收藏|Saved|追加しました|저장됨|Guardado|Enregistré|Gespeichert|Salvo|Сохранено|Salvato",
  removed:
    "已移除|Removed|削除しました|삭제됨|Eliminado|Supprimé|Entfernt|Removido|Удалено|Rimosso",
  undo: "撤销|Undo|元に戻す|실행 취소|Deshacer|Annuler|Rückgängig|Desfazer|Отменить|Annulla",
  clear:
    "清空|Clear|消去|지우기|Borrar|Effacer|Löschen|Limpar|Очистить|Cancella",
  remove:
    "移除|Remove|削除|삭제|Quitar|Retirer|Entfernen|Remover|Удалить|Rimuovi",
  confirm:
    "清空此设备上的全部最近记录？|Clear all recent tools on this device?|この端末の履歴をすべて消去しますか？|이 기기의 기록을 모두 지울까요?|¿Borrar todo el historial local?|Effacer tout l’historique local ?|Lokalen Verlauf löschen?|Limpar todo o histórico local?|Очистить историю на устройстве?|Cancellare la cronologia locale?",
  favEmpty:
    "点击工具旁的星标即可收藏|Select the star beside a tool to save it.|星を押すとお気に入りに追加できます。|별표로 도구를 저장하세요.|Pulsa la estrella para guardar una herramienta.|Cliquez sur l’étoile pour ajouter un outil.|Mit dem Stern ein Tool speichern.|Use a estrela para salvar uma ferramenta.|Нажмите на звезду, чтобы добавить инструмент.|Seleziona la stella per salvare uno strumento.",
  recentEmpty:
    "使用过的工具会出现在这里|Tools you open will appear here.|利用したツールがここに表示されます。|사용한 도구가 여기에 표시됩니다.|Aquí aparecen las herramientas que uses.|Les outils utilisés apparaîtront ici.|Geöffnete Tools erscheinen hier.|As ferramentas usadas aparecerão aqui.|Здесь появятся открытые инструменты.|Qui vedrai gli strumenti utilizzati.",
  today: "今天|Today|今日|오늘|Hoy|Aujourd’hui|Heute|Hoje|Сегодня|Oggi",
  yesterday: "昨天|Yesterday|昨日|어제|Ayer|Hier|Gestern|Ontem|Вчера|Ieri",
  older:
    "更早|Earlier|それ以前|이전|Anteriores|Plus tôt|Älter|Anteriores|Ранее|Precedenti",
  related:
    "相关工具|Related tools|関連ツール|관련 도구|Herramientas relacionadas|Outils associés|Ähnliche Tools|Ferramentas relacionadas|Похожие инструменты|Strumenti correlati",
  help: "使用说明|How to use|使い方|사용 방법|Cómo usar|Mode d’emploi|Anleitung|Como usar|Инструкция|Istruzioni",
  example:
    "示例|Example|例|예시|Ejemplo|Exemple|Beispiel|Exemplo|Пример|Esempio",
  faq: "我的数据在哪里处理？|Where is my data processed?|データの処理場所は？|데이터는 어디에서 처리되나요?|¿Dónde se procesan los datos?|Où mes données sont-elles traitées ?|Wo werden meine Daten verarbeitet?|Onde os dados são processados?|Где обрабатываются данные?|Dove vengono elaborati i dati?",
  local:
    "浏览器本地处理，输入内容不会上传。|Processed in your browser without uploading your input.|ブラウザー内で処理し、入力は送信しません。|입력을 전송하지 않고 브라우저에서 처리합니다.|El navegador procesa los datos sin subirlos.|Vos données restent dans votre navigateur.|Alle Eingaben bleiben in Ihrem Browser.|O processamento é local, sem enviar seus dados.|Ввод обрабатывается в браузере без отправки.|Elaborazione nel browser senza inviare i dati.",
  online:
    "IP 在本站服务器查询，域名查询会将域名发送给注册服务。|Our server looks up IPs locally and sends queried domains to registries.|IP は当サイトのサーバーで検索し、ドメインは登録機関に送信します。|IP는 서버에서 조회하고 도메인은 등록 기관에 전송됩니다.|El servidor consulta la IP localmente y envía el dominio al registro.|Le serveur vérifie l’IP localement et transmet le domaine au registre.|Unser Server prüft IPs lokal und sendet Domains an die Registrierungsstelle.|O servidor consulta o IP localmente e envia o domínio ao registro.|Сервер проверяет IP локально, а домен отправляет регистратору.|Il server verifica gli IP in locale e invia i domini al registro.",
  loading:
    "正在加载…|Loading…|読み込み中…|로딩 중…|Cargando…|Chargement…|Laden…|Carregando…|Загрузка…|Caricamento…",
  error:
    "加载失败，请刷新重试|Could not load. Reload to retry.|再読み込みしてください。|새로 고침 후 다시 시도하세요.|Error. Recarga la página.|Échec. Rechargez la page.|Laden fehlgeschlagen. Bitte neu laden.|Falha. Recarregue a página.|Ошибка загрузки. Обновите страницу.|Errore. Ricarica la pagina.",
  useCases:
    "适用场景|Use cases|主な用途|활용 사례|Casos de uso|Cas d’usage|Anwendungsfälle|Casos de uso|Где пригодится|Casi d’uso",
  examples:
    "示例|Examples|例|예시|Ejemplos|Exemples|Beispiele|Exemplos|Примеры|Esempi",
  limits:
    "限制|Limitations|制限事項|제한 사항|Limitaciones|Limites|Einschränkungen|Limitações|Ограничения|Limitazioni",
  faqs: "常见问题|FAQ|よくある質問|자주 묻는 질문|Preguntas frecuentes|Questions fréquentes|Häufige Fragen|Perguntas frequentes|Частые вопросы|Domande frequenti",
  tasks:
    "常见用法|Common tasks|よくある使い方|자주 하는 작업|Tareas habituales|Usages courants|Häufige Aufgaben|Tarefas comuns|Частые задачи|Usi comuni",
  updated:
    "更新于|Updated|更新日|업데이트|Actualizado|Mis à jour|Aktualisiert|Atualizado|Обновлено|Aggiornato",
  author:
    "作者|Written by|執筆|작성자|Escrito por|Rédigé par|Verfasst von|Escrito por|Автор|Scritto da",
  ad: "广告|Advertisement|広告|광고|Anuncio|Publicité|Anzeige|Publicidade|Реклама|Pubblicità",
  preferences:
    "隐私设置|Privacy settings|プライバシー設定|개인정보 설정|Ajustes de privacidad|Paramètres de confidentialité|Datenschutzoptionen|Configurações de privacidade|Настройки приватности|Impostazioni privacy",
  accept:
    "全部允许|Allow all|すべて許可|모두 허용|Permitir todo|Tout accepter|Alle erlauben|Permitir tudo|Разрешить всё|Accetta tutto",
  reject:
    "仅必要项|Essential only|必須のみ|필수 항목만|Solo esenciales|Essentiels uniquement|Nur erforderliche|Apenas essenciais|Только необходимые|Solo necessari",
  analytics:
    "仅统计|Analytics only|解析のみ|통계만|Solo estadísticas|Statistiques seules|Nur Statistik|Só estatísticas|Только статистика|Solo statistiche",
  consent:
    "允许 Google 统计访问量和工具使用情况，并在适用页面展示广告吗？可随时在页脚更改。|Allow Google to measure traffic and tool usage, and to show ads on eligible pages? Change this anytime in the footer.|Google によるアクセス解析とツールの利用状況の計測、一部ページでの広告表示を許可しますか？フッターで変更できます。|Google의 방문 통계와 도구 사용 현황 측정, 일부 페이지의 광고 표시를 허용하시겠습니까? 하단에서 변경할 수 있습니다.|¿Permitir estadísticas de Google sobre visitas y uso de las herramientas, y anuncios en páginas compatibles? Puedes cambiarlo en el pie de página.|Autoriser les statistiques Google sur les visites et l’utilisation des outils, ainsi que les annonces sur les pages éligibles ? Modifiable en pied de page.|Google-Statistik zu Besuchen und Tool-Nutzung sowie Werbung auf geeigneten Seiten erlauben? Im Fußbereich änderbar.|Permitir estatísticas do Google sobre visitas e uso das ferramentas, e anúncios nas páginas aplicáveis? Altere no rodapé.|Разрешить статистику Google о посещениях и использовании инструментов, а также рекламу на подходящих страницах? Выбор можно изменить внизу.|Consentire le statistiche Google su visite e uso degli strumenti e gli annunci sulle pagine idonee? Puoi cambiare nel piè di pagina.",
};
export type UI = Record<keyof typeof words, string>;
export function labels(lang: string): UI {
  const i = Object.keys(languages).indexOf(lang);
  return Object.fromEntries(
    Object.entries(words).map(([k, row]) => [k, row.split("|")[i]]),
  ) as UI;
}
