import { API_URL, apiFetch } from './client';
import { User } from './types';

export function getGoogleLoginUrl(): string {
  return `${API_URL}/auth/google`;
}

export async function fetchMe(): Promise<User> {
  const data = await apiFetch<{ user: User }>('/auth/me');
  return data.user;
}

export async function logout(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' });
}
