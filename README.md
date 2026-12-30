# iForte Field FO — Area Sekadau (Koridor Backbone Sanggau - Sekadau)

Aplikasi web lapangan Fiber Optic (FO) untuk tim teknisi iForte area Sekadau (koridor Sanggau – Sekadau). Dirancang **offline-first**, **60fps smooth** di HP & tablet, dan tersinkronisasi **real-time antar tim** menggunakan **Supabase** + hosting **Vercel**.

## Fitur Utama

1. **Login Khusus Teknisi Internal**: Autentikasi Username/ID Teknisi + Password melalui Supabase Auth (pendaftaran publik nonaktif, database & bucket foto dikunci privat RLS).
2. **Site / ODP & Peta Port ODP**: Input manual (Tap Peta / GPS / `Lat, Lng`), pemetaan Port ODP (`Aktif`, `Idle`, `Gangguan`, `Reserved`, arah jalur, letak fisik port), generator Port 1–N otomatis, serta 3 slot foto ODP opsional.
3. **Jointbox (JB), Tabel Core TIA-598 & Segmen Change-Core Tertaut**: Mendukung jenis SFP (`SFP BiDi 1 Core`, `SFP Simplex`, `SFP Duplex 2 Core Tx/Rx`, `DWDM`, `CWDM`, `SFP+ 10G`), tautan segmen `JB Awal ⇄ JB Akhir` dengan pembalikan core otomatis & garis mengikuti jalan raya, serta 3 slot foto JB opsional.
4. **Pelacak Titik Putus OTDR Mengikuti Jalan Raya**: Segmen Backbone manual / antar Site / jalur tersimpan, kalkulasi otomatis panjang jalur jalan raya + tombol *Hitung Ulang*, info perkiraan tiang (50 m/tiang), koreksi slack per 250 m / 300 m (isi 25 m), garis terbelah Hijau/Merah putus-putus, JB terdekat, serta **Riwayat Tiket & CIR Kegiatan** lengkap dengan foto lokasi kejadian, pembuatan JB baru, dan salin laporan WhatsApp.
5. **Map Marker, Filter Peta, Ukur Jarak & Backup JSON/KML**: Pin kustom berkategori + foto opsional, filter peta (`Semua`, `Site`, `JB`, `Mark`, `Site + JB`), alat ukur jarak dengan *Ikuti Jalan* & *Simpan Jalur*, serta ekspor/impor JSON & KML.

## Konfigurasi Environment (`.env`)

Salin `.env.example` menjadi `.env` (atau atur di **Vercel → Settings → Environment Variables**):

```env
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
VITE_TEAM_ROOM_ID=iforte-sekadau-tim
```

Jalankan [supabase/setup.sql](supabase/setup.sql) sekali di **Supabase SQL Editor**.

## Menjalankan Lokal

```bash
npm install
npm run dev
npm run build
```
