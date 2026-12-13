import { Client } from '@elastic/elasticsearch';
import { env } from '../config/env';
import { logger } from './logger';

export const EMAILS_INDEX = 'emails';

let elasticInstance: Client | null | undefined;

export function getElasticClient(): Client | null {
  if (elasticInstance !== undefined) return elasticInstance;
  if (!env.ELASTIC_URL || !env.ELASTIC_API_KEY) {
    elasticInstance = null;
    return null;
  }
  elasticInstance = new Client({
    node: env.ELASTIC_URL,
    auth: { apiKey: env.ELASTIC_API_KEY },
  });
  return elasticInstance;
}

export async function ensureEmailsIndex(): Promise<void> {
  const client = getElasticClient();
  if (!client) return;

  try {
    const exists = await client.indices.exists({ index: EMAILS_INDEX });
    if (exists) return;

    await client.indices.create({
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
  } catch (err) {
    logger.warn({ err }, 'Failed to ensure Elasticsearch index; continuing without ES');
  }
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
  const client = getElasticClient();
  if (!client) return;

  await client.index({
    index: EMAILS_INDEX,
    id: doc.id,
    document: doc,
  });
}

export async function updateEmailDocStatus(
  id: string,
  fields: Partial<Pick<EmailDoc, 'status' | 'sentAt'>>
): Promise<void> {
  const client = getElasticClient();
  if (!client) return;

  try {
    await client.update({
      index: EMAILS_INDEX,
      id,
      doc: fields,
    });
  } catch (err) {
    logger.warn({ err, emailId: id }, 'Failed to update Elasticsearch email doc');
  }
}
