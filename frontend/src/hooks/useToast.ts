import { useCallback, useState } from 'react';
import { ToastMessage } from '../components/ui/Toast';

export function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: 'success' | 'error', text: string) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, type, text }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  return { toasts, showToast, dismiss };
}
