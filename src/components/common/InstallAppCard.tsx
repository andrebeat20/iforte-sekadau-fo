import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Download, Share, Smartphone } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';

interface InstallAppCardProps {
  compact?: boolean;
}

export const InstallAppCard: React.FC<InstallAppCardProps> = ({ compact = false }) => {
  const { canPrompt, isInstalled, isIos, promptInstall } = usePwaInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  // Sudah dibuka sebagai aplikasi terpasang — sembunyikan tombol install
  if (isInstalled || justInstalled) {
    if (!compact) return null;
    return (
      <div className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 flex items-center gap-2 text-xs text-emerald-900">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <span className="font-bold">Aplikasi sudah terpasang di perangkat ini.</span>
      </div>
    );
  }

  const handleInstallClick = async () => {
    if (canPrompt) {
      const result = await promptInstall();
      if (result === 'accepted') {
        setJustInstalled(true);
      }
      return;
    }
    setShowGuide((v) => !v);
  };

  return (
    <div
      className={`rounded-lg border border-blue-200 bg-white ${
        compact ? 'p-3' : 'p-3.5 shadow-sm'
      } space-y-2`}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-md bg-[#00386B] text-white flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 text-sky-300" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#00386B] leading-tight">
              Pasang Jadi Aplikasi HP / Tablet
            </p>
            <p className="text-[11px] text-slate-600 leading-snug">
              Buka langsung dari layar utama tanpa lewat Chrome.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleInstallClick}
          className="min-h-[38px] px-3 rounded iforte-btn-primary text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation"
        >
          {canPrompt ? (
            <>
              <Download className="w-3.5 h-3.5" />
              Install
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5" />
              Cara Pasang
              {showGuide ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </>
          )}
        </button>
      </div>

      {showGuide && (
        <div className="rounded bg-blue-50/80 border border-blue-200 p-2.5 text-[11px] text-slate-700 space-y-1.5">
          {isIos ? (
            <>
              <p className="font-bold text-[#00386B] flex items-center gap-1">
                <Share className="w-3.5 h-3.5" />
                Cara pasang di iPhone / iPad (Safari):
              </p>
              <ol className="list-decimal list-inside space-y-0.5">
                <li>
                  Buka alamat ini di browser <b>Safari</b>.
                </li>
                <li>
                  Ketuk tombol <b>Bagikan (Share)</b> di bagian bawah layar.
                </li>
                <li>
                  Pilih <b>Tambah ke Layar Utama (Add to Home Screen)</b> → <b>Tambah</b>.
                </li>
              </ol>
            </>
          ) : (
            <>
              <p className="font-bold text-[#00386B]">Cara pasang di Android (Chrome) / Laptop:</p>
              <ol className="list-decimal list-inside space-y-0.5">
                <li>
                  Ketuk ikon titik tiga <b>(⋮)</b> di pojok kanan atas browser Chrome.
                </li>
                <li>
                  Pilih <b>Tambahkan ke layar utama</b> atau <b>Install aplikasi</b>.
                </li>
                <li>
                  Ketuk <b>Install</b> — ikon <b>iForte FO</b> langsung muncul di layar utama HP.
                </li>
              </ol>
            </>
          )}
        </div>
      )}
    </div>
  );
};
