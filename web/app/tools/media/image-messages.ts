import { translate, type Message } from "./i18n";

type Row = readonly [string, string, string, string, string, string, string, string, string, string];

const labels = {
  drop: ["Drop images here", "将图片拖放到这里", "画像をここにドロップ", "여기에 이미지 놓기", "Suelta las imágenes aquí", "Déposez les images ici", "Bilder hier ablegen", "Solte as imagens aqui", "Перетащите изображения сюда", "Trascina qui le immagini"],
  choose: ["Choose images", "选择图片", "画像を選択", "이미지 선택", "Elegir imágenes", "Choisir des images", "Bilder auswählen", "Escolher imagens", "Выбрать изображения", "Scegli immagini"],
  supported: ["JPG, PNG and WebP", "支持 JPG、PNG 和 WebP", "JPG、PNG、WebP に対応", "JPG, PNG, WebP 지원", "JPG, PNG y WebP", "JPG, PNG et WebP", "JPG, PNG und WebP", "JPG, PNG e WebP", "JPG, PNG и WebP", "JPG, PNG e WebP"],
  local: ["Processed on this device", "在本机处理", "この端末で処理", "이 기기에서 처리", "Procesamiento en este dispositivo", "Traitement sur cet appareil", "Verarbeitung auf diesem Gerät", "Processamento neste dispositivo", "Обработка на этом устройстве", "Elaborazione su questo dispositivo"],
  preview: ["Preview", "图片预览", "プレビュー", "미리보기", "Vista previa", "Aperçu", "Vorschau", "Prévia", "Предпросмотр", "Anteprima"],
  settings: ["Output settings", "输出设置", "出力設定", "출력 설정", "Ajustes de salida", "Paramètres de sortie", "Ausgabeeinstellungen", "Configurações de saída", "Настройки вывода", "Impostazioni di output"],
  batch: ["Download all (ZIP)", "全部下载（ZIP）", "すべてダウンロード（ZIP）", "모두 다운로드 (ZIP)", "Descargar todo (ZIP)", "Tout télécharger (ZIP)", "Alle herunterladen (ZIP)", "Baixar todos (ZIP)", "Скачать всё (ZIP)", "Scarica tutto (ZIP)"],
  clearFiles: ["Clear files", "清空文件", "ファイルを消去", "파일 지우기", "Quitar todos los archivos", "Retirer tous les fichiers", "Alle Dateien entfernen", "Remover todos os arquivos", "Убрать все файлы", "Rimuovi tutti i file"],
  cancel: ["Cancel", "取消", "キャンセル", "취소", "Cancelar", "Annuler", "Abbrechen", "Cancelar", "Отмена", "Annulla"],
  canceled: ["Processing canceled.", "已取消处理。", "処理をキャンセルしました。", "처리가 취소되었습니다.", "Procesamiento cancelado.", "Traitement annulé.", "Verarbeitung abgebrochen.", "Processamento cancelado.", "Обработка отменена.", "Elaborazione annullata."],
  unsupported: ["Choose a JPG, PNG or WebP image.", "请选择 JPG、PNG 或 WebP 图片。", "JPG、PNG、WebP のいずれかを選択してください。", "JPG, PNG 또는 WebP 이미지를 선택하세요.", "Elige una imagen JPG, PNG o WebP.", "Choisissez une image JPG, PNG ou WebP.", "Wählen Sie ein JPG-, PNG- oder WebP-Bild.", "Escolha uma imagem JPG, PNG ou WebP.", "Выберите изображение JPG, PNG или WebP.", "Scegli un’immagine JPG, PNG o WebP."],
  animated: ["Animated images are unsupported.", "暂不支持动画图片。", "アニメーション画像は未対応です。", "움직이는 이미지는 지원되지 않습니다.", "Las imágenes animadas no son compatibles.", "Les images animées ne sont pas prises en charge.", "Animierte Bilder werden nicht unterstützt.", "Imagens animadas não são compatíveis.", "Анимированные изображения не поддерживаются.", "Le immagini animate non sono supportate."],
  encode: ["This browser could not export the selected format.", "此浏览器无法导出所选格式。", "このブラウザーでは選択した形式で書き出せません。", "이 브라우저에서 선택한 형식으로 내보낼 수 없습니다.", "El navegador no pudo exportar el formato elegido.", "Ce navigateur ne peut pas exporter le format choisi.", "Dieser Browser konnte das gewählte Format nicht exportieren.", "Este navegador não pôde exportar o formato selecionado.", "Браузер не смог сохранить в выбранном формате.", "Il browser non può esportare nel formato scelto."],
  jpegBackground: ["JPEG fills transparent areas with white.", "JPEG 的透明区域填充为白色。", "JPEG では透明な部分が白になります。", "JPEG의 투명 영역은 흰색으로 채워집니다.", "JPEG rellena de blanco las zonas transparentes.", "Le JPEG remplit les zones transparentes en blanc.", "JPEG füllt transparente Bereiche weiß.", "JPEG preenche áreas transparentes com branco.", "В JPEG прозрачные области станут белыми.", "JPEG riempie di bianco le aree trasparenti."],
  metadata: ["Export removes source metadata.", "导出时移除原图元数据。", "書き出し時に元画像のメタデータを削除します。", "내보낼 때 원본 메타데이터가 제거됩니다.", "La exportación elimina los metadatos de origen.", "L’export supprime les métadonnées d’origine.", "Beim Export werden die ursprünglichen Metadaten entfernt.", "A exportação remove os metadados originais.", "При экспорте метаданные исходника удаляются.", "L’esportazione rimuove i metadati originali."],
  lossless: ["PNG uses lossless encoding.", "PNG 使用无损编码。", "PNG は可逆形式です。", "PNG는 무손실 형식을 사용합니다.", "PNG usa compresión sin pérdida.", "Le PNG utilise un encodage sans perte.", "PNG verwendet verlustfreie Kodierung.", "PNG usa codificação sem perdas.", "PNG использует сжатие без потерь.", "PNG usa la codifica senza perdita."],
  resizeMode: ["Resize by", "调整方式", "サイズ変更方法", "크기 조정 방식", "Redimensionar por", "Redimensionner par", "Größe ändern nach", "Redimensionar por", "Способ изменения размера", "Ridimensiona per"],
  dimensions: ["Dimensions", "宽高", "幅と高さ", "너비 및 높이", "Dimensiones", "Dimensions", "Abmessungen", "Dimensões", "Размеры", "Dimensioni"],
  percent: ["Scale (%)", "缩放（%）", "倍率（%）", "배율 (%)", "Escala (%)", "Échelle (%)", "Skalierung (%)", "Escala (%)", "Масштаб (%)", "Scala (%)"],
  rotateLeft: ["Rotate left", "向左旋转", "左に回転", "왼쪽으로 회전", "Girar a la izquierda", "Pivoter à gauche", "Nach links drehen", "Girar à esquerda", "Повернуть влево", "Ruota a sinistra"],
  rotateRight: ["Rotate right", "向右旋转", "右に回転", "오른쪽으로 회전", "Girar a la derecha", "Pivoter à droite", "Nach rechts drehen", "Girar à direita", "Повернуть вправо", "Ruota a destra"],
  resetCrop: ["Reset selection", "重置选区", "選択範囲をリセット", "선택 영역 초기화", "Restablecer selección", "Réinitialiser la sélection", "Auswahl zurücksetzen", "Redefinir seleção", "Сбросить область", "Reimposta selezione"],
  watermarkType: ["Watermark type", "水印类型", "透かしの種類", "워터마크 유형", "Tipo de marca de agua", "Type de filigrane", "Wasserzeichentyp", "Tipo de marca-d’água", "Тип водяного знака", "Tipo di filigrana"],
  watermarkImage: ["Watermark image", "水印图片", "透かし画像", "워터마크 이미지", "Imagen de la marca de agua", "Image du filigrane", "Wasserzeichenbild", "Imagem da marca-d’água", "Изображение водяного знака", "Immagine filigrana"],
  watermarkSize: ["Watermark width (%)", "水印宽度（%）", "透かしの幅（%）", "워터마크 너비 (%)", "Ancho de la marca (%)", "Largeur du filigrane (%)", "Wasserzeichenbreite (%)", "Largura da marca (%)", "Ширина водяного знака (%)", "Larghezza filigrana (%)"],
  tile: ["Tile across image", "平铺水印", "画像全体に敷き詰める", "이미지 전체에 반복", "Repetir en toda la imagen", "Répéter sur toute l’image", "Bildfläche kacheln", "Repetir em toda a imagem", "Заполнить изображение", "Ripeti su tutta l’immagine"],
  pickHint: ["Select a pixel or use the arrow keys over the image.", "点击图片中的像素，或聚焦图片后使用方向键。", "画像内のピクセルを選ぶか、フォーカスして矢印キーを使います。", "픽셀을 선택하거나 이미지에 초점을 두고 방향키를 누르세요.", "Selecciona un píxel o usa las flechas sobre la imagen.", "Sélectionnez un pixel ou utilisez les flèches sur l’image.", "Wählen Sie ein Pixel oder nutzen Sie die Pfeiltasten auf dem Bild.", "Selecione um pixel ou use as setas sobre a imagem.", "Выберите пиксель или используйте клавиши со стрелками на изображении.", "Seleziona un pixel o usa i tasti freccia sull’immagine."],
  paste: ["Paste image", "粘贴图片", "画像を貼り付け", "이미지 붙여넣기", "Pegar imagen", "Coller une image", "Bild einfügen", "Colar imagem", "Вставить изображение", "Incolla immagine"],
  pasteHint: ["Paste with Ctrl+V or ⌘V.", "可用 Ctrl+V 或 ⌘V 粘贴。", "Ctrl+V または ⌘V で貼り付けます。", "Ctrl+V 또는 ⌘V로 붙여넣으세요.", "Pega con Ctrl+V o ⌘V.", "Collez avec Ctrl+V ou ⌘V.", "Mit Strg+V oder ⌘V einfügen.", "Cole com Ctrl+V ou ⌘V.", "Вставьте с помощью Ctrl+V или ⌘V.", "Incolla con Ctrl+V o ⌘V."],
  pasteError: ["Could not read an image from the clipboard.", "无法从剪贴板读取图片。", "クリップボードから画像を読み込めませんでした。", "클립보드에서 이미지를 읽을 수 없습니다.", "No se pudo leer una imagen del portapapeles.", "Impossible de lire une image dans le presse-papiers.", "Kein Bild aus der Zwischenablage lesbar.", "Não foi possível ler uma imagem da área de transferência.", "Не удалось прочитать изображение из буфера обмена.", "Impossibile leggere un’immagine dagli appunti."],
  qrInput: ["Text or URL", "文字或网址", "テキストまたは URL", "텍스트 또는 URL", "Texto o URL", "Texte ou URL", "Text oder URL", "Texto ou URL", "Текст или URL", "Testo o URL"],
  qrColors: ["Use a dark foreground and a light background for easy scanning.", "使用深色前景和浅色背景，便于识别。", "読み取りやすいように前景を暗く、背景を明るくします。", "쉽게 인식하려면 어두운 전경과 밝은 배경을 사용하세요.", "Usa un primer plano oscuro y un fondo claro para facilitar la lectura.", "Utilisez un premier plan sombre et un fond clair pour faciliter la lecture.", "Vordergrund dunkel und Hintergrund hell wählen, damit der Code gut lesbar ist.", "Use primeiro plano escuro e fundo claro para facilitar a leitura.", "Тёмный рисунок на светлом фоне проще сканировать.", "Usa un primo piano scuro e uno sfondo chiaro per facilitare la scansione."],
  smaller: ["Smaller file", "体积更小", "ファイルが小さい", "작은 파일", "Menor tamaño", "Fichier plus léger", "Kleinere Datei", "Arquivo menor", "Меньше размер", "File più piccolo"],
  higher: ["Higher quality", "质量更高", "高画質", "높은 품질", "Mayor calidad", "Meilleure qualité", "Höhere Qualität", "Qualidade maior", "Выше качество", "Qualità superiore"],
} satisfies Record<string, Row>;

const languages = ["en", "zh", "jp", "ko", "es", "fr", "de", "pt", "ru", "it"];

export type ImageMessage = Message | keyof typeof labels;
export type ImageTranslate = (message: ImageMessage) => string;
export function imageTranslate(lang: string): ImageTranslate {
  const index = Math.max(0, languages.indexOf(lang));
  const t = translate(lang);
  return (message) => Object.hasOwn(labels, message)
    ? labels[message as keyof typeof labels][index]
    : t(message as Message);
}
