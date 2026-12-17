import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  kind: 'success' | 'error' | 'info';
  message: string;
}

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.kind === 'success'
            ? CheckCircle2
            : toast.kind === 'error'
              ? AlertCircle
              : Info;
        const iconColor =
          toast.kind === 'success'
            ? 'text-[#389B75]'
            : toast.kind === 'error'
              ? 'text-[#C84655]'
              : 'text-[#8175C9]';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 rounded-2xl bg-white border border-[#ECECF1] px-4 py-3.5 luxury-shadow"
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} strokeWidth={1.75} />
            <p className="text-sm text-[#252432] flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-[#777783] hover:text-[#252432] transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" strokeWidth={1.6} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
