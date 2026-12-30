import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, ShieldCheck, User } from 'lucide-react';
import { TowerIcon } from '../common/FieldIcons';
import { InstallAppCard } from '../common/InstallAppCard';
import type { TeamAuthUser } from '../../services/teamSyncService';
import { isTeamSyncConfigured, signInTeam } from '../../services/teamSyncService';

interface LoginScreenProps {
  onLoggedIn: (user: TeamAuthUser) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoggedIn }) => {
  const isSupabaseMode = isTeamSyncConfigured();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await signInTeam(identifier, password);
      onLoggedIn(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk. Periksa kembali akun Anda.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full h-full bg-[#EFF6FF] flex flex-col items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-blue-200/80 shadow-[0_14px_38px_rgba(0,40,85,0.14)] overflow-hidden">
        {/* Brand Header */}
        <div className="iforte-header-bg px-5 py-5 text-white border-b-2 border-[#38BDF8]">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded bg-white text-[#005BAC] text-xs font-extrabold tracking-tight shadow-xs">
              iForte
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/15 border border-white/25 text-[10px] font-bold text-sky-100">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              Akses Internal Tim
            </span>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-md bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <TowerIcon className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight">Field FO - Area Sekadau</h1>
              <p className="text-xs text-sky-100 mt-0.5">Koridor Backbone Sanggau - Sekadau</p>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Masuk dengan akun teknisi yang telah terdaftar untuk mengakses peta jaringan, Port ODP,
            Jointbox, OTDR, dan dokumentasi CIR tim.
          </p>

          {error && (
            <div className="p-2.5 rounded bg-red-50 border border-red-300 text-xs font-bold text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#00386B] mb-1">
              Username / ID Teknisi
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Contoh: teknisi1 atau teknisi2"
                className="w-full min-h-[44px] pl-9 pr-3 rounded border border-blue-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#005BAC]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#00386B] mb-1">
              {isSupabaseMode ? 'Password' : 'Password / Kode Akses Tim'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full min-h-[44px] pl-9 pr-11 rounded border border-blue-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#005BAC]"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                title={showPass ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] rounded-xl iforte-btn-primary text-sm font-bold shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.99] transition-transform touch-manipulation"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Memverifikasi Akses...
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                Masuk ke Aplikasi
              </>
            )}
          </button>

          {!isSupabaseMode && import.meta.env.DEV && (
            <div className="rounded bg-blue-50 border border-blue-200 p-2.5 text-[11px] text-[#00386B] space-y-0.5">
              <p className="font-bold">Mode Uji Coba Lokal Aktif</p>
              <p className="text-slate-600">
                Kode akses lokal default: <b className="font-mono-num">iforte2026</b> (ubah lewat{' '}
                <code className="font-mono">VITE_APP_ACCESS_PIN</code>, atau isi{' '}
                <code className="font-mono">VITE_SUPABASE_*</code> untuk login akun Supabase asli).
              </p>
            </div>
          )}

          <p className="text-center text-[11px] text-slate-500 pt-1 border-t border-slate-100">
            Pendaftaran mandiri dinonaktifkan. Hubungi Admin Tim untuk pembuatan atau reset akun.
          </p>
        </form>
      </div>

      {/* Tombol Install Aplikasi (otomatis hilang jika sudah dibuka sebagai aplikasi terpasang) */}
      <div className="w-full max-w-sm mt-3">
        <InstallAppCard />
      </div>
    </div>
  );
};
