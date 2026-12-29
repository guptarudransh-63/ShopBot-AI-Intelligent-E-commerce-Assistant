import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...', fullScreen = false }) {
  const inner = (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-500 dark:text-slate-400">
      <Loader2 className="h-7 w-7 animate-spin text-brand-600 dark:text-brand-400" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
  if (fullScreen) {
    return <div className="flex min-h-[60vh] items-center justify-center">{inner}</div>;
  }
  return inner;
}
