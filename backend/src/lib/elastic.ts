import { Client } from '@elastic/elasticsearch';
import { env } from '../config/env';
import { logger } from './logger';

export const EMAILS_INDEX = 'emails';

export const elastic = new Client({
  node: env.ELASTIC_URL,
  auth: { apiKey: env.ELASTIC_API_KEY },
});

export async function ensureEmailsIndex(): Promise<void> {
  const exists = await elastic.indices.exists({ index: EMAILS_INDEX });
  if (exists) return;

  await elastic.indices.create({
    index: EMAILS_INDEX,
    mappings: {
      properties: {
        id: { type: 'keyword' },
        to: { type: 'text', fields: { keyword: { type: 'keyword' } } },
        subject: { type: 'text' },
        body: { type: 'text' },
        status: { type: 'keyword' },
        scheduledAt: { type: 'date' },
        sentAt: { type: 'date' },
        senderId: { type: 'keyword' },
        userId: { type: 'keyword' },
      },
    },
  });

  logger.info({ index: EMAILS_INDEX }, 'Created Elasticsearch index');
}

export interface EmailDoc {
  id: string;
  to: string;
  subject: string;
  body: string;
  status: string;
  scheduledAt: string;
  sentAt: string | null;
  senderId: string;
  userId: string;
}

export async function indexEmailDoc(doc: EmailDoc): Promise<void> {
  await elastic.index({
    index: EMAILS_INDEX,
    id: doc.id,
    document: doc,
  });
}

export async function updateEmailDocStatus(
  id: string,
  fields: Partial<Pick<EmailDoc, 'status' | 'sentAt'>>
): Promise<void> {
  try {
    await elastic.update({
      index: EMAILS_INDEX,
      id,
      doc: fields,
    });
  } catch (err) {
    logger.warn({ err, emailId: id }, 'Failed to update Elasticsearch email doc');
  }
}
