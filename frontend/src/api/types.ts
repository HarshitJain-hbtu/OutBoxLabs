export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
}

export type EmailStatus = 'scheduled' | 'processing' | 'sent' | 'failed';

export interface EmailRow {
  id: string;
  to: string;
  subject: string;
  body: string;
  status: EmailStatus;
  scheduledAt: string;
  sentAt: string | null;
  previewUrl?: string | null;
  error?: string | null;
}

export interface EmailListResponse {
  items: EmailRow[];
  total: number;
  page: number;
  limit: number;
}

export interface SchedulePayload {
  subject: string;
  body: string;
  recipients: string[];
  startTime: string;
  delayBetweenMs: number;
  hourlyLimit: number;
}

export interface SlackStatus {
  connected: boolean;
  channel: string | null;
}
