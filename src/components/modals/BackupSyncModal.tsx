import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Download,
  FileJson,
  Globe,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { FieldDatabase } from '../../types/field';
import {
  exportDatabaseToJson,
  exportDatabaseToKml,
  mergeDatabases,
  parseJsonBackup,
  parseKmlBackup,
} from '../../services/backupService';
import type { FirebaseUserInfo } from '../../services/firebaseService';
import {
  isFirebaseConfigured,
  pullDatabaseFromCloud,
  pushDatabaseToCloud,
  signInWithGoogle,
  signOutFirebase,
} from '../../services/firebaseService';
import type { TeamAuthUser, TeamSyncStatus } from '../../services/teamSyncService';
import { isTeamSyncConfigured } from '../../services/teamSyncService';

interface BackupSyncModalProps {
  open: boolean;
  onClose: () => void;
  db: FieldDatabase;
  onReplaceDatabase: (next: FieldDatabase) => void;
  onClearAll: () => void;
  firebaseUser: FirebaseUserInfo | null;
  onFirebaseUserChange: (u: FirebaseUserInfo | null) => void;
  teamRoomId: string;
  teamSyncStatus: TeamSyncStatus;
  lastSyncedAt: number | null;
  onChangeTeamRoom: (newRoomId: string) => void;
  onManualTeamSync: () => Promise<void>;
  authUser: TeamAuthUser | null;
  onTeamLogout: () => Promise<void>;
}

function teamStatusBadge(status: TeamSyncStatus): { text: string; cls: string } {
  switch (status) {
    case 'live':
      return { text: 'Terhubung Real-Time', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' };
    case 'syncing':
      return { text: 'Menyinkronkan...', cls: 'bg-blue-100 text-[#00478A] border-blue-300' };
    case 'connecting':
      return { text: 'Menghubungkan...', cls: 'bg-amber-100 text-amber-900 border-amber-300' };
    case 'offline':
      return { text: 'Offline (Antre Lokal)', cls: 'bg-slate-200 text-slate-800 border-slate-300' };
    case 'error':
      return { text: 'Gagal Terhubung', cls: 'bg-red-100 text-red-800 border-red-300' };
    default:
      return { text: 'Belum Dikonfigurasi', cls: 'bg-slate-100 text-slate-700 border-slate-300' };
  }
}

export const BackupSyncModal: React.FC<BackupSyncModalProps> = ({
  open,
  onClose,
  db,
  onReplaceDatabase,
  onClearAll,
  firebaseUser,
  onFirebaseUserChange,
  teamRoomId,
  teamSyncStatus,
  lastSyncedAt,
  onChangeTeamRoom,
  onManualTeamSync,
  authUser,
  onTeamLogout,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [roomInput, setRoomInput] = useState(teamRoomId);

  if (!open) return null;

  const teamConfigured = isTeamSyncConfigured();
  const fbConfigured = isFirebaseConfigured();
  const badge = teamStatusBadge(teamSyncStatus);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);

    try {
      const text = await file.text();
      const lower = file.name.toLowerCase();
      const parsed = lower.endsWith('.kml') ? parseKmlBackup(text) : parseJsonBackup(text);

      const nextDb = importMode === 'merge' ? mergeDatabases(db, parsed) : parsed;
      onReplaceDatabase(nextDb);

      setStatusMsg({
        type: 'ok',
        text: `Berhasil impor (${importMode === 'merge' ? 'Gabung' : 'Ganti'}): ${
          parsed.sites.length
        } Site, ${parsed.jointboxes.length} JB, ${parsed.markers.length} Marker, ${
          parsed.savedRoutes.length
        } Jalur.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membaca file backup.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGoogleLogin = async () => {
    setSyncBusy(true);
    setStatusMsg(null);
    try {
      const user = await signInWithGoogle();
      onFirebaseUserChange(user);
      setStatusMsg({ type: 'ok', text: `Berhasil login sebagai ${user.email || user.displayName}.` });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal login Google.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleLogout = async () => {
    setSyncBusy(true);
    try {
      await signOutFirebase();
      onFirebaseUserChange(null);
      setStatusMsg({ type: 'ok', text: 'Berhasil keluar dari akun Google.' });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal keluar.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePushCloud = async () => {
    if (!firebaseUser) return;
    setSyncBusy(true);
    setStatusMsg(null);
    try {
      await pushDatabaseToCloud(firebaseUser.uid, db);
      setStatusMsg({
        type: 'ok',
        text: 'Data lokal berhasil diunggah ke Firestore Cloud.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal unggah ke Cloud.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePullCloud = async () => {
    if (!firebaseUser) return;
    setSyncBusy(true);
    setStatusMsg(null);
    try {
      const cloudDb = await pullDatabaseFromCloud(firebaseUser.uid);
      if (!cloudDb) {
        setStatusMsg({ type: 'err', text: 'Belum ada data tersimpan di Cloud untuk akun ini.' });
      } else {
        const merged = mergeDatabases(db, cloudDb);
        onReplaceDatabase(merged);
        setStatusMsg({
          type: 'ok',
          text: `Sinkronisasi berhasil: ${merged.sites.length} Site, ${merged.jointboxes.length} JB, ${merged.markers.length} Marker.`,
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengambil data dari Cloud.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-3">
      <div className="w-full max-w-lg max-h-[90vh] bg-white rounded-lg border border-blue-200 shadow-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 iforte-header-bg text-white flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold">Sinkronisasi Tim Real-Time &amp; Backup Data</h2>
            <p className="text-[11px] text-sky-100">
              Offline-first · Database &amp; Foto Tim Bersama · Ekspor KML/JSON
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target rounded hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto scroll-area">
          {statusMsg && (
            <div
              className={`p-3 rounded border text-xs font-bold flex items-start gap-2 ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-red-50 border-red-300 text-red-800'
              }`}
            >
              {statusMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Akun Teknisi Sedang Login + Logout */}
          {authUser && (
            <div className="rounded-md border border-blue-200 bg-white px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  Masuk sebagai ({authUser.mode === 'supabase' ? 'Akun Tim' : 'Mode Lokal'})
                </p>
                <p className="text-xs font-bold text-[#00386B] truncate">{authUser.displayName}</p>
              </div>
              <button
                type="button"
                onClick={() => void onTeamLogout()}
                className="min-h-[36px] px-2.5 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          )}

          {/* Local Data Summary */}
          <div className="rounded bg-[#F3F7FC] border border-blue-100 p-2.5 grid grid-cols-5 gap-1 text-center">
            {[
              { label: 'Site', count: db.sites.length },
              { label: 'JB', count: db.jointboxes.length },
              { label: 'Pin', count: db.markers.length },
              { label: 'Jalur', count: db.savedRoutes.length },
              { label: 'Tiket', count: db.tickets.length },
            ].map((item) => (
              <div key={item.label}>
                <p className="text-base font-bold font-mono-num text-[#00386B]">{item.count}</p>
                <p className="text-[10px] font-bold uppercase text-slate-600">{item.label}</p>
              </div>
            ))}
          </div>

          {/* 1. SHARED TEAM REAL-TIME SYNC (SUPABASE FREE — DATABASE + FOTO BERSAMA) */}
          <div className="rounded-md border border-blue-200 bg-[#F8FBFF] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-bold uppercase text-[#00386B] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#005BAC]" />
                1. Database &amp; Foto Tim Real-Time (Supabase)
              </h3>
              <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                {badge.text}
              </span>
            </div>

            {!teamConfigured ? (
              <div className="text-xs text-slate-700 space-y-1.5 bg-white rounded border border-blue-100 p-2.5">
                <p className="font-bold text-[#00386B]">
                  Mode Tim Real-Time + Foto Bersama (100% Gratis, Tanpa Kartu Kredit)
                </p>
                <p className="leading-relaxed">
                  Untuk menyinkronkan Site, Port ODP, Jointbox, Core, Tiket CIR, dan semua foto
                  secara otomatis antar HP tim, isi <code className="font-mono text-[11px] font-bold">VITE_SUPABASE_URL</code>{' '}
                  dan <code className="font-mono text-[11px] font-bold">VITE_SUPABASE_ANON_KEY</code>{' '}
                  di file <code className="font-mono text-[11px] font-bold">.env</code> (atau
                  Environment Variables Vercel/Netlify), lalu jalankan{' '}
                  <code className="font-mono text-[11px] font-bold">supabase/setup.sql</code>.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-end gap-1.5">
                  <div className="flex-1">
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      Kode Ruang Tim (harus sama di semua HP tim)
                    </label>
                    <input
                      type="text"
                      value={roomInput}
                      onChange={(e) => setRoomInput(e.target.value)}
                      placeholder="iforte-sekadau-tim"
                      className="w-full min-h-[38px] px-2.5 rounded border border-blue-300 bg-white font-mono-num text-xs font-bold text-[#00386B]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeTeamRoom(roomInput)}
                    disabled={!roomInput.trim() || roomInput.trim() === teamRoomId}
                    className="min-h-[38px] px-3 rounded border border-[#005BAC] bg-white hover:bg-blue-50 disabled:opacity-40 text-[#005BAC] text-xs font-bold cursor-pointer"
                  >
                    Pakai
                  </button>
                </div>

                {lastSyncedAt && (
                  <p className="text-[11px] text-slate-600 font-mono-num">
                    Sinkron terakhir:{' '}
                    {new Date(lastSyncedAt).toLocaleString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void onManualTeamSync()}
                  disabled={teamSyncStatus === 'syncing'}
                  className="w-full min-h-[42px] rounded iforte-btn-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${teamSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  />
                  Sinkronkan Data &amp; Foto Tim Sekarang
                </button>
              </div>
            )}
          </div>

          {/* 2. Export Section */}
          <div className="space-y-2 pt-1 border-t border-slate-200">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              2. Ekspor Data (Backup &amp; Google Earth / Map Marker)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => exportDatabaseToJson(db)}
                className="min-h-[44px] px-3 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileJson className="w-4 h-4" />
                Ekspor JSON
              </button>
              <button
                type="button"
                onClick={() => exportDatabaseToKml(db)}
                className="min-h-[44px] px-3 rounded iforte-btn-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                Ekspor KML Peta
              </button>
            </div>
          </div>

          {/* 3. Import Section */}
          <div className="space-y-2 pt-2 border-t border-slate-200">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              3. Impor Data (.json atau .kml)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setImportMode('merge')}
                className={`min-h-[38px] rounded border text-xs font-bold cursor-pointer ${
                  importMode === 'merge'
                    ? 'bg-emerald-700 text-white border-emerald-800'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                Gabung dengan Data Lokal
              </button>
              <button
                type="button"
                onClick={() => setImportMode('replace')}
                className={`min-h-[38px] rounded border text-xs font-bold cursor-pointer ${
                  importMode === 'replace'
                    ? 'bg-amber-600 text-white border-amber-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                Timpa Semua Data
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.kml,application/json,application/vnd.google-earth.kml+xml"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[44px] px-3 rounded border-2 border-dashed border-blue-300 hover:border-[#005BAC] hover:bg-blue-50/40 text-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#005BAC]" />
              Pilih File JSON / KML dari Perangkat
            </button>
          </div>

          {/* 4. Optional Firebase Personal Sync (only expand details if configured) */}
          {fbConfigured && (
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
                <Cloud className="w-4 h-4 text-[#005BAC]" />
                4. Sinkronisasi Akun Google (Firebase)
              </h3>
              {!firebaseUser ? (
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={syncBusy}
                  className="w-full min-h-[44px] rounded iforte-btn-primary disabled:opacity-50 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {syncBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  Login Google
                </button>
              ) : (
                <div className="rounded border border-blue-200 bg-blue-50/50 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {firebaseUser.displayName || 'Akun Teknisi'}
                      </p>
                      <p className="text-[11px] text-slate-600 truncate">{firebaseUser.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={syncBusy}
                      className="min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Keluar
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handlePushCloud}
                      disabled={syncBusy}
                      className="min-h-[40px] px-3 rounded iforte-btn-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CloudUpload className="w-4 h-4" />
                      Unggah
                    </button>
                    <button
                      type="button"
                      onClick={handlePullCloud}
                      disabled={syncBusy}
                      className="min-h-[40px] px-3 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CloudDownload className="w-4 h-4" />
                      Tarik &amp; Gabung
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {!fbConfigured && !teamConfigured && (
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <CloudOff className="w-3.5 h-3.5 shrink-0" />
              Saat ini berjalan dalam mode Offline Lokal (tersimpan otomatis di perangkat).
            </p>
          )}

          {/* Reset Local Data */}
          <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 flex items-center gap-1">
              <Download className="w-3.5 h-3.5" />
              Ekspor backup sebelum reset lokal.
            </span>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Hapus SEMUA data lokal di perangkat ini (Site, Port ODP, JB, Marker, Jalur, Tiket, Foto)?'
                  )
                ) {
                  onClearAll();
                  setStatusMsg({ type: 'ok', text: 'Semua data lokal berhasil dikosongkan.' });
                }
              }}
              className="min-h-[38px] px-3 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset Lokal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
