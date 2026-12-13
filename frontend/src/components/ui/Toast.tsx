export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export function Toast({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-5 bottom-5 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-3 rounded-[8px] border px-4 py-3 text-sm shadow-sm ${
            t.type === 'success'
              ? 'border-emerald-200 bg-white text-[#1F1D1A]'
              : 'border-red-200 bg-white text-red-900'
          }`}
        >
          <span>{t.text}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="text-xs text-[#6B665E] hover:text-[#1F1D1A]"
          >
            Dismiss
          </button>
        </div>
      ))}
    </div>
  );
}
