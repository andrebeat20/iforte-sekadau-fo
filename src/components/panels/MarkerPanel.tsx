import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  Edit3,
  ExternalLink,
  MapPin,
  Plus,
  Route,
  Ruler,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CustomMarker,
  LatLng,
  MarkerCategory,
  PhotoRef,
  SavedRoute,
} from '../../types/field';
import { MARKER_CATEGORIES, MARKER_COLORS } from '../../types/field';
import { useDebounce } from '../../hooks/useDebounce';
import { formatCoords, formatDistance, generateId, googleMapsNavUrl } from '../../utils/geo';
import { CoordInputGroup } from '../common/CoordInputGroup';
import { PhotoGalleryStrip, PhotoPickerSection } from '../common/PhotoPickerSection';
import type { LightboxPayload, PhotoSlotDef } from '../common/PhotoPickerSection';
import { useConfirm } from '../common/ConfirmDialogProvider';

function getMarkerPhotoSlots(category: MarkerCategory): PhotoSlotDef[] {
  const hintMap: Record<MarkerCategory, { label: string; hint: string }> = {
    Tiang: { label: 'Foto Tiang', hint: 'Kondisi tiang, klem, & tarikan kabel' },
    'Slack / Spare Coil': {
      label: 'Foto Slack / Spare Coil',
      hint: 'Gulungan slack / figure-8 terpasang',
    },
    Crossing: { label: 'Foto Lokasi Crossing', hint: 'Tinggi kabel & area penyeberangan jalan' },
    'Rawan Putus': {
      label: 'Foto Titik Rawan Putus',
      hint: 'Pohon, galian, rawan longsor, atau kabel rendah',
    },
    ODP: { label: 'Foto ODP', hint: 'Tampak luar/dalam box ODP & port' },
    Catatan: { label: 'Foto Dokumentasi Catatan', hint: 'Dokumentasi kondisi lapangan' },
  };
  const info = hintMap[category] || hintMap.Catatan;
  return [{ id: 'marker', label: info.label, hint: info.hint }];
}

interface MarkerCardProps {
  marker: CustomMarker;
  isSelected: boolean;
  onFocus: (m: CustomMarker) => void;
  onEdit: (m: CustomMarker) => void;
  onDelete: (m: CustomMarker) => void;
  onPreviewPhotos: (payload: LightboxPayload) => void;
}

const MarkerCard = React.memo<MarkerCardProps>(
  ({ marker, isSelected, onFocus, onEdit, onDelete, onPreviewPhotos }) => (
    <div
      className={`rounded-md border p-3 bg-white shadow-xs transition-colors ${
        isSelected ? 'border-[#005BAC] ring-1 ring-blue-200' : 'border-blue-100 hover:border-blue-300'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onFocus(marker)}
          className="text-left min-w-0 flex-1 cursor-pointer"
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              style={{ backgroundColor: marker.color }}
              className="w-6 h-6 rounded-full text-white inline-flex items-center justify-center shrink-0"
            >
              <MapPin className="w-3.5 h-3.5" />
            </span>
            <h3 className="text-sm font-extrabold text-slate-900 truncate">{marker.title}</h3>
            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
              {marker.category}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-mono-num text-slate-500">
            {formatCoords(marker.lat, marker.lng)}
          </p>
          {marker.notes && (
            <p className="mt-1 text-xs text-slate-700 line-clamp-2">{marker.notes}</p>
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(marker)}
            className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer"
            title="Edit Marker"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(marker)}
            className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600 flex items-center justify-center cursor-pointer"
            title="Hapus Marker"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {marker.photos && marker.photos.length > 0 && (
        <div className="mt-2 pt-2 border-t border-slate-100">
          <PhotoGalleryStrip
            photos={marker.photos}
            slots={getMarkerPhotoSlots(marker.category)}
            onPreview={onPreviewPhotos}
            compact
          />
        </div>
      )}

      <div className="mt-2 pt-2 border-t border-slate-100 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onFocus(marker)}
          className="min-h-[38px] rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5" />
          Fokus Peta
        </button>
        <a
          href={googleMapsNavUrl(marker.lat, marker.lng)}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[38px] rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Navigasi
        </a>
      </div>
    </div>
  )
);
MarkerCard.displayName = 'MarkerCard';

interface MarkerPanelProps {
  markers: CustomMarker[];
  savedRoutes: SavedRoute[];
  selectedMarkerId: string | null;
  pickedCoords: LatLng | null;
  onConsumePickedCoords: () => void;
  onRequestMapPick: () => void;
  onRequestGps: () => Promise<LatLng | null>;
  gpsLoading: boolean;
  onSaveMarker: (marker: CustomMarker, isEdit: boolean) => void;
  onDeleteMarker: (id: string) => void;
  onFocusMarker: (marker: CustomMarker) => void;
  onStartMeasure: () => void;
  onFocusRoute: (route: SavedRoute) => void;
  onUseRouteInOtdr: (route: SavedRoute) => void;
  onDeleteRoute: (id: string) => void;
  onOpenPhotoLightbox: (payload: LightboxPayload) => void;
}

export const MarkerPanel: React.FC<MarkerPanelProps> = ({
  markers,
  savedRoutes,
  selectedMarkerId,
  pickedCoords,
  onConsumePickedCoords,
  onRequestMapPick,
  onRequestGps,
  gpsLoading,
  onSaveMarker,
  onDeleteMarker,
  onFocusMarker,
  onStartMeasure,
  onFocusRoute,
  onUseRouteInOtdr,
  onDeleteRoute,
  onOpenPhotoLightbox,
}) => {
  const { confirm } = useConfirm();
  const [subTab, setSubTab] = useState<'pins' | 'routes'>('pins');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 160);
  const [categoryFilter, setCategoryFilter] = useState<MarkerCategory | 'Semua'>('Semua');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MarkerCategory>('Tiang');
  const [color, setColor] = useState<string>(MARKER_COLORS[0].hex);
  const [notes, setNotes] = useState('');
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [markerPhotos, setMarkerPhotos] = useState<PhotoRef[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (pickedCoords && formOpen) {
      setCoords(pickedCoords);
      onConsumePickedCoords();
    }
  }, [pickedCoords, formOpen, onConsumePickedCoords]);

  const filteredMarkers = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return markers.filter((m) => {
      if (categoryFilter !== 'Semua' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.notes.toLowerCase().includes(q)
      );
    });
  }, [markers, debouncedSearch, categoryFilter]);

  const openAdd = () => {
    setEditingId(null);
    setTitle('');
    setCategory('Tiang');
    setColor(MARKER_COLORS[0].hex);
    setNotes('');
    setCoords(null);
    setMarkerPhotos([]);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (m: CustomMarker) => {
    setEditingId(m.id);
    setTitle(m.title);
    setCategory(m.category);
    setColor(m.color);
    setNotes(m.notes);
    setCoords({ lat: m.lat, lng: m.lng });
    setMarkerPhotos(m.photos || []);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Judul Marker wajib diisi.');
      return;
    }
    if (!coords) {
      setFormError('Koordinat lokasi wajib diisi.');
      return;
    }
    const existing = editingId ? markers.find((m) => m.id === editingId) : undefined;
    const now = Date.now();
    onSaveMarker(
      {
        id: editingId || generateId('mkr'),
        title: title.trim(),
        category,
        color,
        notes: notes.trim(),
        lat: coords.lat,
        lng: coords.lng,
        photos: markerPhotos.length > 0 ? markerPhotos : undefined,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      },
      Boolean(editingId)
    );
    setFormOpen(false);
  };

  if (formOpen) {
    return (
      <div className="p-3.5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setFormOpen(false)}
            className="min-h-[40px] px-2 -ml-2 rounded-lg hover:bg-slate-100 text-slate-700 font-bold text-sm flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Kembali
          </button>
          <h2 className="text-sm font-extrabold text-slate-900">
            {editingId ? 'Edit Marker Peta' : 'Tambah Marker Kustom'}
          </h2>
          <div className="w-14" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {formError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Nama / Label Pin <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Tiang Crossing Jembatan / Rawan Longsor"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Kategori Lapangan
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {MARKER_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-bold text-left cursor-pointer ${
                    category === cat
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Warna Pin
            </label>
            <div className="flex flex-wrap gap-2">
              {MARKER_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  title={c.name}
                  style={{ backgroundColor: c.hex }}
                  className={`w-10 h-10 rounded-full border-2 cursor-pointer transition-transform ${
                    color === c.hex ? 'border-slate-900 scale-110 ring-2 ring-slate-300' : 'border-white shadow'
                  }`}
                  aria-label={`Warna ${c.name}`}
                />
              ))}
            </div>
          </div>

          <CoordInputGroup
            value={coords}
            onChange={setCoords}
            onRequestMapPick={onRequestMapPick}
            onRequestGps={onRequestGps}
            gpsLoading={gpsLoading}
          />

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Catatan
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detail kondisi tiang, tinggi kabel, panjang slack, dll..."
              className="w-full p-3 rounded border border-slate-300 bg-white text-sm focus:outline-none focus:border-[#005BAC]"
            />
          </div>

          <PhotoPickerSection
            title={`Foto ${category} (Opsional)`}
            slots={getMarkerPhotoSlots(category)}
            photos={markerPhotos}
            onChange={setMarkerPhotos}
            onPreview={onOpenPhotoLightbox}
          />

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="flex-1 min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
            >
              Simpan Marker
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="p-3.5 space-y-3">
      {/* Sub-tabs: Pin Kustom | Jalur Tersimpan */}
      <div className="grid grid-cols-2 border border-blue-200 rounded-md overflow-hidden bg-white shadow-2xs">
        <button
          type="button"
          onClick={() => setSubTab('pins')}
          className={`min-h-[40px] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'pins' ? 'bg-[#005BAC] text-white' : 'text-slate-700 hover:bg-blue-50'
          }`}
        >
          <MapPin className="w-4 h-4" />
          Pin Kustom ({markers.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('routes')}
          className={`min-h-[40px] text-xs font-bold flex items-center justify-center gap-1.5 border-l border-blue-200 cursor-pointer ${
            subTab === 'routes' ? 'bg-[#005BAC] text-white' : 'text-slate-700 hover:bg-blue-50'
          }`}
        >
          <Route className="w-4 h-4" />
          Jalur ({savedRoutes.length})
        </button>
      </div>

      {/* Quick Measure Distance Launcher */}
      <button
        type="button"
        onClick={onStartMeasure}
        className="w-full min-h-[44px] px-3 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-300 text-orange-900 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
      >
        <Ruler className="w-4 h-4 text-orange-600" />
        Buka Alat Ukur Jarak &amp; Ikuti Jalan di Peta
      </button>

      {subTab === 'routes' ? (
        savedRoutes.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center space-y-2">
            <Route className="w-8 h-8 text-indigo-500 mx-auto" />
            <h3 className="text-sm font-extrabold text-slate-900">Belum Ada Jalur Tersimpan</h3>
            <p className="text-xs text-slate-600">
              Ukur jalur kabel di peta, tekan <b>Ikuti Jalan</b>, lalu <b>Simpan Jalur</b> agar
              bisa langsung dipakai di Pelacak OTDR.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {savedRoutes.map((route) => (
              <div
                key={route.id}
                className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="text-sm font-extrabold text-slate-900 truncate">
                        {route.name}
                      </h4>
                      {route.isSnappedToRoad && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                          Jalan Raya
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-extrabold font-mono-num text-indigo-700 mt-0.5">
                      {formatDistance(route.distanceMeters)} · {route.points.length} titik
                    </p>
                    {route.notes && <p className="text-xs text-slate-600 mt-0.5">{route.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Hapus Jalur Tersimpan?',
                        highlight: route.name,
                        message: 'Jalur ukur jarak ini akan dihapus dari daftar rute tersimpan.',
                        confirmLabel: 'Ya, Hapus Jalur',
                        tone: 'danger',
                      });
                      if (ok) onDeleteRoute(route.id);
                    }}
                    className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onFocusRoute(route)}
                    className="min-h-[38px] rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Lihat di Peta
                  </button>
                  <button
                    type="button"
                    onClick={() => onUseRouteInOtdr(route)}
                    className="min-h-[38px] rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    Ukur OTDR
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari marker lapangan..."
                className="w-full min-h-[44px] pl-9 pr-8 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={openAdd}
              className="min-h-[44px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Pin
            </button>
          </div>

          {/* Category quick filter */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(['Semua', ...MARKER_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {markers.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center space-y-2.5">
              <MapPin className="w-8 h-8 text-blue-600 mx-auto" />
              <h3 className="text-sm font-extrabold text-slate-900">Belum Ada Pin Kustom</h3>
              <p className="text-xs text-slate-600">
                Tandai tiang, slack/spare coil, crossing jalan, titik rawan putus, ODP, atau catatan
                lapangan lainnya.
              </p>
              <button
                type="button"
                onClick={openAdd}
                className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Pin Pertama
              </button>
            </div>
          ) : filteredMarkers.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-6">
              Tidak ada marker yang cocok.
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredMarkers.map((m) => (
                <MarkerCard
                  key={m.id}
                  marker={m}
                  isSelected={m.id === selectedMarkerId}
                  onFocus={onFocusMarker}
                  onEdit={openEdit}
                  onDelete={async (item) => {
                    const ok = await confirm({
                      title: 'Hapus Marker Lapangan?',
                      highlight: `${item.title} (${item.category})`,
                      message: 'Pin marker beserta foto yang tersimpan pada titik ini akan dihapus.',
                      confirmLabel: 'Ya, Hapus Marker',
                      tone: 'danger',
                    });
                    if (ok) onDeleteMarker(item.id);
                  }}
                  onPreviewPhotos={onOpenPhotoLightbox}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
