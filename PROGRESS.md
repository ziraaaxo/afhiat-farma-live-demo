# PROGRESS — Apotek Afhiat Farma (Web Builder)

Proyek: `apotek-afhiat-farma` — aplikasi stok & pengadaan obat.
Struktur kode aplikasi berada pada folder `frontend/` (React + Vite + Tailwind CSS) dan `backend/` (Express.js + SQLite).

---

## Status per Bagian

| Bagian | Status | Berkas | Catatan |
|---|---|---|---|
| Kerangka frontend (React + Vite + Tailwind) | Selesai | `frontend/vite.config.mjs`, `frontend/tailwind.config.cjs`, `frontend/src/index.css` | Token warna diambil dari `docs/tokens.css` (disalin ke `frontend/src/styles/tokens.css`) |
| Backend Express.js + SQLite | Selesai | `backend/server/index.js`, `backend/server/db.js` | Memakai `backend/database/db.js` & `backend/database/seed.sql` |
| Login (ADM-01 / STF-01) + token sesi | Selesai | `backend/server/routes/auth.js`, `frontend/src/views/LoginView.jsx` | Argon2id, rate-limit 10 permintaan/15 menit |
| Dasbor utama (KPI, low-stock, insight, ringkasan AI) | Selesai | `frontend/src/views/DashboardView.jsx`, `backend/server/routes/dashboard.js` | Border kiri 4px + titik status 6px, tanpa balok pastel |
| CRUD produk | Selesai | `frontend/src/views/ProductsView.jsx`, `backend/server/routes/products.js` | Validasi kolom wajib + pagination + filter kategori |
| Stok masuk | Selesai | `frontend/src/views/StockInView.jsx`, `backend/server/routes/stock.js` | Transaksi atomik, jumlah > 0, simulasi stok |
| Stok keluar | Selesai | `frontend/src/views/StockOutView.jsx`, `backend/server/routes/stock.js` | Validasi 4 alasan + cek stok tersedia |
| Riwayat stok & penjualan + CSV | Selesai | `frontend/src/views/StockHistoryView.jsx`, `backend/server/routes/history.js` | Log gabungan penjualan/stok masuk/stok keluar |
| Rekomendasi pengadaan (AI) | Selesai | `frontend/src/views/ProcurementView.jsx`, `backend/server/routes/procurement.js` | Panggil `POST /api/ai/procurement` (`genai/api/app.py`) + cache tabel `procurement_recommendations` |
| Chatbot GenAI | Selesai | `frontend/src/components/ChatbotWidget.jsx`, `backend/server/routes/chatbot.js` | Panggil `POST /api/ai/chatbot`, pesan fallback resmi bila layanan mati |
| CRUD supplier | Selesai | `frontend/src/views/SuppliersView.jsx`, `backend/server/routes/suppliers.js` | 5 PBF resmi + KPI lead time |
| Panduan Penggunaan | Selesai | `frontend/src/views/PanduanView.jsx` | Rujukan fitur untuk pengelola; juga tersedia lewat tombol Panduan di panel chatbot |
| Integrasi AI Python | Selesai | `backend/server/services/aiClient.js` | Kontrak sesuai `genai/HANDOFF_AI.md` bagian 4 |

---

## Cara Menjalankan

```bash
# 1. Jalankan backend
cd backend
npm install
npm run bootstrap     # membuat backend/database/apotek.db + hash Argon2id akun demo
npm run dev           # backend berjalan di :3001

# 2. Jalankan frontend (terminal baru dari root repo)
cd frontend
npm install
npm run dev           # frontend berjalan di :5173 (proxy /api ke :3001)
```

Layanan AI Python dijalankan terpisah dari folder `genai/api/`:

```bash
cd genai/api
python3 app.py                # mode fallback stdlib (tanpa pip)
# atau: uvicorn app:app --host 127.0.0.1 --port 8000
```

Tanpa layanan AI, aplikasi tetap berjalan: halaman Pengadaan memakai perhitungan cadangan
(Moving Average / Stok Minimum) dan chatbot menampilkan pesan fallback resmi.

Akun demo: `ADM-01` / `pengelola` (Pemilik/APJ) dan `STF-01` / `staf` (Pengelola).

---

## Verifikasi yang Sudah Dijalankan

- `npm run bootstrap` → `backend/database/apotek.db` terbentuk dari `schema.sql` + `seed.sql`
  (658 produk `PRD001`–`PRD658`, 5 supplier, 21 penjualan, 20 stok masuk, 9 stok keluar), hash Argon2id terisi.
- Login benar & salah, endpoint CRUD produk/supplier, stok masuk/keluar (termasuk tolak
  jumlah 0 dan melebihi stok), riwayat & unduh CSV — semuanya melalui REST API lokal.
- `POST /api/procurement/refresh` → sumber `ai_service` dengan model `Ridge` saat layanan
  Python hidup; `local_fallback` (MovingAverage) saat layanan dimatikan.
- `POST /api/chatbot` → jawaban dari knowledge base dokumen saat `GENAI_API_KEY` kosong.
- `npx vite build` → berhasil (tanpa error).
- `bash backend/scripts/test-api.sh` → 26/26 PASS pada DB uji sementara terisolasi di `/tmp` (login
  benar/salah/kosong, otorisasi token, CRUD produk, validasi kolom wajib termasuk
  `harga_jual`/`stok_minimum` kosong, stok masuk/keluar termasuk tolak jumlah 0 & melebihi
  stok, perhitungan stok otomatis, riwayat, unduh CSV, dasbor, status & refresh AI,
  chatbot, hapus data uji), sehingga `backend/database/apotek.db` tetap bersih di 658 produk.
- `./check.sh` → build frontend (`frontend/`) + syntax check backend (`backend/`) lulus.
- Uji tampilan lewat browser pada `1280x800` dan `360x812`:
  - Perbaikan 5 BLOCKER & 5 MINOR dari `reports/review-1.md`:
    1. Kontras judul & subjudul header Chatbot putih di atas `#800008` (`--color-primary-foreground-rgb`, `:where(h1,h2,h3)`).
    2. Kontras ikon dock mobile putih di atas `#800008` + curved notch pada tab aktif.
    3. Logo simbol diganti dengan PNG RGBA transparan resmi `docs/assets/logo-symbol-clean.png`.
    4. Halaman Pengadaan AI: 9 kolom pas tanpa terpotong di `1280px`, membaca `models_comparison` (`Ridge MAE 1.3016` vs `Random Forest MAE 1.3298`), serta horizon diselaraskan ke `9 Hari` (`7 hari review + 2 hari lead time`).
    5. Lekukan konkaf sidebar desktop dirender di dalam item aktif dengan SVG fillet `24px` sehingga presisi di semua 7 menu.
    6. Tombol pemicu chatbot disembunyikan saat panel terbuka; validasi kolom wajib `harga_jual`/`stok_minimum` kosong di modal produk; area sentuh tombol & aksi tabel `min-h-[44px]`; badge `5 < Minimum` utuh satu baris di mobile; `test-api.sh` terisolasi di `/tmp`.
- Pembaruan responsif mobile (< 768px): seluruh 7 halaman bertabel (`DashboardView`, `ProductsView`, `StockInView`, `StockOutView`, `StockHistoryView`, `ProcurementView`, `SuppliersView`) menampilkan daftar kartu vertikal (`md:hidden`) sesuai `design/png/*-mobile.png` tanpa gulir horizontal, sementara desktop (`768px+`) tetap memakai tabel penuh.
- Pembaruan UX lanjutan sesuai persetujuan Ega:
  - Menghapus kotak pembungkus luar di `PageLayout.jsx` agar tidak ada kotak bertumpuk (*single-surface*).
  - Mengubah filter kategori di `ProductsView.jsx` dan filter jenis di `StockHistoryView.jsx` menjadi dropdown (`<select>`) setinggi `44px`.
  - Menambahkan sidebar desktop *collapsible* (`232px` ↔ `64px` *icon-only rail* dengan *concave cutout*, klik logo untuk perkecil/perbesar tanpa tombol panah melayang, dan persistensi `localStorage`) pada `Sidebar.jsx` & `App.jsx` (lebar area utama menyesuaikan `1000px` ↔ `1168px`).
  - Memperbarui ikon tombol mengambang dan header chatbot pada `ChatbotWidget.jsx` dari `MessageSquare` menjadi `MessageCircleMore` (FAB `48×48px` ikon `24px` desktop, `44×44px` ikon `22px` mobile, header `20px`, `strokeWidth={1.85}`) sesuai `design/spec/chatbot.md` dan `design/APPROVED.md`.
  - Memperbaiki cekungan (*curved notch*) dock bawah mobile di `Sidebar.jsx` menggunakan SVG `<mask>` transparan sejati (`fill="black"` pada area cekungan, bukan tambalan warna `bg-canvas-bg`), sudut `rx="18"`, serta mengangkat lingkaran aktif `-translate-y-6` (`cy = 6px`) konsentris dengan jarak transparan 4px di sekelilingnya sehingga latar belakang di belakang dock tetap tembus pandang dan bulatan ikon terlihat jelas di semua 7 tab.
- Pratinjau publik `openbot.site` dibangun lewat `VITE_STATIC_DEMO=true` ke `dist-static/` (`staticDemo.js` + `staticSeed.json`).
- **[2026-11-30] Pembaruan Palet Warna Opsi A (Warm Clinical Crimson):**
  - Menyalin `docs/tokens.css` ke `site/src/styles/tokens.css` dan menyelaraskan `site/src/styles/tokens-rgb.css` (kanvas `#FAF8F5`, permukaan `#FFFFFF`, latar sekunder `#F5F3EF`, teks `#1C1917` / `#57534E` / `#78716C`, garis tepi `#E7E5E4`, aksen utama `#C51920`, hover/aksen sekunder `#800008`).
  - Memperbarui `site/src/index.css` (`accent-color` checkbox/radio), `site/src/components/ui.jsx` (backdrop modal `bg-ink-main/45`), `site/src/components/Sidebar.jsx` (bayangan hangat pada dock mobile), dan `site/src/views/DashboardView.jsx`.
- **[2026-11-30] Pembaruan Lengkap Fitur, Dataset UMKM 658 SKU, & Dasbor Terbaru:**
  - Menghapus `ChatbotWidget` (tombol mengambang Chat AI) dari `site/src/App.jsx` di seluruh halaman desktop dan mobile.
  - Memperbarui `DashboardView.jsx` dan `StatusDot.jsx`: 4 kartu KPI semi-transparan (`bg-white/55 backdrop-blur-sm rounded-[20px] border-[#E7E5E4]/85`) dengan *sparkline* hijau di *Penjualan Hari Ini* dan angka utama netral `#1C1917`; warna peringatan standar (`Kritis` `#E11D48`, `Menipis` `#D97706`, `Aman` `#16A34A`); grafik donat SVG + legenda 4 kategori (`#C51920`, `#D97706`, `#0D9488`, `#64748B`); serta header tabel putih bersih dengan satu garis bawah `#E7E5E4` di seluruh halaman bertabel.
  - Menyelaraskan backend (`server/routes/products.js`, `server/routes/stock.js`, `server/routes/dashboard.js`, `server/index.js`) dan `src/api/staticSeed.json` + `src/api/staticDemo.js` ke **658 produk** (`PRD001`–`PRD658`), menambahkan field & kolom `SatuanBeli` dan `IsiPerKemasan` di `ProductsView.jsx`.
  - Menambahkan komponen `StockInModal.jsx` dengan panel **Scan Nota / Struk Supplier (AI)** di bagian paling atas modal (`Upload Foto` + `Ambil Foto` `capture="environment"` + endpoint `POST /api/stock/scan-nota` + penyimpanan `foto_bukti`) pada `StockInView.jsx` dan `ProcurementView.jsx`.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta cek visual browser pada `1280×800` (Dasbor, Data Produk 10 kolom, Modal Stok Masuk) dan `375×812` (Dasbor & Modal Stok Masuk mobile).
- **[2026-11-30] Penyeimbangan Kartu Insight Penjualan (Opsi A):**
  - Menambahkan daftar ringkas **Top 3 Produk Terlaris** (`insight_penjualan.top_produk` di `server/routes/dashboard.js` & `src/api/staticDemo.js`) di bawah Grafik Donat pada `DashboardView.jsx`.
  - Menerapkan tata letak vertikal `flex flex-col justify-between` pada kartu *Insight Penjualan* agar kotak *Tertinggi / Terendah* rapat di dasar kartu dan tinggi kartu seimbang dengan *Peringatan Stok Menipis*.
  - Memverifikasi ulang `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, dan tangkapan layar desktop `1280×800`, lalu memperbarui situs live `openbot.site`.
- **[2026-11-30] Pembaruan Tema Opsi A: Dark Glassmorphism + Aksen Merah Logo:**
  - Menyalin `docs/tokens.css` ke `src/styles/tokens.css` serta memperbarui `src/styles/tokens-rgb.css`, `tailwind.config.cjs`, dan `src/index.css` untuk kanvas `#0B0F17`, cahaya ambient halus merah/teal, kartu kaca buram `rgba(22, 29, 44, 0.72)` (`backdrop-blur-md`), dan kontrol `<select>` gelap.
  - Memperbarui komponen shell & tampilan (`App.jsx`, `Sidebar.jsx`, `TopNavbar.jsx`, `StatusDot.jsx`, `ui.jsx`, `StockInModal.jsx`, `LoginView.jsx`, `DashboardView.jsx`, `ProductsView.jsx`, `StockInView.jsx`, `StockOutView.jsx`, `StockHistoryView.jsx`, `ProcurementView.jsx`, `SuppliersView.jsx`, `PanduanView.jsx`) ke palet *Dark Glassmorphism* sambil mempertahankan seluruh fitur terkini (Top 3 Produk Terlaris, Donut Chart, 658 SKU, Scan Nota AI, tanpa tombol Chat AI).
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, dan tangkapan layar desktop (`1280×800`: Login, Dasbor, Data Produk, Modal Stok Masuk) serta mobile (`375×812`: Dasbor), lalu memublikasikan ke `openbot.site`.
- **[2026-11-30] Floating Glass Sidebar + Background Foto Asli Apotek (`A` Disetujui):**
  - Menyalin `docs/assets/bg-apotek-asli.jpeg` ke `public/bg-apotek-asli.jpeg` dan memasang `AmbientBackground` (`fixed inset-0` + `blur-[3px]` + overlay `rgba(11, 15, 23, 0.78)`) di `src/App.jsx` untuk halaman login maupun aplikasi utama.
  - Memperbarui `src/components/Sidebar.jsx` menjadi *Floating Glass Sidebar* mengambang `16px` (`rounded-[20px]`, `bg-canvas-sidebar/[0.78] backdrop-blur-md border-white/10`), menghapus cekungan desktop & notch SVG mobile, menerapkan kapsul aktif penuh merah `#DC2626` (`rounded-xl`), mengelompokkan menu (`UTAMA`, `STOK & GUDANG`, `ANALISIS & MITRA`), serta merapikan tata letak grid `DashboardView.jsx` agar judul & kolom kanan tampil penuh tanpa terpotong.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, dan tangkapan layar desktop (`1280×800`: Dasbor expanded, Dasbor collapsed, Data Produk, Login) serta mobile (`375×812`: Dasbor + floating dock), lalu memublikasikan ke `openbot.site`.
- **[2026-12-01] Grafik Tren Penjualan 7/30 Hari, Progres Stok Menipis & Perapian Insight Penjualan (Opsi A):**
  - Menambahkan kartu `SalesTrendChart` (*Area / Spline Line Chart* kurva `#38BDF8` + gradien lembut + tooltip interaktif + tombol toggle **7 Hari** / **30 Hari**) di `src/views/DashboardView.jsx`, terhubung ke `GET /api/dashboard?days=7` dan `?days=30` (`sales_trend_7d` / `sales_trend_30d`).
  - Menambahkan batang progres horizontal `6px` (`rounded-full`) di setiap baris *Peringatan Stok Menipis* memakai field `persentase` dan `warna` (`#E11D48` / `#D97706`) di atas track `rgba(255, 255, 255, 0.08)`.
  - Merapikan kartu *Insight Penjualan*: memastikan *Donut Chart* tampil bulat utuh dengan padding cukup (`120×120` + `overflow-visible`), menghapus subjudul panjang dan kotak *Tertinggi / Terendah*, sehingga tersisa judul, Grafik Donat + 4 legenda, serta *Top 3 Produk Terlaris*.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta tangkapan layar desktop (`1280×800`: 7 Hari & 30 Hari) dan mobile (`375×812`), lalu memublikasikan ke `openbot.site`.
- **[2026-12-01] Penyeimbangan Kartu Kiri & Kanan Dasbor Utama (Opsi A):**
  - Menetapkan tinggi sejajar `xl:h-[412px]` pada kartu *Peringatan Stok Menipis* dan *Insight Penjualan* di `src/views/DashboardView.jsx`, dengan daftar obat menipis *scrollable* (`overflow-y-auto scroll-thin`) agar seluruh data tetap terbaca utuh tanpa terpotong.
  - Memperbesar *Donut Chart* menjadi `128px` (`w-32 h-32`), menambahkan batang persentase mini (`h-1.5 rounded-full`) di bawah setiap kategori legenda sesuai warna segmen donat, dan merapatkan *Top 3 Produk Terlaris* tepat di bawahnya tanpa ruang kosong di tengah.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta tangkapan layar desktop (`1280×800`) dan mobile (`375×812`), lalu memublikasikan ke `openbot.site`.
- **[2026-12-01] Perapian Kolom AKSI Tabel & Animasi Klik/Hover (Opsi A):**
  - Menambahkan `TableActionButtons` (`32×32px`, `rounded-lg`, kaca buram tipis `bg-white/[0.05] border-white/10`, tooltip hover, ikon netral `#CBD5E1` saat diam, hover biru langit untuk Edit & merah lembut untuk Hapus) di `src/components/ui.jsx`, disertai keyframe animasi klik (`icon-pop`, `trash-wiggle`, `action-ripple`) di `src/index.css`.
  - Menerapkan `TableActionButtons` pada tampilan tabel desktop & kartu mobile di `src/views/ProductsView.jsx` dan `src/views/SuppliersView.jsx`.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, dan tangkapan layar desktop (`1280×800`: *Data Produk* & *Data Supplier*) serta uji klik membuka modal Edit, lalu memublikasikan ke `openbot.site`.
- **[2026-12-01] Tabel Pas Layar Tanpa Scrollbar Horizontal (Opsi A):**
  - Menghapus `min-w-[...]` berlebih dan `overflow-x-auto` desktop serta menyesuaikan padding/ukuran sel (`px-1.5`–`px-2.5`, `12.5px`–`13px`) di `SuppliersView.jsx`, `ProductsView.jsx`, `StockInView.jsx`, `StockOutView.jsx`, `StockHistoryView.jsx`, dan `DashboardView.jsx` agar seluruh tabel muat pas di layar `1280×800` tanpa bilah gulir horizontal abu-abu.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta tangkapan layar desktop (`1280×800`: *Data Produk* & *Data Supplier* bersih tanpa `[PLACEHOLDER-EDITABLE]` dan tanpa scrollbar horizontal), lalu memublikasikan ke `openbot.site`.
- **[2026-12-01] Penggantian Label "Pengadaan AI" menjadi "Saran Order" (Opsi A):**
  - Mengganti label antarmuka dari `Pengadaan AI` / `Rekomendasi Pengadaan AI` / `Ringkasan Rekomendasi Pengadaan Obat (AI)` menjadi **`Saran Order`** (menu sidebar, dock mobile `Order`, dan kartu KPI keempat) serta **`Saran Order Obat`** (judul tabel ringkasan dasbor, judul halaman `ProcurementView.jsx`, dan kartu panduan di `PanduanView.jsx`).
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, dan tangkapan layar desktop (`1280×800`) Dasbor Utama, lalu memublikasikan ke `openbot.site`.
- **[2026-12-01] KPI Mobile 2 Kolom & Grafik Batang Saran Order + Data Supplier (Opsi A):**
  - Menata KPI mobile di `ProcurementView.jsx` dan `SuppliersView.jsx` menjadi `grid-cols-2 gap-3` dengan `p-3.5 sm:p-5`, `text-xl sm:text-2xl`, dan kartu ke-3 `col-span-2 sm:col-span-1`, serta menghapus kartu rumus teknis di `ProcurementView.jsx`.
  - Menambahkan kartu Dark Glassmorphism `Perbandingan Stok Kini vs Saran Order` (batang Amber vs `#38BDF8`) di `ProcurementView.jsx` dan `Distribusi Pengiriman per Supplier PBF` (`#38BDF8` + label *lead time*) di `SuppliersView.jsx`.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta tangkapan layar mobile (`375×812`) dan desktop (`1280×800`) pada `/pengadaan` & `/supplier`, lalu memublikasikan ke `openbot.site`.
- **[2026-12-01] Kartu KPI 3 Kolom Terpadu & Grafik Batang Tegak (Opsi A):**
  - Menggabungkan 3 KPI pada `ProcurementView.jsx` dan `SuppliersView.jsx` menjadi **1 kartu kaca buram terpadu (`rounded-[20px]`)** dengan 3 kolom sejajar (`grid-cols-3 divide-x divide-white/[0.08]`) serta tipografi/padding responsif agar rapi di desktop maupun mobile `375px`.
  - Mengubah kedua grafik menjadi **Grafik Batang Tegak (*Vertical Column Chart*)** berbasis SVG responsif dengan garis kisi horizontal, sumbu Y, sudut batang atas membulat, angka nilai di atas batang, serta label ringkas di bawah sumbu X (batang berpasangan Amber `#F59E0B` vs Biru-Teal `#38BDF8` di `ProcurementView.jsx`, dan batang `#38BDF8` + label *lead time* di `SuppliersView.jsx`).
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta tangkapan layar desktop (`1280×800`) & mobile (`375×812`) pada `/pengadaan` & `/supplier`, lalu memublikasikan ke `openbot.site`.
- **[2026-12-01] Kalibrasi Transparansi Glassmorphism (Opsi A):**
  - Menurunkan kepekatan overlay background foto `bg-apotek-asli.jpeg` di `App.jsx` menjadi `rgba(11, 15, 23, 0.65)` dengan `blur-[2px]`.
  - Menurunkan kepekatan sidebar desktop & dock mobile di `Sidebar.jsx` menjadi `bg-canvas-sidebar/[0.58]` dengan `backdrop-blur-xl` dan `border-white/[0.12]`.
  - Menurunkan kepekatan kartu konten, grafik, & tabel (`index.css` `.app-card`, `TopNavbar.jsx`, `DashboardView.jsx`, `ProcurementView.jsx`, `SuppliersView.jsx`) menjadi `bg-canvas-surface/[0.55]` dengan `backdrop-blur-md` dan `border-white/[0.11]`, serta menjaga modal dialog di `ui.jsx` pada `bg-[#161D2C]/[0.82]`.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta tangkapan layar desktop (`1280×800`) dan mobile (`375×812`), lalu memublikasikan ulang ke `openbot.site`.
- **[2026-12-01] Penyesuaian Proporsi Lampu & Fisik Tarik Tali Interaktif:**
  - Menerapkan SVG lampu `viewBox="0 0 240 340"` dengan ukuran seimbang terhadap kartu form (`lg:h-[390px] lg:w-[280px]`), kerucut cahaya `#cone-fade`, pendar latar `200vmax`, serta interaksi tarik tali (`onPointerDown`/`onPointerMove`/`onPointerUp` + animasi pegas `requestAnimationFrame`) dan klik.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta tangkapan layar desktop (`1280×800`) dan mobile (`375×812`), lalu memublikasikan ulang ke `openbot.site`.
- **[2026-12-01] Halaman Login Lampu Tarik Interaktif & Logo Menyatu (Opsi B):**
  - Merombak `LoginView.jsx` menjadi tata letak 2 kolom di desktop (kiri: `PullCordLamp` SVG interaktif dengan tali & bandul memantul, kerucut cahaya hangat, dan pendar latar belakang; kanan: kartu login kaca buram `bg-[#161D2C]/[0.58] backdrop-blur-xl`) dan bertumpuk rapi di mobile.
  - Menghapus kotak putih besar di belakang logo dan menampilkan simbol merah transparan (`logo-afhiat-farma-symbol.png`) bersanding dengan teks putih `Apotek Afhiat Farma` langsung di atas kartu kaca gelap, dengan kondisi awal lampu MATI (`TARIK TALI UNTUK MENYALAKAN`) lalu menyala memunculkan form `Masuk ke Dasbor` + tombol lihat/sembunyikan password + CTA merah crimson `#DC2626` (`TARIK LAGI UNTUK MEMATIKAN`).
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, login `ADM-01` di browser, serta tangkapan layar desktop (`1280×800` kondisi MATI & MENYALA) dan mobile (`375×812`), lalu memublikasikan ulang ke `openbot.site`.
- **[2026-12-01] Perbaikan Latar Gelap Studio & Pendar Cahaya Halus di Halaman Login:**
  - Mengganti latar `/login` di `LoginView.jsx` menjadi latar gelap studio (`#0B0D11` dengan `radial-gradient` hangat lembut) agar menyatu dengan konsep lampu tarik (foto apotek tetap digunakan di halaman dalam setelah login).
  - Memperhalus kerucut cahaya lampu SVG (`linearGradient` + `feGaussianBlur` + `radialGradient` aura) agar pudar halus tanpa garis potong di bawah, serta memperbesar proporsi lampu agar seimbang dengan kartu login.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta tangkapan layar desktop (`1280×800` kondisi MATI & MENYALA) dan mobile (`375×812`), lalu memublikasikan ulang ke `openbot.site`.
- **[2026-12-01] Penyempurnaan Sebaran Cahaya Natural Lampu Login:**
  - Menghapus lingkaran aura di sekitar kap lampu (`lamp-shade-aura`) serta kontainer bulat di belakang lampu yang sempat memunculkan batas lingkaran terlihat, dan menggantinya dengan `radial-gradient` latar penuh yang menyatu mulus serta kerucut sorotan cahaya SVG (`stdDeviation="2.5"`) yang pudar natural ke bawah.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta tangkapan layar desktop (`1280×800`) dan mobile (`375×812`), lalu memublikasikan ulang ke `openbot.site`.
- **[2026-12-01] Penyesuaian Proporsi Lampu & Fisik Tarik Tali Interaktif:**
  - Menerapkan SVG lampu `viewBox="0 0 240 340"` dengan ukuran seimbang terhadap kartu form (`lg:h-[390px] lg:w-[280px]`), kerucut cahaya `#cone-fade`, pendar latar `200vmax`, serta interaksi tarik tali (`onPointerDown`/`onPointerMove`/`onPointerUp` + animasi pegas `requestAnimationFrame`) dan klik.
  - Memverifikasi `./check.sh`, `./scripts/test-api.sh` (26/26 PASS), build `dist-static/`, serta tangkapan layar desktop (`1280×800`) dan mobile (`375×812`), lalu memublikasikan ulang ke `openbot.site`.
- Uji fallback: saat layanan AI Python dimatikan, halaman Pengadaan memakai
  `MovingAverage_Fallback` dan chatbot menampilkan pesan fallback resmi (tanpa crash).

## Catatan & Batasan

- Harga jual `PRD043`–`PRD062` bernilai 0 sesuai `database/seed.sql` (kolom harga tidak
  tersedia pada dataset stok masuk/keluar); dapat dilengkapi lewat Edit Produk.
- Metrik evaluasi model berasal dari data simulasi 30 hari (`genai/HANDOFF_AI.md` bagian 1).
- `backend/database/apotek.db` adalah berkas hasil build; file ini dapat dihapus lalu dibuat ulang
  dengan `npm run bootstrap` di folder `backend/`.
