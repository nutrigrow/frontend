# NutriGrow — Frontend

Frontend aplikasi NutriGrow untuk mendukung pemantauan kesehatan dan gizi, pertumbuhan anak, edukasi, serta konsultasi ahli gizi. Proyek Perangkat Lunak II, Teknik Informatika, Universitas Padjadjaran (2026/2027).

Backend: https://github.com/nutrigrow/backend

## Technology Stack

- React 19 dan TypeScript
- Vite 8, Tailwind CSS 4
- React Router, Axios, React Hook Form
- Recharts, Motion, Lucide React, Sonner
- ESLint

## Prasyarat

- Node.js 22 LTS (minimal 22.12 dalam seri 22), npm, dan Git
- Backend NutriGrow dan PostgreSQL sudah berjalan
- Akun dummy dan data contoh dari database lokal backend

## 1. Instalasi

```bash
git clone https://github.com/nutrigrow/frontend.git
cd frontend
git switch main
npm ci
```

Jika repository sudah tersedia, cukup gunakan folder tersebut. Akses repository private memerlukan izin akun GitHub.

## 2. Konfigurasi Environment

Buat file `.env` pada root frontend.

```dotenv
VITE_API_URL=http://localhost:5000
```

`VITE_API_URL` berisi base URL backend tanpa akhiran `/api`, karena path `/api` telah disertakan oleh API client frontend.

Untuk pengujian pembayaran, tambahkan variabel `VITE_MIDTRANS_CLIENT_KEY` dengan client key Midtrans sandbox yang sesuai dengan backend.

Variabel `VITE_` dapat masuk ke bundle browser. Jangan memasukkan server key, JWT secret, database URL, atau rahasia backend ke environment frontend. Jangan commit file `.env` lokal.

## 3. Menjalankan Aplikasi

Jalankan PostgreSQL dan backend terlebih dahulu mengikuti [README backend](https://github.com/nutrigrow/backend).

Pada terminal frontend:

```bash
npm run dev
```

Buka `http://localhost:5173` (atau alamat yang ditampilkan oleh Vite). Jika port berubah, sesuaikan pengaturan CORS dan frontend URL pada backend.

## 4. Build dan Quality Assurance

```bash
npm run build
npm run lint
npm audit
npm audit --omit=dev
```

`npm run build` menjalankan kompilasi TypeScript dan Vite production build. Output tersedia di folder `dist/`.

Untuk meninjau hasil production build secara lokal:

```bash
npm run preview
```

Pastikan CORS backend mengizinkan origin preview jika menggunakan API lokal.

### Functional Testing untuk UAS

Gunakan akun dummy dan data sintetis yang telah disiapkan pada database backend. Uji alur utama berikut sebelum baseline:

- Login, logout, protected routes, dan hak akses masing-masing role
- Health Log dan Growth Tracker
- Contextual Health Insight dan Monitoring Notification
- Tele-Nutritionist serta Health Worker Follow-up
- Gamification & Reward, NutriShop, artikel edukasi, dan Admin Management

Verifikasi input valid, input tidak valid, data kosong, error API, serta tampilan responsif. Build dan lint yang lulus tidak membuktikan seluruh fungsi aplikasi berjalan; lakukan pengujian manual bersama backend. Gunakan sandbox untuk pembayaran dan konfigurasi development untuk integrasi eksternal.

## Struktur Project

```text
src/
  App.tsx          Routing aplikasi
  components/      Komponen UI dan proteksi route
  context/         Authentication dan monitoring context
  pages/           Halaman fitur NutriGrow
  services/        Integrasi API dan logika pendukung
vite.config.ts     Konfigurasi Vite dan production build
```

## Deployment

Frontend menggunakan Vercel. Konfigurasi `VITE_API_URL` untuk deployment harus menunjuk ke backend pada environment yang sesuai. Branch `main` merupakan branch baseline UAS; konfigurasi production branch Vercel mengikuti pengaturan deployment tim. Pertahankan branch `deploy/vercel` jika masih digunakan untuk deployment.

## Troubleshooting

- API tidak dapat diakses: pastikan backend berjalan dan `VITE_API_URL` benar.
- CORS error: cocokkan origin frontend dengan allowlist backend.
- Login gagal: periksa akun dummy dan koneksi database backend.
- Perubahan `.env` belum terbaca: restart Vite.
- Build gagal: periksa versi Node.js, dependency, dan pesan error TypeScript.
