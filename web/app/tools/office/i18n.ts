import { translate } from "../media/i18n";
import type { Message } from "../media/i18n";

const languages = ["en", "zh", "jp", "ko", "es", "fr", "de", "pt", "ru", "it"];
type Row = readonly [string, string, string, string, string, string, string, string, string, string];

const strings = {
  encoding: ["CSV encoding","CSV 编码","CSV 文字コード","CSV 인코딩","Codificación CSV","Encodage CSV","CSV-Kodierung","Codificação CSV","Кодировка CSV","Codifica CSV"],
  choose: ["Choose files", "选择文件", "ファイルを選択", "파일 선택", "Elegir archivos", "Choisir les fichiers", "Dateien auswählen", "Selecionar arquivos", "Выбрать файлы", "Scegli file"],
  drop: ["Drop files here", "将文件拖放到这里", "ファイルをここにドロップ", "여기에 파일을 놓으세요", "Suelta los archivos aquí", "Déposez les fichiers ici", "Dateien hier ablegen", "Solte os arquivos aqui", "Перетащите файлы сюда", "Trascina i file qui"],
  dropPdf: ["Drop PDFs here", "将 PDF 拖放到这里", "PDF をここにドロップ", "여기에 PDF를 놓으세요", "Suelta los PDF aquí", "Déposez les PDF ici", "PDFs hier ablegen", "Solte os PDFs aqui", "Перетащите PDF сюда", "Trascina i PDF qui"],
  order: ["File order", "文件顺序", "ファイルの順序", "파일 순서", "Orden de archivos", "Ordre des fichiers", "Dateireihenfolge", "Ordem dos arquivos", "Порядок файлов", "Ordine dei file"],
  mergeOrder: ["Merge order", "合并顺序", "結合順序", "병합 순서", "Orden de combinación", "Ordre de fusion", "Zusammenführungsreihenfolge", "Ordem de mesclagem", "Порядок объединения", "Ordine di unione"],
  settings: ["Output settings", "输出设置", "出力設定", "출력 설정", "Ajustes de salida", "Paramètres de sortie", "Ausgabeeinstellungen", "Configurações de saída", "Параметры вывода", "Impostazioni di uscita"],
  fileName: ["File name", "文件名", "ファイル名", "파일 이름", "Nombre de archivo", "Nom du fichier", "Dateiname", "Nome do arquivo", "Имя файла", "Nome del file"],
  cancel: ["Cancel", "取消", "キャンセル", "취소", "Cancelar", "Annuler", "Abbrechen", "Cancelar", "Отмена", "Annulla"],
  cancelled: ["Processing cancelled.", "处理已取消。", "処理をキャンセルしました。", "처리가 취소되었습니다.", "Proceso cancelado.", "Traitement annulé.", "Verarbeitung abgebrochen.", "Processamento cancelado.", "Обработка отменена.", "Elaborazione annullata."],
  retry: ["Retry", "重试", "再試行", "다시 시도", "Reintentar", "Réessayer", "Erneut versuchen", "Tentar novamente", "Повторить", "Riprova"],
  zip: ["Download all (ZIP)", "全部下载（ZIP）", "すべてダウンロード（ZIP）", "모두 다운로드 (ZIP)", "Descargar todo (ZIP)", "Tout télécharger (ZIP)", "Alle herunterladen (ZIP)", "Baixar tudo (ZIP)", "Скачать всё (ZIP)", "Scarica tutto (ZIP)"],
  archiveError: ["Could not create the ZIP archive.", "无法创建 ZIP 压缩包。", "ZIP を作成できませんでした。", "ZIP을 만들 수 없습니다.", "No se pudo crear el ZIP.", "Impossible de créer le ZIP.", "Das ZIP konnte nicht erstellt werden.", "Não foi possível criar o ZIP.", "Не удалось создать ZIP.", "Impossibile creare lo ZIP."],
  preview: ["Preview", "预览", "プレビュー", "미리보기", "Vista previa", "Aperçu", "Vorschau", "Prévia", "Предпросмотр", "Anteprima"],
  inspect: ["Reading files…", "正在读取文件…", "ファイルを読み込み中…", "파일을 읽는 중…", "Leyendo archivos…", "Lecture des fichiers…", "Dateien werden gelesen…", "Lendo arquivos…", "Чтение файлов…", "Lettura dei file…"],
  badFileType: ["Unsupported file type.", "不支持此文件类型。", "このファイル形式は未対応です。", "지원하지 않는 파일 형식입니다.", "Tipo de archivo no compatible.", "Type de fichier non pris en charge.", "Nicht unterstützter Dateityp.", "Tipo de arquivo não compatível.", "Неподдерживаемый тип файла.", "Tipo di file non supportato."],
  needsTwoPdfs: ["Select at least two PDFs.", "请选择至少两个 PDF。", "PDF を 2 件以上選択してください。", "PDF를 두 개 이상 선택하세요.", "Selecciona al menos dos PDF.", "Sélectionnez au moins deux PDF.", "Mindestens zwei PDFs auswählen.", "Selecione pelo menos dois PDFs.", "Выберите не менее двух PDF.", "Seleziona almeno due PDF."],
  qtyPages: ["Pages: {n}", "页数：{n}", "ページ数：{n}", "페이지 수: {n}", "Páginas: {n}", "Pages : {n}", "Seiten: {n}", "Páginas: {n}", "Страниц: {n}", "Pagine: {n}"],
  qtyFiles: ["Files: {n}", "文件数：{n}", "ファイル数：{n}", "파일 수: {n}", "Archivos: {n}", "Fichiers : {n}", "Dateien: {n}", "Arquivos: {n}", "Файлов: {n}", "File: {n}"],
  pageNumber: ["Page {n}", "第 {n} 页", "ページ {n}", "{n}페이지", "Página {n}", "Page {n}", "Seite {n}", "Página {n}", "Страница {n}", "Pagina {n}"],
  threshold: ["Page range (optional)", "页码范围（可选）", "ページ範囲（任意）", "페이지 범위 (선택)", "Intervalo de páginas (opcional)", "Plage de pages (facultatif)", "Seitenbereich (optional)", "Intervalo de páginas (opcional)", "Диапазон страниц (необязательно)", "Intervallo di pagine (facoltativo)"],
  rotate: ["Rotate clockwise", "顺时针旋转", "右に回転", "시계 방향 회전", "Girar a la derecha", "Pivoter à droite", "Im Uhrzeigersinn drehen", "Girar no sentido horário", "Повернуть по часовой стрелке", "Ruota in senso orario"],
  reset: ["Reset", "重置", "リセット", "초기화", "Restablecer", "Réinitialiser", "Zurücksetzen", "Redefinir", "Сбросить", "Ripristina"],
  defineOrder: ["Set order by page number", "按页码设定顺序", "ページ番号で順序を設定", "페이지 번호로 순서 지정", "Ordenar por número de página", "Ordonner par numéro de page", "Nach Seitennummer anordnen", "Ordenar por número de página", "Задать порядок номерами страниц", "Imposta l’ordine per numero di pagina"],
  jpeg: ["JPEG", "JPEG", "JPEG", "JPEG", "JPEG", "JPEG", "JPEG", "JPEG", "JPEG", "JPEG"],
  letter: ["US Letter", "美式 Letter", "US レター", "미국 레터", "Carta (EE. UU.)", "Lettre US", "US Letter", "Carta (EUA)", "US Letter", "Letter USA"],
} satisfies Record<string, Row>;

export type OfficeMessage = keyof typeof strings | Message;
export function officeTranslate(lang: string) {
  const index = Math.max(0, languages.indexOf(lang));
  const inherited = translate(lang);
  return (key: OfficeMessage, n?: string) => {
    const message = key in strings ? strings[key as keyof typeof strings][index] : inherited(key as Message);
    return n === undefined ? message : message.replace("{n}", () => n);
  };
}
export type T = ReturnType<typeof officeTranslate>;
