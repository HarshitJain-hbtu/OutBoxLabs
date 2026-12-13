import { useState } from 'react';
import { API_URL } from '../api/client';
import { User } from '../api/types';
import { ComposeModal } from '../components/ComposeModal';
import { EmailTable } from '../components/EmailTable';
import { Header } from '../components/Header';
import { SearchBar } from '../components/SearchBar';
import { SlackControl } from '../components/SlackControl';
import { Button } from '../components/ui/Button';
import { Tabs } from '../components/ui/Tabs';
import { Toast } from '../components/ui/Toast';
import { useEmails } from '../hooks/useEmails';
import { useToast } from '../hooks/useToast';

interface DashboardProps {
  user: User;
  onLogout: () => void;
}

export function Dashboard({ user, onLogout }: DashboardProps) {
  const [tab, setTab] = useState<'scheduled' | 'sent'>('scheduled');
  const [searchQuery, setSearchQuery] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);

  const { items, loading, error, reload } = useEmails(tab, searchQuery);
  const { toasts, showToast, dismiss } = useToast();

  return (
    <div className="min-h-screen bg-[#FAF8F4]">
      <Header user={user} onLogout={onLogout} />

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-serif-display text-2xl font-semibold text-[#1F1D1A]">
              Email Campaigns
            </h1>
            <p className="mt-0.5 text-sm text-[#6B665E]">
              Schedule, track, and search your outgoing email jobs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SlackControl onToast={showToast} />
            <a
              href={`${API_URL}/admin/queues`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-[#2F5D50] hover:underline"
            >
              Queue dashboard
            </a>
            <Button onClick={() => setComposeOpen(true)}>Compose new email</Button>
          </div>
        </div>

        <div className="rounded-[10px] border border-[#E6E1D8] bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-[#E6E1D8] px-6 pt-4 pb-3 sm:flex-row sm:items-center">
            <Tabs
              items={[
                { id: 'scheduled', label: 'Scheduled' },
                { id: 'sent', label: 'Sent' },
              ]}
              active={tab}
              onChange={setTab}
            />
            <SearchBar value={searchQuery} onChange={setSearchQuery} />
          </div>

          <EmailTable
            mode={tab}
            items={items}
            loading={loading}
            error={error}
            onRetry={reload}
          />
        </div>
      </main>

      <ComposeModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        onSuccess={(count) => {
          showToast('success', `Scheduled ${count} emails`);
          reload();
        }}
        onError={(msg) => showToast('error', msg)}
      />

      <Toast toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
