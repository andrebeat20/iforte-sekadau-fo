import React, { useEffect, useState } from 'react';
import { CheckCircle2, Crosshair, Loader2, MapPin } from 'lucide-react';
import type { LatLng } from '../../types/field';
import { formatCoords, parseLatLngInput } from '../../utils/geo';

interface CoordInputGroupProps {
  value: LatLng | null;
  onChange: (coords: LatLng | null) => void;
  onRequestMapPick: () => void;
  onRequestGps: () => Promise<LatLng | null>;
  gpsLoading?: boolean;
}

export const CoordInputGroup: React.FC<CoordInputGroupProps> = ({
  value,
  onChange,
  onRequestMapPick,
  onRequestGps,
  gpsLoading = false,
}) => {
  const [rawText, setRawText] = useState(value ? formatCoords(value.lat, value.lng) : '');
  const [parseError, setParseError] = useState<string | null>(null);

  useEffect(() => {
    if (value) {
      setRawText(formatCoords(value.lat, value.lng));
      setParseError(null);
    }
  }, [value]);

  const handleTextChange = (text: string) => {
    setRawText(text);
    if (!text.trim()) {
      onChange(null);
      setParseError(null);
      return;
    }
    const parsed = parseLatLngInput(text);
    if (parsed) {
      onChange(parsed);
      setParseError(null);
    } else {
      setParseError('Format koordinat tidak valid. Contoh: 0.016500, 110.896500');
    }
  };

  const handleGpsClick = async () => {
    const pos = await onRequestGps();
    if (pos) {
      onChange(pos);
      setRawText(formatCoords(pos.lat, pos.lng));
      setParseError(null);
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-bold text-gray-800">
        Koordinat (Lat, Lng) <span className="text-red-700">*</span>
      </label>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onRequestMapPick}
          className="min-h-[42px] px-2.5 rounded bg-white hover:bg-gray-100 text-blue-900 border border-blue-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
        >
          <MapPin className="w-4 h-4 shrink-0" />
          Tap di Peta
        </button>

        <button
          type="button"
          onClick={handleGpsClick}
          disabled={gpsLoading}
          className="min-h-[42px] px-2.5 rounded bg-white hover:bg-gray-100 text-green-800 border border-green-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation disabled:opacity-60"
        >
          {gpsLoading ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <Crosshair className="w-4 h-4 shrink-0" />
          )}
          Ambil GPS
        </button>
      </div>

      <input
        type="text"
        value={rawText}
        onChange={(e) => handleTextChange(e.target.value)}
        placeholder="0.016500, 110.896500 atau tempel link Google Maps"
        className="w-full min-h-[42px] px-2.5 rounded border border-gray-300 bg-white text-gray-900 font-mono-num text-sm focus:outline-none focus:border-blue-800"
      />

      {parseError ? (
        <p className="text-xs text-red-700 font-bold">{parseError}</p>
      ) : value ? (
        <p className="text-xs text-green-800 flex items-center gap-1 font-mono-num">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          {formatCoords(value.lat, value.lng)}
        </p>
      ) : null}
    </div>
  );
};
