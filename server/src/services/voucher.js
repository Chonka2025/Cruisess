import path from 'node:path';
import PDFDocument from 'pdfkit';
import { config } from '../config.js';

const FONT_REGULAR = path.join(config.serverRoot, 'assets', 'fonts', 'DejaVuSans.ttf');
const FONT_BOLD = path.join(config.serverRoot, 'assets', 'fonts', 'DejaVuSans-Bold.ttf');

const money = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 2
});

function formatDate(value) {
  if (!value) return '—';
  if (typeof value === 'string') {
    const [datePart] = value.split('T');
    const [year, month, day] = datePart.split('-');
    if (year && month && day) return `${day}.${month}.${year}`;
  }
  const date = new Date(value);
  return new Intl.DateTimeFormat('ru-RU').format(date);
}

/**
 * Формирование PDF-ваучера в памяти (без сохранения на диск).
 */
export function buildVoucherPdf({
  voucher,
  order,
  user,
  cruise,
  ship,
  route,
  cabin,
  deck,
  stops = []
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 46, bottom: 46, left: 50, right: 50 },
      info: {
        Title: `Электронный ваучер ${voucher.number}`,
        Author: 'ИС «Речные круизы»'
      }
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.registerFont('regular', FONT_REGULAR);
    doc.registerFont('bold', FONT_BOLD);
    doc.font('regular');

    const left = 50;
    const right = 545;
    const width = right - left;

    // Шапка
    doc.fillColor('#1f4e79').font('bold').fontSize(10)
      .text('ИС «РЕЧНЫЕ КРУИЗЫ»', left, 46);
    doc.fillColor('#333333').font('bold').fontSize(22)
      .text('Электронный ваучер', left, 66);
    doc.font('regular').fontSize(10).fillColor('#555555')
      .text(`№ ${voucher.number} от ${formatDate(voucher.formed_at)}`, left, 98);

    doc.moveTo(left, 120).lineTo(right, 120).strokeColor('#1f4e79').lineWidth(2).stroke();

    // Пассажир
    doc.fillColor('#1f4e79').font('bold').fontSize(12).text('Пассажир', left, 136);
    doc.fillColor('#222222').font('regular').fontSize(10);
    doc.text(`ФИО: ${user.full_name}`, left, 154);
    doc.text(`E-mail: ${user.email}`, left, 170);
    doc.text(`Телефон: ${user.phone || '—'}`, left, 186);

    // Круиз
    doc.fillColor('#1f4e79').font('bold').fontSize(12).text('Круиз', 320, 136);
    doc.fillColor('#222222').font('regular').fontSize(10);
    doc.text(`Теплоход: ${ship.name} (${ship.ship_class})`, 320, 154, { width: 225 });
    doc.text(`Маршрут: ${route.name}`, 320, 186, { width: 225 });
    doc.text(`Даты: ${formatDate(cruise.departure_date)} — ${formatDate(cruise.return_date)}`, 320, 218, { width: 225 });

    // Каюта
    doc.fillColor('#1f4e79').font('bold').fontSize(12).text('Размещение', left, 236);
    doc.fillColor('#222222').font('regular').fontSize(10);
    doc.text(`Каюта № ${cabin.number}, ${cabin.category}`, left, 254);
    doc.text(`${deck.name}, ${cabin.has_balcony ? 'с балконом' : 'без балкона'}`, left, 270);
    doc.text(`Пассажиров: ${order.passengers_count}`, left, 286);

    // Стоянки
    let y = 316;
    doc.fillColor('#1f4e79').font('bold').fontSize(12).text('Маршрут и стоянки', left, y);
    y += 20;
    doc.fillColor('#eef3f8').rect(left, y, width, 18).fill();
    doc.fillColor('#1f4e79').font('bold').fontSize(9);
    doc.text('№', left + 6, y + 5);
    doc.text('Порт', left + 30, y + 5);
    doc.text('Стоянка, ч', left + 330, y + 5);
    y += 18;

    doc.font('regular').fillColor('#222222');
    stops.forEach((stop, index) => {
      if (y > 650) {
        doc.addPage();
        y = 50;
      }
      if (index % 2 === 1) {
        doc.fillColor('#f7f9fb').rect(left, y, width, 16).fill();
        doc.fillColor('#222222');
      }
      doc.fontSize(9).text(String(index + 1), left + 6, y + 4);
      doc.text(`${stop.port_name} (${stop.city})`, left + 30, y + 4, { width: 290 });
      doc.text(stop.stay_hours > 0 ? String(stop.stay_hours) : '—', left + 330, y + 4);
      y += 16;
    });

    // Стоимость
    y += 18;
    if (y > 600) {
      doc.addPage();
      y = 50;
    }
    doc.fillColor('#1f4e79').font('bold').fontSize(12).text('Стоимость заказа', left, y);
    y += 20;

    const costRows = [
      ['Каюта', order.cabin_price],
      ['Экскурсии', order.excursions_total],
      ['Дополнительные услуги', order.services_total],
      ['Обязательные сборы', order.fees_total],
      ['Скидка', -Number(order.discount_total)],
      ['Итого', order.total]
    ];

    costRows.forEach(([label, value], index) => {
      const isTotal = index === costRows.length - 1;
      if (isTotal) {
        doc.moveTo(left, y - 2).lineTo(right, y - 2).strokeColor('#1f4e79').lineWidth(1).stroke();
      }
      doc.font(isTotal ? 'bold' : 'regular').fontSize(isTotal ? 11 : 10)
        .fillColor(isTotal ? '#1f4e79' : '#222222')
        .text(label, left, y + 2);
      doc.text(money.format(Number(value)), left + 300, y + 2, { width: 195, align: 'right' });
      y += isTotal ? 22 : 17;
    });

    // Подвал
    const footerY = 760;
    doc.moveTo(left, footerY).lineTo(right, footerY).strokeColor('#cccccc').lineWidth(0.5).stroke();
    doc.font('regular').fontSize(8).fillColor('#666666').text(
      `Заказ №${order.id}. Ваучер сформирован автоматически. ` +
      'При посадке необходимо предъявить документ, удостоверяющий личность. ' +
      'Правила перевозки и возврата опубликованы на сайте.',
      left,
      footerY + 8,
      { width, align: 'left' }
    );

    doc.end();
  });
}
