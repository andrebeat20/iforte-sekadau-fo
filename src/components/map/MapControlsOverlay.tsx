import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  Crosshair,
  Layers,
  Loader2,
  Map as MapIcon,
  Mountain,
  Route,
  Ruler,
  Satellite,
  Save,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { MapLayerFilter, MapPickTarget, MapTypeMode } from '../../types/field';
import { formatDistance } from '../../utils/geo';

const MAP_FILTER_OPTIONS: Array<{ id: MapLayerFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'site', label: 'Site' },
  { id: 'jb', label: 'JB' },
  { id: 'marker', label: 'Mark' },
  { id: 'site_jb', label: 'Site + JB' },
];

interface MapControlsOverlayProps {
  mapType: MapTypeMode;
  onChangeMapType: (mode: MapTypeMode) => void;
  mapFilter: MapLayerFilter;
  onChangeMapFilter: (filter: MapLayerFilter) => void;
  gpsLoading: boolean;
  onLocateGps: () => void;
  pickTarget: MapPickTarget | null;
  onCancelPick: () => void;
  measureMode: boolean;
  onToggleMeasureMode: () => void;
  measurePointCount: number;
  measureDistanceMeters: number;
  measureSnapped: boolean;
  measureBusy: boolean;
  onMeasureUndo: () => void;
  onMeasureClear: () => void;
  onMeasureSnapToRoad: () => void;
  onMeasureSaveRoute: () => void;
  showSavedRoutes: boolean;
  savedRoutesCount: number;
  onToggleSavedRoutes: () => void;
  isDesktop: boolean;
  mobileSheetOpen: boolean;
}

export const MapControlsOverlay: React.FC<MapControlsOverlayProps> = React.memo(
  ({
    mapType,
    onChangeMapType,
    mapFilter,
    onChangeMapFilter,
    gpsLoading,
    onLocateGps,
    pickTarget,
    onCancelPick,
    measureMode,
    onToggleMeasureMode,
    measurePointCount,
    measureDistanceMeters,
    measureSnapped,
    measureBusy,
    onMeasureUndo,
    onMeasureClear,
    onMeasureSnapToRoad,
    onMeasureSaveRoute,
    showSavedRoutes,
    savedRoutesCount,
    onToggleSavedRoutes,
    isDesktop,
    mobileSheetOpen,
  }) => {
    const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

    const activeFilterLabel =
      MAP_FILTER_OPTIONS.find((opt) => opt.id === mapFilter)?.label || 'Semua';

    // Posisi tombol FAB kanan agar selalu rapi di atas bottom nav
    const rightFabBottomClass = isDesktop ? 'bottom-6' : 'bottom-[82px]';
    const hideMobileFabs = !isDesktop && mobileSheetOpen;

    return (
      <>
        {/* Top-Right Map Type Switcher: Peta | Satelit | Kontur (Matching Dark Blue-Black Pill) */}
        <div
          className={`absolute z-20 flex items-center iforte-pill-dark p-1 rounded-full border border-sky-300/25 shadow-[0_6px_18px_rgba(0,20,45,0.34)] ${
            isDesktop ? 'top-3 right-3' : 'top-[70px] right-3'
          }`}
        >
          {(
            [
              { id: 'roadmap', label: 'Peta', Icon: MapIcon },
              { id: 'hybrid', label: 'Satelit', Icon: Satellite },
              { id: 'terrain', label: 'Kontur', Icon: Mountain },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = mapType === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeMapType(id)}
                className={`flex items-center gap-1 rounded-full font-bold touch-manipulation cursor-pointer transition-colors ${
                  isDesktop ? 'px-3 h-[34px] text-xs' : 'px-2.5 h-[32px] text-[11px]'
                } ${
                  active
                    ? 'bg-white text-[#00356B] shadow-xs'
                    : 'bg-transparent text-sky-100/85 hover:bg-white/10'
                }`}
                aria-pressed={active}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Map Layer Filter: Semua | Site | JB | Mark | Site + JB */}
        {isDesktop ? (
          <div className="absolute top-[58px] right-3 z-20 flex items-center iforte-pill-dark p-1 rounded-full border border-sky-300/25 shadow-[0_6px_18px_rgba(0,20,45,0.3)]">
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center bg-white/10 text-sky-200 mr-0.5"
              title="Filter Tampilan Peta"
            >
              <Layers className="w-3.5 h-3.5" />
            </span>
            {MAP_FILTER_OPTIONS.map((opt) => {
              const active = mapFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeMapFilter(opt.id)}
                  className={`px-2.5 h-[30px] rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-[#00356B] shadow-xs'
                      : 'bg-transparent text-sky-100/85 hover:bg-white/10'
                  }`}
                  aria-pressed={active}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="absolute top-[70px] left-3 z-20">
            <button
              type="button"
              onClick={() => setMobileFilterOpen((o) => !o)}
              className={`h-[40px] px-3 rounded-full border shadow-[0_6px_18px_rgba(0,20,45,0.34)] flex items-center gap-1.5 text-[11px] font-bold cursor-pointer touch-manipulation active:scale-95 transition-transform ${
                mapFilter !== 'all'
                  ? 'bg-white text-[#00356B] border-white'
                  : 'iforte-pill-dark text-white border-sky-300/25'
              }`}
              aria-expanded={mobileFilterOpen}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>{activeFilterLabel}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                  mobileFilterOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {mobileFilterOpen && (
              <div className="mt-1.5 w-40 iforte-pill-dark rounded-2xl border border-sky-300/25 shadow-[0_12px_30px_rgba(0,20,45,0.45)] p-1.5 space-y-0.5">
                {MAP_FILTER_OPTIONS.map((opt) => {
                  const active = mapFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onChangeMapFilter(opt.id);
                        setMobileFilterOpen(false);
                      }}
                      className={`w-full min-h-[38px] px-3 rounded-xl text-left text-xs font-bold flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-white text-[#00356B]'
                          : 'bg-transparent text-sky-100 hover:bg-white/10'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#005BAC]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Top-Center Contextual Banner: Pick Location Mode */}
        {pickTarget && (
          <div
            className={`absolute left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-md iforte-header-bg text-white rounded-2xl shadow-[0_10px_28px_rgba(0,40,85,0.35)] border border-white/25 px-3.5 py-2.5 flex items-center justify-between gap-2 ${
              isDesktop ? 'top-3' : 'top-[118px]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <Crosshair className="w-4 h-4 text-amber-300" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sky-200">
                  Mode Pilih Koordinat
                </p>
                <p className="text-xs sm:text-sm font-bold truncate">
                  Tap lokasi di peta untuk {pickTarget.label}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelPick}
              className="min-h-[36px] px-3 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              <X className="w-3.5 h-3.5" />
              Batal
            </button>
          </div>
        )}

        {/* Top-Center Contextual Bar: Measure Distance Tool */}
        {measureMode && !pickTarget && (
          <div
            className={`absolute left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-xl bg-white text-slate-900 rounded-2xl shadow-[0_10px_28px_rgba(15,23,42,0.22)] border border-blue-200 p-3 ${
              isDesktop ? 'top-3' : 'top-[118px]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-orange-600 text-white shadow-xs">
                  <Ruler className="w-4 h-4" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Ukur Jarak ({measurePointCount} titik)
                    </span>
                    {measureSnapped && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-[#005BAC] text-[10px] font-bold">
                        Mengikuti Jalan
                      </span>
                    )}
                  </div>
                  <p className="text-base font-extrabold font-mono-num text-slate-900 leading-tight">
                    {formatDistance(measureDistanceMeters)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleMeasureMode}
                className="min-h-[36px] px-3 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
              >
                <Check className="w-3.5 h-3.5" />
                Selesai
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onMeasureUndo}
                disabled={measurePointCount === 0 || measureBusy}
                className="min-h-[38px] px-3 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={onMeasureClear}
                disabled={measurePointCount === 0 || measureBusy}
                className="min-h-[38px] px-3 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus
              </button>
              <button
                type="button"
                onClick={onMeasureSnapToRoad}
                disabled={measurePointCount < 2 || measureBusy}
                className="min-h-[38px] px-3.5 rounded-full bg-[#005BAC] hover:bg-[#00478A] disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {measureBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Route className="w-3.5 h-3.5" />
                )}
                Ikuti Jalan
              </button>
              <button
                type="button"
                onClick={onMeasureSaveRoute}
                disabled={measurePointCount < 2 || measureBusy}
                className="min-h-[38px] px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Simpan Jalur
              </button>
            </div>
            {measurePointCount < 2 && (
              <p className="mt-2 text-[11px] text-slate-500">
                Tap minimal 2 titik di peta untuk mulai mengukur, lalu tekan <b>Ikuti Jalan</b> agar
                mengikuti lekukan jalan raya.
              </p>
            )}
          </div>
        )}

        {/* Right-side Floating Native Circular Action Buttons (FABs) */}
        <div
          className={`absolute right-3.5 ${rightFabBottomClass} z-20 flex flex-col items-end gap-2.5 gpu-fade ${
            hideMobileFabs ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {savedRoutesCount > 0 && (
            <button
              type="button"
              onClick={onToggleSavedRoutes}
              title={showSavedRoutes ? 'Sembunyikan Jalur Tersimpan' : 'Tampilkan Jalur Tersimpan'}
              className={`h-11 sm:h-11 min-w-[44px] sm:px-3.5 rounded-full border shadow-[0_6px_18px_rgba(0,20,45,0.34)] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer active:scale-95 transition-transform ${
                showSavedRoutes
                  ? 'bg-white text-[#00356B] border-white'
                  : 'iforte-pill-dark text-sky-100 border-sky-300/25 hover:brightness-110'
              }`}
            >
              <Route className="w-[18px] h-[18px]" />
              <span className="hidden sm:inline">Jalur ({savedRoutesCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMeasureMode}
            title="Alat Ukur Jarak"
            className={`h-12 sm:h-11 min-w-[48px] sm:min-w-[44px] sm:px-3.5 rounded-full border shadow-[0_6px_18px_rgba(0,20,45,0.34)] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer active:scale-95 transition-transform ${
              measureMode
                ? 'bg-orange-600 text-white border-orange-400 ring-2 ring-white'
                : 'iforte-pill-dark text-white border-sky-300/25 hover:brightness-110'
            }`}
          >
            <Ruler className="w-5 h-5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Ukur</span>
          </button>

          <button
            type="button"
            onClick={onLocateGps}
            disabled={gpsLoading}
            title="Lokasi GPS Saya"
            className="h-12 sm:h-11 min-w-[48px] sm:min-w-[44px] sm:px-3.5 rounded-full iforte-header-bg text-white ring-2 ring-sky-200/80 shadow-[0_6px_20px_rgba(0,27,56,0.5)] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer active:scale-95 transition-transform disabled:opacity-60"
          >
            {gpsLoading ? (
              <Loader2 className="w-5 h-5 sm:w-4 sm:h-4 animate-spin text-white" />
            ) : (
              <Crosshair className="w-5 h-5 sm:w-4 sm:h-4 text-white" />
            )}
            <span className="hidden sm:inline">GPS Saya</span>
          </button>
        </div>
      </>
    );
  }
);

MapControlsOverlay.displayName = 'MapControlsOverlay';
