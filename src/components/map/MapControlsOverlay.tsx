import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  Crosshair,
  Filter,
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

    // Keep right-side floating buttons cleanly visible above mobile nav bar
    const rightFabBottomClass = isDesktop
      ? 'bottom-6'
      : mobileSheetOpen
      ? 'bottom-[54vh]'
      : 'bottom-[82px]';

    return (
      <>
        {/* Top-Right Map Type Switcher: Peta | Satelit | Kontur */}
        <div
          className={`absolute z-20 flex bg-white rounded-md border border-[#005BAC]/40 shadow-md overflow-hidden ${
            isDesktop ? 'top-3 right-3' : 'top-[58px] right-2.5'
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
                className={`flex items-center gap-1 font-bold touch-manipulation cursor-pointer ${
                  isDesktop ? 'px-3 min-h-[42px] text-xs' : 'px-2.5 min-h-[38px] text-[11px]'
                } ${
                  active
                    ? 'bg-[#005BAC] text-white'
                    : 'bg-white text-slate-800 hover:bg-blue-50'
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
          <div className="absolute top-[62px] right-3 z-20 flex items-center bg-white rounded-md border border-[#005BAC]/40 shadow-md overflow-hidden">
            <span
              className="px-2 min-h-[36px] flex items-center justify-center bg-blue-50 text-[#005BAC] border-r border-blue-200"
              title="Filter Tampilan Peta"
            >
              <Filter className="w-3.5 h-3.5" />
            </span>
            {MAP_FILTER_OPTIONS.map((opt) => {
              const active = mapFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeMapFilter(opt.id)}
                  className={`px-2.5 min-h-[36px] text-[11px] font-bold cursor-pointer border-r last:border-r-0 border-blue-100 ${
                    active
                      ? 'bg-[#005BAC] text-white'
                      : 'bg-white text-slate-700 hover:bg-blue-50'
                  }`}
                  aria-pressed={active}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="absolute top-[58px] left-2.5 z-20">
            <button
              type="button"
              onClick={() => setMobileFilterOpen((o) => !o)}
              className={`min-h-[38px] px-2.5 rounded-md border shadow-md flex items-center gap-1 text-[11px] font-bold cursor-pointer touch-manipulation ${
                mapFilter !== 'all'
                  ? 'bg-[#005BAC] text-white border-[#00478A]'
                  : 'bg-white text-slate-800 border-[#005BAC]/40'
              }`}
              aria-expanded={mobileFilterOpen}
            >
              <Filter className="w-3.5 h-3.5 shrink-0" />
              <span>{activeFilterLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            </button>

            {mobileFilterOpen && (
              <div className="mt-1.5 w-36 bg-white rounded-md border border-[#005BAC]/40 shadow-lg overflow-hidden">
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
                      className={`w-full min-h-[40px] px-3 text-left text-xs font-bold flex items-center justify-between border-b last:border-b-0 border-slate-100 cursor-pointer ${
                        active
                          ? 'bg-[#EFF6FF] text-[#005BAC]'
                          : 'bg-white text-slate-800 hover:bg-slate-50'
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
            className={`absolute left-1/2 -translate-x-1/2 z-30 w-[calc(100%-20px)] max-w-md bg-[#005BAC] text-white rounded-md shadow-lg border-2 border-white px-3 py-2 flex items-center justify-between gap-2 ${
              isDesktop ? 'top-3' : 'top-[104px]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Crosshair className="w-5 h-5 shrink-0 text-amber-300" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-sky-100">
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
              className="touch-target px-2.5 rounded bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
              Batal
            </button>
          </div>
        )}

        {/* Top-Center Contextual Bar: Measure Distance Tool */}
        {measureMode && !pickTarget && (
          <div
            className={`absolute left-1/2 -translate-x-1/2 z-30 w-[calc(100%-20px)] max-w-xl bg-white text-slate-900 rounded-md shadow-lg border-2 border-[#005BAC] p-2.5 ${
              isDesktop ? 'top-3' : 'top-[104px]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-orange-600 text-white">
                  <Ruler className="w-4 h-4" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold uppercase text-slate-600">
                      Ukur Jarak ({measurePointCount} titik)
                    </span>
                    {measureSnapped && (
                      <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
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
                className="touch-target px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Selesai
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onMeasureUndo}
                disabled={measurePointCount === 0 || measureBusy}
                className="min-h-[40px] px-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={onMeasureClear}
                disabled={measurePointCount === 0 || measureBusy}
                className="min-h-[40px] px-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus
              </button>
              <button
                type="button"
                onClick={onMeasureSnapToRoad}
                disabled={measurePointCount < 2 || measureBusy}
                className="min-h-[40px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
                className="min-h-[40px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Simpan Jalur
              </button>
            </div>
            {measurePointCount < 2 && (
              <p className="mt-1.5 text-[11px] text-slate-600">
                Tap minimal 2 titik di peta untuk mulai mengukur, lalu tekan <b>Ikuti Jalan</b> agar
                mengikuti lekukan jalan raya.
              </p>
            )}
          </div>
        )}

        {/* Right-side Floating Field Action Buttons */}
        <div
          className={`absolute right-3 ${rightFabBottomClass} z-20 flex flex-col gap-1.5`}
        >
          {savedRoutesCount > 0 && (
            <button
              type="button"
              onClick={onToggleSavedRoutes}
              title={showSavedRoutes ? 'Sembunyikan Jalur Tersimpan' : 'Tampilkan Jalur Tersimpan'}
              className={`touch-target px-3 rounded border shadow flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer ${
                showSavedRoutes
                  ? 'bg-blue-900 text-white border-blue-950'
                  : 'bg-white text-gray-800 border-gray-400'
              }`}
            >
              <Route className="w-4 h-4" />
              <span className="hidden sm:inline">Jalur ({savedRoutesCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMeasureMode}
            title="Alat Ukur Jarak"
            className={`touch-target px-3 rounded border shadow flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer ${
              measureMode
                ? 'bg-orange-700 text-white border-orange-800'
                : 'bg-white text-gray-800 border-gray-400 hover:bg-gray-100'
            }`}
          >
            <Ruler className="w-4 h-4" />
            <span className="hidden sm:inline">Ukur</span>
          </button>

          <button
            type="button"
            onClick={onLocateGps}
            disabled={gpsLoading}
            title="Lokasi GPS Saya"
            className="touch-target px-3 rounded bg-white hover:bg-gray-100 text-gray-900 border border-gray-400 shadow flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {gpsLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-blue-800" />
            ) : (
              <Crosshair className="w-4 h-4 text-blue-800" />
            )}
            <span className="hidden sm:inline">GPS Saya</span>
          </button>
        </div>
      </>
    );
  }
);

MapControlsOverlay.displayName = 'MapControlsOverlay';
