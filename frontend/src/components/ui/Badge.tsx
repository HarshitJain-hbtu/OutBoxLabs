type BadgeVariant = 'scheduled' | 'processing' | 'sent' | 'failed';

const STYLES: Record<BadgeVariant, string> = {
  scheduled: 'bg-amber-50 text-amber-900 border-amber-200',
  processing: 'bg-amber-50 text-amber-900 border-amber-200',
  sent: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  failed: 'bg-red-50 text-red-900 border-red-200',
};

export function Badge({ status }: { status: BadgeVariant }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${STYLES[status]}`}
    >
      {status}
    </span>
  );
}
