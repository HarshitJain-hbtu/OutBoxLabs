import { API_URL, apiFetch } from './client';
import { SlackStatus } from './types';

export function getSlackConnectUrl(): string {
  return `${API_URL}/api/slack/connect`;
}

export function fetchSlackStatus(): Promise<SlackStatus> {
  return apiFetch<SlackStatus>('/api/slack/status');
}

export function disconnectSlack(): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/api/slack/disconnect', { method: 'DELETE' });
}
