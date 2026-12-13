import { EmailRow } from '../api/types';
import { formatDateTime } from '../utils/formatDate';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { EmptyState } from './ui/EmptyState';
import { Skeleton } from './ui/Skeleton';
import { Column, Table } from './ui/Table';

interface EmailTableProps {
  mode: 'scheduled' | 'sent';
  items: EmailRow[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function EmailTable({ mode, items, loading, error, onRetry }: EmailTableProps) {
  if (loading) return <Skeleton rows={5} />;

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
        <p className="text-sm text-red-700">{error}</p>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        message={
          mode === 'scheduled'
            ? 'Nothing scheduled yet. Your next campaign starts here.'
            : 'No sent emails yet.'
        }
      />
    );
  }

  const columns: Column<EmailRow>[] = [
    {
      key: 'to',
      header: 'Email',
      render: (row) => <span className="font-medium">{row.to}</span>,
    },
    {
      key: 'subject',
      header: 'Subject',
      render: (row) => <span className="text-[#6B665E]">{row.subject}</span>,
    },
    {
      key: 'time',
      header: mode === 'scheduled' ? 'Scheduled time' : 'Sent time',
      render: (row) => (
        <span className="text-[#6B665E]">
          {formatDateTime(mode === 'scheduled' ? row.scheduledAt : row.sentAt)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <Badge status={row.status} />
          {mode === 'sent' && row.previewUrl && (
            <a
              href={row.previewUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-[#2F5D50] hover:underline"
            >
              Preview
            </a>
          )}
        </div>
      ),
    },
  ];

  return <Table columns={columns} data={items} rowKey={(r) => r.id} />;
}
