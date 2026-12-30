import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertTriangle, LogOut, Trash2, X } from 'lucide-react';

export interface ConfirmOptions {
  title: string;
  message: string;
  highlight?: string;
  confirmLabel?: string;
  secondaryLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
}

export type ConfirmResult = 'confirm' | 'secondary' | 'cancel';

interface PendingConfirm {
  options: ConfirmOptions;
  resolve: (result: ConfirmResult) => void;
}

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  confirmAction: (options: ConfirmOptions) => Promise<ConfirmResult>;
}

const ConfirmDialogContext = createContext<ConfirmContextValue | null>(null);

export const ConfirmDialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const confirmAction = useCallback((options: ConfirmOptions): Promise<ConfirmResult> => {
    return new Promise((resolve) => {
      setPending({ options, resolve });
    });
  }, []);

  const confirm = useCallback(
    async (options: ConfirmOptions): Promise<boolean> => {
      const res = await confirmAction(options);
      return res === 'confirm';
    },
    [confirmAction]
  );

  const closeWith = useCallback((result: ConfirmResult) => {
    setPending((curr) => {
      if (curr) curr.resolve(result);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!pending) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWith('cancel');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pending, closeWith]);

  const tone = pending?.options.tone ?? 'danger';

  return (
    <ConfirmDialogContext.Provider value={{ confirm, confirmAction }}>
      {children}

      {pending && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/65 flex items-center justify-center p-4 gpu-fade"
          onClick={() => closeWith('cancel')}
          role="dialog"
          aria-modal="true"
          aria-labelledby="iforte-confirm-title"
        >
          <div
            className="w-full max-w-[360px] bg-white rounded-2xl border border-slate-200 shadow-[0_20px_50px_rgba(0,20,45,0.45)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Bar */}
            <div
              className={`px-4 py-3 text-white flex items-center justify-between gap-2 ${
                tone === 'danger'
                  ? 'bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#DC2626]'
                  : tone === 'warning'
                  ? 'bg-gradient-to-r from-[#92400E] to-[#D97706]'
                  : 'iforte-header-bg'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  {tone === 'danger' ? (
                    <Trash2 className="w-4 h-4 text-white" />
                  ) : tone === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-white" />
                  ) : (
                    <LogOut className="w-4 h-4 text-white" />
                  )}
                </span>
                <h3 id="iforte-confirm-title" className="text-sm font-extrabold truncate">
                  {pending.options.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => closeWith('cancel')}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 space-y-3">
              {pending.options.highlight && (
                <div
                  className={`rounded-xl px-3 py-2 border text-xs font-extrabold break-words ${
                    tone === 'danger'
                      ? 'bg-red-50 border-red-200 text-red-900'
                      : tone === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : 'bg-blue-50 border-blue-200 text-[#00386B]'
                  }`}
                >
                  {pending.options.highlight}
                </div>
              )}

              <p className="text-xs text-slate-600 leading-relaxed">{pending.options.message}</p>

              {/* Actions */}
              {pending.options.secondaryLabel ? (
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => closeWith('confirm')}
                    className={`w-full min-h-[44px] px-3 rounded-xl text-xs font-bold text-white shadow-xs cursor-pointer active:scale-[0.99] transition-transform touch-manipulation ${
                      tone === 'danger'
                        ? 'bg-red-600 hover:bg-red-700'
                        : tone === 'warning'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'iforte-btn-primary'
                    }`}
                  >
                    {pending.options.confirmLabel || 'Ya, Hapus'}
                  </button>
                  <button
                    type="button"
                    onClick={() => closeWith('secondary')}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-[#00478A] text-xs font-bold cursor-pointer active:scale-[0.99] transition-transform touch-manipulation"
                  >
                    {pending.options.secondaryLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => closeWith('cancel')}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer touch-manipulation"
                  >
                    {pending.options.cancelLabel || 'Batal'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => closeWith('cancel')}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer active:scale-[0.99] transition-transform touch-manipulation"
                  >
                    {pending.options.cancelLabel || 'Batal'}
                  </button>
                  <button
                    type="button"
                    onClick={() => closeWith('confirm')}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-bold text-white shadow-xs cursor-pointer active:scale-[0.99] transition-transform touch-manipulation ${
                      tone === 'danger'
                        ? 'bg-red-600 hover:bg-red-700'
                        : tone === 'warning'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'iforte-btn-primary'
                    }`}
                  >
                    {pending.options.confirmLabel || 'Ya, Hapus'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </ConfirmDialogContext.Provider>
  );
};

export function useConfirm() {
  const ctx = useContext(ConfirmDialogContext);
  if (!ctx) {
    throw new Error('useConfirm must be used inside ConfirmDialogProvider');
  }
  return ctx;
}
