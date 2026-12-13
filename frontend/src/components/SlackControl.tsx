import { useEffect, useState } from 'react';
import { disconnectSlack, fetchSlackStatus, getSlackConnectUrl } from '../api/slack';
import { SlackStatus } from '../api/types';
import { Button } from './ui/Button';

export function SlackControl({ onToast }: { onToast: (type: 'success' | 'error', text: string) => void }) {
  const [status, setStatus] = useState<SlackStatus>({ connected: false, channel: null });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchSlackStatus()
      .then(setStatus)
      .catch(() => {});
  }, []);

  const handleDisconnect = async () => {
    setBusy(true);
    try {
      await disconnectSlack();
      setStatus({ connected: false, channel: null });
      onToast('success', 'Slack disconnected');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to disconnect Slack');
    } finally {
      setBusy(false);
    }
  };

  if (status.connected) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6B665E]">
        <span>Slack connected · {status.channel}</span>
        <button
          type="button"
          onClick={handleDisconnect}
          disabled={busy}
          className="cursor-pointer font-medium text-[#2F5D50] hover:underline disabled:opacity-50"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <a href={getSlackConnectUrl()}>
      <Button variant="secondary" size="sm" type="button">
        Connect Slack
      </Button>
    </a>
  );
}
