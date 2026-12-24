import React from 'react';
import { X } from 'lucide-react';

export type SelectionDockAccent = 'blue' | 'rose' | 'amber' | 'emerald' | 'slate';
export type SelectionDockPlacement = 'admin-fixed' | 'container-absolute' | 'viewport-fixed' | 'inline';

export interface SelectionActionDockProps {
  count: number;
  label: string;
  subtitle?: string;
  accent?: SelectionDockAccent;
  placement?: SelectionDockPlacement;
  onClear?: () => void;
  clearTitle?: string;
  className?: string;
  children: React.ReactNode;
}

const ACCENT_CHIP_CLASSES: Record<SelectionDockAccent, string> = {
  blue: 'bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/70',
  rose: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70',
  amber: 'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
  slate: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-700',
};

const PLACEMENT_CLASSES: Record<SelectionDockPlacement, string> = {
  'admin-fixed':
    'fixed bottom-3 sm:bottom-5 left-3 right-3 md:left-[calc(16rem+1.25rem)] md:right-5 z-[60] flex justify-center pointer-events-none',
  'container-absolute':
    'absolute bottom-3 sm:bottom-4 left-3 right-3 z-30 flex justify-center pointer-events-none',
  'viewport-fixed':
    'fixed bottom-3 sm:bottom-5 left-3 right-3 z-[60] flex justify-center pointer-events-none',
  inline: 'w-full flex justify-start',
};

/**
 * Bilah aksi terpadu untuk item terpilih di seluruh menu konsol Kalindo Scan.
 */
export const SelectionActionDock: React.FC<SelectionActionDockProps> = ({
  count,
  label,
  subtitle,
  accent = 'blue',
  placement = 'admin-fixed',
  onClear,
  clearTitle = 'Batalkan pilihan',
  className = '',
  children,
}) => {
  if (!count || count <= 0) return null;

  const isInline = placement === 'inline';

  return (
    <div className={`${PLACEMENT_CLASSES[placement]} ${className}`}>
      <div
        role="region"
        aria-label={`${count} ${label} dipilih`}
        className={`${
          isInline ? 'w-full justify-between' : 'pointer-events-auto w-full sm:w-auto max-w-full'
        } bg-white/95 dark:bg-gray-900/95 backdrop-blur-md text-slate-900 dark:text-slate-100 border border-slate-200/90 dark:border-gray-700/90 rounded-xl shadow-[0_8px_24px_-4px_rgba(15,23,42,0.12)] dark:shadow-[0_12px_28px_-4px_rgba(0,0,0,0.48)] px-3 py-2.5 flex flex-wrap items-center gap-2.5`}
      >
        {/* Selection count + context */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className={`h-9 min-w-[2.25rem] px-2.5 rounded-lg border flex items-center justify-center text-xs sm:text-sm font-semibold tabular-nums ${ACCENT_CHIP_CLASSES[accent]}`}
          >
            {count}
          </div>
          <div className="flex flex-col">
            <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-tight tabular-nums whitespace-nowrap">
              {count} {label} dipilih
            </span>
            {subtitle && (
              <span className="text-[11px] text-slate-500 dark:text-gray-400 leading-tight whitespace-nowrap">
                {subtitle}
              </span>
            )}
          </div>
          {onClear && !isInline && (
            <button
              type="button"
              onClick={onClear}
              title={clearTitle}
              aria-label={clearTitle}
              className="sm:hidden ml-1 h-8 w-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-800 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={15} strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="hidden sm:block h-6 w-px bg-slate-200 dark:bg-gray-700/80 shrink-0" />

        {/* Action controls */}
        <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial min-w-0">
          {children}
        </div>

        {onClear && (
          <button
            type="button"
            onClick={onClear}
            title={clearTitle}
            aria-label={clearTitle}
            className={`${
              isInline ? 'flex' : 'hidden sm:flex'
            } h-9 px-2.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-800 items-center justify-center gap-1 text-xs font-medium transition-colors cursor-pointer shrink-0`}
          >
            <X size={14} strokeWidth={1.75} />
            <span className="hidden md:inline">Batal</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default SelectionActionDock;
