import { useCallback, useEffect, useState } from 'react';
import { fetchEmails, searchEmails } from '../api/emails';
import { EmailRow } from '../api/types';

export function useEmails(tab: 'scheduled' | 'sent', searchQuery: string) {
  const [items, setItems] = useState<EmailRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const trimmed = searchQuery.trim();
        const data = trimmed ? await searchEmails(trimmed) : await fetchEmails(tab);
        setItems(data.items);
        setTotal(data.total);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load emails');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [tab, searchQuery]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  // Auto-refresh every 10s while tab is visible
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        load(true);
      }
    }, 10_000);
    return () => window.clearInterval(id);
  }, [load]);

  return { items, total, loading, error, reload: () => load(false) };
}
