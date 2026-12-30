import React, { useState } from 'react';
import { Route, X } from 'lucide-react';
import { formatDistance } from '../../utils/geo';

interface SaveRouteModalProps {
  open: boolean;
  distanceMeters: number;
  pointCount: number;
  isSnappedToRoad: boolean;
  onClose: () => void;
  onConfirm: (name: string, notes: string) => void;
}

export const SaveRouteModal: React.FC<SaveRouteModalProps> = ({
  open,
  distanceMeters,
  pointCount,
  isSnappedToRoad,
  onClose,
  onConfirm,
}) => {
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = name.trim() || `Jalur Koridor (${formatDistance(distanceMeters)})`;
    onConfirm(finalName, notes.trim());
    setName('');
    setNotes('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-300 shadow-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Route className="w-5 h-5 text-indigo-600" />
            <h3 className="text-sm font-extrabold text-slate-900">Simpan Jalur Fiber</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-bold text-indigo-900">
              {pointCount} titik · {isSnappedToRoad ? 'Mengikuti Jalan Raya' : 'Garis Manual'}
            </span>
            <span className="font-extrabold font-mono-num text-indigo-800">
              {formatDistance(distanceMeters)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Nama Jalur
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Backbone Sanggau - Sekadau"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Kapasitas kabel, sisi jalan, dll..."
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
            >
              Simpan Jalur
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
