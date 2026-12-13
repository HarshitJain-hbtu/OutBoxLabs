function resolveApiUrl(): string {
  const configured = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
  if (configured) {
    if (typeof window !== 'undefined') {
      const pageHost = window.location.hostname;
      const isLocalPage = pageHost === 'localhost' || pageHost === '127.0.0.1';
      try {
        const apiHost = new URL(configured).hostname;
        const isLocalApi = apiHost === 'localhost' || apiHost === '127.0.0.1';
        // Guard against a localhost VITE_API_URL accidentally baked into a deployed build.
        if (!isLocalPage && isLocalApi) {
          return '';
        }
      } catch {
        // Non-absolute path like "/api" is fine as-is.
      }
    }
    return configured;
  }

  // Only default to localhost:4000 when running the local Vite dev server in a browser.
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
    window.location.port !== '4000'
  ) {
    return 'http://localhost:4000';
  }
  return '';
}

export const API_URL = resolveApiUrl();

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      // ignore non-JSON error
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}
