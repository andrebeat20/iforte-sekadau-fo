import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Loader2, X } from 'lucide-react';
import type { LightboxPayload } from './PhotoPickerSection';
import { getPhotoData } from '../../services/photoStorageService';
import { downloadDataUrl } from '../../utils/photoUtils';

interface PhotoLightboxProps {
  payload: LightboxPayload | null;
  onClose: () => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({ payload, onClose }) => {
  const [index, setIndex] = useState(0);
  const [src, setSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (payload) {
      setIndex(Math.max(0, Math.min(payload.startIndex, payload.photos.length - 1)));
    }
  }, [payload]);

  const activePhoto = payload?.photos[index] || null;

  useEffect(() => {
    if (!activePhoto) {
      setSrc(null);
      return;
    }
    let alive = true;
    setLoading(true);
    getPhotoData(activePhoto.id).then((data) => {
      if (!alive) return;
      setSrc(data);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [activePhoto]);

  useEffect(() => {
    if (!payload) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') {
        setIndex((i) => (i > 0 ? i - 1 : payload.photos.length - 1));
      }
      if (e.key === 'ArrowRight') {
        setIndex((i) => (i < payload.photos.length - 1 ? i + 1 : 0));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [payload, onClose]);

  if (!payload || !activePhoto) return null;

  const label =
    payload.slotLabels?.[activePhoto.slot] || activePhoto.caption || 'Foto Dokumentasi';
  const total = payload.photos.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 flex flex-col"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      {/* Top Bar */}
      <div
        className="px-4 py-3 flex items-center justify-between gap-2 text-white bg-black/60 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="text-sm font-bold truncate">
            {label} {total > 1 ? `(${index + 1}/${total})` : ''}
          </p>
          <p className="text-[11px] text-slate-300 font-mono-num">
            {new Date(activePhoto.createdAt).toLocaleString('id-ID', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {src && (
            <button
              type="button"
              onClick={() =>
                downloadDataUrl(
                  src,
                  `iforte-fo-${activePhoto.slot}-${activePhoto.createdAt}.jpg`
                )
              }
              className="min-h-[40px] px-3 rounded bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Unduh
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="touch-target rounded bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            title="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Image Area */}
      <div className="flex-1 relative flex items-center justify-center p-4 overflow-hidden">
        {loading ? (
          <Loader2 className="w-8 h-8 animate-spin text-white" />
        ) : src ? (
          <img
            src={src}
            alt={label}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-full object-contain rounded shadow-lg select-none"
          />
        ) : (
          <p className="text-sm text-slate-300">Foto tidak ditemukan di penyimpanan perangkat ini.</p>
        )}

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIndex((i) => (i > 0 ? i - 1 : total - 1));
              }}
              className="absolute left-3 top-1/2 -translate-y-1/2 touch-target rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
              title="Foto sebelumnya"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIndex((i) => (i < total - 1 ? i + 1 : 0));
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 touch-target rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
              title="Foto berikutnya"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
