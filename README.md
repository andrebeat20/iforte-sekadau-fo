# iForte Field FO — Area Sekadau (Koridor Sosok – Lengkenat)

Aplikasi web lapangan Fiber Optic (FO) untuk teknisi iForte area Sekadau (koridor Sosok – Lengkenat). Dirancang **offline-first**, ringan, kontras tinggi untuk pembacaan di bawah sinar matahari, dan **60fps smooth** di tablet maupun HP kelas menengah.

## Fitur Utama

1. **Input Site / ODP Manual**: Tambah, edit, hapus Site melalui tap peta, ambil GPS 1-tap, atau ketik/tempel koordinat `Lat, Lng` (mendukung link Google Maps). Dilengkapi pencarian cepat (debounced), fokus peta, navigasi Google Maps, dan pintasan *Ukur OTDR dari Site Ini*.
2. **Jointbox (JB) & Catatan Core / Change-Core (TIA-598)**: Manajemen JB (Dome/Inline 24C–144C, panjang slack, patokan lapangan) + tabel sambungan Core standar 12 warna **TIA-598** (`Tube/Core Asal → Tube/Core Tujuan`, Link/Layanan, Status `Normal`, `Change-Core`, `Spare`, `Gangguan`). Menampilkan badge merah **`CC`** pada pin peta dan kotak peringatan di detail JB.
3. **Pelacak Titik Putus OTDR Mengikuti Jalan Raya**: Menggunakan **Google Maps Routes API modern** (`Route.computeRoutes()` dengan `travelMode: 'DRIVING'` dan `polylineQuality: 'HIGH_QUALITY'`, dilengkapi in-memory cache). Menghitung jarak efektif `jarakEfektif = (jarakOTDR - leadIn) / (1 + slackPercent / 100)`, membelah jalur jalan raya menjadi **Hijau** (ODP → titik putus) dan **Merah putus-putus** (titik putus → tujuan), menampilkan radius toleransi, daftar JB terdekat, navigasi Google Maps, serta simpan ke **Riwayat Tiket Gangguan** (`Aktif` / `Selesai`).
4. **Map Marker, Alat Ukur Jarak & Backup Data**: Pin kustom (kategori `Tiang`, `Slack / Spare Coil`, `Crossing`, `Rawan Putus`, `ODP`, `Catatan` + warna pin), alat **Ukur Jarak** multi-titik dengan **Ikuti Jalan** & **Simpan Jalur**, serta **Ekspor / Impor JSON & KML**.
5. **Offline-First & Sinkronisasi Cloud Opsional**: Penyimpanan utama di `localStorage` (instan & bekerja tanpa sinyal), dengan opsi sinkronisasi antar tablet/HP menggunakan **Firebase Auth (Login Google) + Firestore**.

## Konfigurasi Environment (`.env`)

Salin `.env.example` menjadi `.env`:

```bash
cp .env.example .env
```

Isi variabel yang diperlukan:

```env
VITE_GOOGLE_MAPS_API_KEY=AIza...
VITE_GOOGLE_MAPS_MAP_ID=DEMO_MAP_ID

# Opsional — hanya jika ingin mengaktifkan sinkronisasi Cloud Firebase
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

Pastikan di **Google Cloud Console** proyek Anda sudah mengaktifkan:
- **Maps JavaScript API** (untuk peta & `AdvancedMarkerElement`)
- **Routes API** (untuk `Route.computeRoutes()` mengikuti jalan raya)

## Menjalankan Aplikasi

```bash
npm install
npm run dev
```

Untuk build produksi:

```bash
npm run build
npm run preview
```
