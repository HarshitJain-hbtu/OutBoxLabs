import { apiFetch } from './client';
import { EmailListResponse, SchedulePayload } from './types';

export function fetchEmails(status: 'scheduled' | 'sent', page = 1): Promise<EmailListResponse> {
  return apiFetch<EmailListResponse>(`/api/emails?status=${status}&page=${page}&limit=25`);
}

export function searchEmails(q: string, page = 1): Promise<EmailListResponse> {
  const params = new URLSearchParams({ q, page: String(page), limit: '25' });
  return apiFetch<EmailListResponse>(`/api/emails/search?${params.toString()}`);
}

export function scheduleEmails(payload: SchedulePayload): Promise<{ count: number; batchId: string }> {
  return apiFetch<{ count: number; batchId: string }>('/api/emails/schedule', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
