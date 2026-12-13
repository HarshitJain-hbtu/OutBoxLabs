import nodemailer, { Transporter } from 'nodemailer';
import { Sender } from '@prisma/client';

const transporterCache = new Map<string, Transporter>();

export function getTransporter(sender: Sender): Transporter {
  const cached = transporterCache.get(sender.id);
  if (cached) return cached;

  const transporter = nodemailer.createTransport({
    host: sender.host,
    port: sender.port,
    secure: sender.port === 465,
    auth: {
      user: sender.user,
      pass: sender.pass,
    },
  });

  transporterCache.set(sender.id, transporter);
  return transporter;
}

export async function sendWithSender(
  sender: Sender,
  to: string,
  subject: string,
  body: string
): Promise<{ messageId: string; previewUrl: string | null }> {
  const transporter = getTransporter(sender);
  const info = await transporter.sendMail({
    from: sender.email,
    to,
    subject,
    text: body,
  });

  const preview = nodemailer.getTestMessageUrl(info);
  return {
    messageId: info.messageId,
    previewUrl: typeof preview === 'string' ? preview : null,
  };
}
