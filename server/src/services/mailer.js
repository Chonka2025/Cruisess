import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config.js';

function base64Lines(value) {
  return Buffer.from(value, 'utf8')
    .toString('base64')
    .replace(/(.{76})/g, '$1\r\n');
}

/**
 * Учебный почтовый транспорт: письмо сохраняется в server/var/mail/*.eml.
 * В production здесь подключается SMTP/API почтового провайдера.
 */
export async function sendMail({ to, subject, text, attachments = [] }) {
  await fs.mkdir(config.mailDir, { recursive: true });

  const boundary = `rc_${crypto.randomBytes(12).toString('hex')}`;
  const lines = [
    'From: "Речные круизы" <no-reply@river-cruises.local>',
    `To: <${to}>`,
    `Subject: =?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    base64Lines(text),
    ''
  ];

  for (const attachment of attachments) {
    lines.push(
      `--${boundary}`,
      `Content-Type: ${attachment.contentType}; name="${attachment.filename}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${attachment.filename}"`,
      '',
      attachment.content.toString('base64').replace(/(.{76})/g, '$1\r\n'),
      ''
    );
  }

  lines.push(`--${boundary}--`, '');

  const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.eml`;
  const file = path.join(config.mailDir, filename);
  await fs.writeFile(file, lines.join('\r\n'), 'utf8');
  console.log(`[mail] to=${to} subject="${subject}" file=${filename}`);
  return file;
}

export async function sendPasswordResetEmail(user, token) {
  const link = `${config.clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return sendMail({
    to: user.email,
    subject: 'Восстановление пароля — Речные круизы',
    text: [
      `Здравствуйте, ${user.full_name}!`,
      '',
      'Вы запросили восстановление пароля в ИС «Речные круизы».',
      'Ссылка действует 1 час и может быть использована один раз:',
      link,
      '',
      'Если вы не запрашивали восстановление, просто проигнорируйте письмо.'
    ].join('\n')
  });
}

export async function sendVoucherEmail(user, voucher, pdfBuffer) {
  return sendMail({
    to: user.email,
    subject: `Электронный ваучер ${voucher.number} — Речные круизы`,
    text: [
      `Здравствуйте, ${user.full_name}!`,
      '',
      `Ваучер ${voucher.number} по заказу №${voucher.order_id} сформирован.`,
      'PDF-файл приложен к письму. Пожалуйста, возьмите его с собой в круиз.',
      '',
      'С уважением, ИС «Речные круизы»'
    ].join('\n'),
    attachments: [
      {
        filename: `voucher-${voucher.number}.pdf`,
        contentType: 'application/pdf',
        content: pdfBuffer
      }
    ]
  });
}
