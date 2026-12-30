import React, { useEffect, useState } from 'react';
import { Camera, Image as ImageIcon, Loader2, Trash2, ZoomIn } from 'lucide-react';
import type { PhotoRef } from '../../types/field';
import {
  deletePhotoData,
  getPhotoData,
  savePhotoData,
} from '../../services/photoStorageService';
import { compressImageFile } from '../../utils/photoUtils';
import { generateId } from '../../utils/geo';

export interface PhotoSlotDef {
  id: string;
  label: string;
  hint?: string;
}

export interface LightboxPayload {
  photos: PhotoRef[];
  startIndex: number;
  slotLabels?: Record<string, string>;
}

interface PhotoThumbProps {
  photo: PhotoRef;
  slotLabel?: string;
  onOpen: () => void;
  onDelete?: () => void;
  compact?: boolean;
}

export const PhotoThumb: React.FC<PhotoThumbProps> = React.memo(
  ({ photo, slotLabel, onOpen, onDelete, compact = false }) => {
    const [src, setSrc] = useState<string | null>(null);
    const [missing, setMissing] = useState(false);

    useEffect(() => {
      let alive = true;
      getPhotoData(photo.id).then((data) => {
        if (!alive) return;
        if (data) setSrc(data);
        else setMissing(true);
      });
      return () => {
        alive = false;
      };
    }, [photo.id]);

    return (
      <div
        className={`relative group rounded border border-blue-200 bg-slate-100 overflow-hidden shrink-0 ${
          compact ? 'w-16 h-16' : 'w-20 h-20'
        }`}
      >
        <button
          type="button"
          onClick={onOpen}
          className="w-full h-full block cursor-pointer relative"
          title={slotLabel || photo.caption || 'Lihat foto'}
        >
          {src ? (
            <img
              src={src}
              alt={photo.caption || slotLabel || 'Foto lapangan'}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          ) : missing ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-1">
              <ImageIcon className="w-4 h-4" />
              <span className="text-[9px] mt-0.5">Kosong</span>
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
          )}

          {src && (
            <span className="absolute bottom-1 right-1 w-5 h-5 rounded bg-black/55 text-white flex items-center justify-center opacity-85">
              <ZoomIn className="w-3 h-3" />
            </span>
          )}
        </button>

        {slotLabel && !compact && (
          <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] font-bold px-1 py-0.5 truncate pointer-events-none">
            {slotLabel}
          </span>
        )}

        {onDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Hapus foto"
            className="absolute top-1 right-1 w-6 h-6 rounded bg-red-600/90 hover:bg-red-700 text-white flex items-center justify-center shadow cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  }
);
PhotoThumb.displayName = 'PhotoThumb';

interface PhotoPickerSectionProps {
  title?: string;
  slots: PhotoSlotDef[];
  photos: PhotoRef[];
  onChange: (nextPhotos: PhotoRef[]) => void;
  onPreview: (payload: LightboxPayload) => void;
}

export const PhotoPickerSection: React.FC<PhotoPickerSectionProps> = ({
  title = 'Dokumentasi Foto (Opsional)',
  slots,
  photos,
  onChange,
  onPreview,
}) => {
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const slotLabelsMap: Record<string, string> = {};
  for (const s of slots) slotLabelsMap[s.id] = s.label;

  const handleFilesSelected = async (slotId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingSlot(slotId);
    setUploadErr(null);

    try {
      const added: PhotoRef[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const compressed = await compressImageFile(file);
        const photoId = generateId('img');
        await savePhotoData(photoId, compressed.dataUrl);
        added.push({
          id: photoId,
          slot: slotId,
          caption: slotLabelsMap[slotId],
          createdAt: Date.now(),
        });
      }
      if (added.length > 0) {
        onChange([...photos, ...added]);
      }
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleDeletePhoto = (photoId: string) => {
    void deletePhotoData(photoId);
    onChange(photos.filter((p) => p.id !== photoId));
  };

  return (
    <div className="rounded-md border border-blue-200 bg-[#F8FBFF] p-2.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#00386B] flex items-center gap-1.5">
          <Camera className="w-4 h-4 text-[#005BAC]" />
          {title}
        </span>
        {photos.length > 0 && (
          <span className="text-[11px] font-bold text-[#005BAC] font-mono-num">
            {photos.length} foto
          </span>
        )}
      </div>

      {uploadErr && (
        <p className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1">
          {uploadErr}
        </p>
      )}

      <div className="space-y-2">
        {slots.map((slot) => {
          const slotPhotos = photos.filter((p) => p.slot === slot.id);
          const isBusy = uploadingSlot === slot.id;
          return (
            <div
              key={slot.id}
              className="rounded border border-blue-100 bg-white p-2 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800">{slot.label}</p>
                  {slot.hint && (
                    <p className="text-[10px] text-slate-500 leading-tight">{slot.hint}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <label
                    title="Langsung buka kamera belakang HP"
                    className="min-h-[36px] px-2.5 rounded-lg iforte-btn-primary text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer touch-manipulation active:scale-95 transition-transform"
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    <span>{slotPhotos.length > 0 ? '+ Kamera' : 'Kamera'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      disabled={isBusy}
                      onChange={(e) => {
                        void handleFilesSelected(slot.id, e.target.files);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>

                  <label
                    title="Pilih foto dari galeri perangkat"
                    className="min-h-[36px] px-2 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#00478A] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer touch-manipulation active:scale-95 transition-transform"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Galeri</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={isBusy}
                      onChange={(e) => {
                        void handleFilesSelected(slot.id, e.target.files);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {slotPhotos.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-0.5">
                  {slotPhotos.map((ph) => {
                    const globalIdx = photos.findIndex((item) => item.id === ph.id);
                    return (
                      <PhotoThumb
                        key={ph.id}
                        photo={ph}
                        onOpen={() =>
                          onPreview({
                            photos,
                            startIndex: Math.max(0, globalIdx),
                            slotLabels: slotLabelsMap,
                          })
                        }
                        onDelete={() => handleDeletePhoto(ph.id)}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface PhotoGalleryStripProps {
  photos?: PhotoRef[];
  slots: PhotoSlotDef[];
  onPreview: (payload: LightboxPayload) => void;
  compact?: boolean;
}

export const PhotoGalleryStrip: React.FC<PhotoGalleryStripProps> = React.memo(
  ({ photos, slots, onPreview, compact = false }) => {
    if (!photos || photos.length === 0) return null;

    const slotLabelsMap: Record<string, string> = {};
    for (const s of slots) slotLabelsMap[s.id] = s.label;

    return (
      <div className="flex gap-2 overflow-x-auto py-1">
        {photos.map((ph, idx) => (
          <PhotoThumb
            key={ph.id}
            photo={ph}
            slotLabel={slotLabelsMap[ph.slot] || ph.caption}
            compact={compact}
            onOpen={() =>
              onPreview({
                photos,
                startIndex: idx,
                slotLabels: slotLabelsMap,
              })
            }
          />
        ))}
      </div>
    );
  }
);
PhotoGalleryStrip.displayName = 'PhotoGalleryStrip';
