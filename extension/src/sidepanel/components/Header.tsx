import { Moon, RefreshCw, Sun } from 'lucide-react';
import type { BackendConnectionState } from '../../hooks/useBackendHealth';
import type { ThemeMode } from '../../types/learning';

export interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  backendState: BackendConnectionState;
  backendVersion?: string;
  onRecheckBackend: () => void;
}

const STATUS_BADGE_MAP: Record<
  BackendConnectionState,
  { label: string; dotClass: string; badgeClass: string }
> = {
  checking: {
    label: 'Checking API',
    dotClass: 'bg-amber-400 animate-pulse',
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300',
  },
  online: {
    label: 'API Online',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  offline: {
    label: 'API Offline',
    dotClass: 'bg-rose-500',
    badgeClass:
      'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300',
  },
};

/**
 * Top navigation header displaying LearnMate branding, backend health status, and theme switcher.
 */
export function Header({
  theme,
  onToggleTheme,
  backendState,
  backendVersion,
  onRecheckBackend,
}: HeaderProps) {
  const statusBadge = STATUS_BADGE_MAP[backendState];

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <img
            src="icons/icon-32.png"
            alt="LearnMate logo"
            className="h-7 w-7 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
          />
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              LearnMate
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              YouTube Study Companion
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRecheckBackend}
            title={
              backendVersion
                ? `Backend v${backendVersion} — click to refresh`
                : 'Click to recheck local backend health'
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-85 ${statusBadge.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusBadge.dotClass}`} />
            <span>{statusBadge.label}</span>
            <RefreshCw className="h-3 w-3 opacity-70" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </header>
  );
}
