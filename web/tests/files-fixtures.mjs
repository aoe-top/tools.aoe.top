import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { zipSync, strToU8 } from 'fflate';
import { createCanvas } from '@napi-rs/canvas';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { PNG } from 'pngjs';
import QRCode from 'qrcode';

export const fixtureDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

const word = (text) => `<w:p><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;

async function createDocx() {
  const entries = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${word('AOE FILE TEST: DOCX extraction works.')}${word('Second paragraph: local processing sample.')}<w:sectPr/></w:body></w:document>`,
  };
  return zipSync(Object.fromEntries(Object.entries(entries).map(([name, data]) => [name, strToU8(data)])));
}

export async function generateFixtures() {
  await mkdir(fixtureDir, { recursive: true });
  await writeFile(path.join(fixtureDir, 'sample.csv'), 'name,quantity,active\nalpha,3,true\nbeta,7,false\n');

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Inventory');
  sheet.addRows([['name', 'quantity', 'active'], ['alpha', 3, true], ['beta', 7, false]]);
  const second = workbook.addWorksheet('Notes');
  second.addRows([['note'], ['XLSX second sheet preserved']]);
  await writeFile(path.join(fixtureDir, 'sample.xlsx'), Buffer.from(await workbook.xlsx.writeBuffer()));
  await writeFile(path.join(fixtureDir, 'sample.docx'), Buffer.from(await createDocx()));

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const label of ['PDF PAGE ONE', 'PDF PAGE TWO']) {
    const page = pdf.addPage([320, 220]);
    page.drawText(label, { x: 28, y: 170, size: 18, font, color: rgb(0.1, 0.2, 0.4) });
    page.drawRectangle({ x: 30, y: 40, width: label.endsWith('ONE') ? 100 : 180, height: 60, color: rgb(0.85, 0.35, 0.15) });
  }
  await writeFile(path.join(fixtureDir, 'sample.pdf'), await pdf.save());

  const png = new PNG({ width: 64, height: 48 });
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    const offset = (png.width * y + x) << 2;
    png.data[offset] = x < 32 ? 220 : 30;
    png.data[offset + 1] = y < 24 ? 50 : 150;
    png.data[offset + 2] = x < 32 ? 40 : 210;
    png.data[offset + 3] = 255;
  }
  await writeFile(path.join(fixtureDir, 'sample.png'), PNG.sync.write(png));

  const canvas = createCanvas(64, 48);
  const context = canvas.getContext('2d');
  context.fillStyle = '#dc3228'; context.fillRect(0, 0, 32, 48);
  context.fillStyle = '#2589d2'; context.fillRect(32, 0, 32, 48);
  context.fillStyle = '#f0c040'; context.fillRect(0, 24, 64, 24);
  await writeFile(path.join(fixtureDir, 'sample.jpg'), canvas.toBuffer('image/jpeg', 85));

  await QRCode.toFile(path.join(fixtureDir, 'sample-qr.png'), 'https://example.com/file-test', {
    width: 192, margin: 4, errorCorrectionLevel: 'H',
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateFixtures();
  process.stdout.write(`Generated fixtures in ${fixtureDir}\n`);
}
