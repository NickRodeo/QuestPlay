# QuestPlay - Sistem Manajemen Rental Game (PS / Xbox / PC)

Aplikasi web manajemen rental game di tempat (_on-site_) untuk mengelola operasional konsol PlayStation, Xbox, dan PC secara _real-time_.

## Fitur Utama

- **Live Per-Second Billing:** Perhitungan biaya berjalan setiap detik secara presisi tanpa pembulatan per jam.
- **Papan Perangkat Publik:** Pemantauan status seluruh unit (Tersedia, Dipesan, Dipakai, Dijeda, Maintenance) secara langsung tanpa perlu login.
- **Sistem Gamifikasi Member:** Akumulasi poin berbasis _ledger_, sistem _tier_ (Bronze, Silver, Gold), serta penyelesaian _quest_ harian/mingguan yang dapat ditukar hadiah.
- **Reservasi & F&B POS:** Pemesanan unit dengan batas waktu tahan (_hold time_), pemesanan jajanan ke unit, serta dukungan pembayaran tunai maupun _payment gateway_.

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express.js
- **Database:** MySQL (Prisma ORM)

---

## Progres Milestone

### Tahap 1 (20 November 2026) — Setup Fondasi & Arsitektur Proyek

- **Setup Backend Express.js:** Inisialisasi server REST API menggunakan Express.js beserta konfigurasi middleware keamanan dasar (`helmet`, `cors`, dan `dotenv`).
- **Inisialisasi Frontend React:** Pembuatan kerangka aplikasi Single Page Application (SPA) menggunakan React dan Vite untuk performa _development_ yang optimal.
- **Konfigurasi Styling Tailwind CSS:** Integrasi Tailwind CSS pada proyek frontend serta pembersihan template awal untuk persiapan antarmuka pengguna.

### Tahap 2 (27 November 2026) — Skema Database, API Autentikasi & Manajemen Unit

- **Perancangan & Seeding Database MySQL:** Penyusunan skema relasional menggunakan Prisma ORM (11 tabel inti meliputi pengguna, kategori, unit, sesi bermain, reservasi, ulasan, jajanan, pembayaran, dan shift kasir) beserta _seeder_ data awal.
- **Sistem Autentikasi & Hak Akses:** Implementasi registrasi member, login berbasis JSON Web Token (JWT), _password hashing_ (`bcryptjs`), serta middleware otorisasi untuk role `ADMIN`, `PEGAWAI`, dan `PELANGGAN`.
- **Manajemen Kategori & Unit Perangkat:** Pembuatan REST API CRUD untuk kategori tarif per jam, data unit beserta deskripsi dan tag lokasi, serta pengaturan status _maintenance_.

### Tahap 3 (3 Desember 2026) — Operasional POS Kasir, Portal Member & Admin, serta Pengamanan Anti-Spam

- **Live Per-Second Billing & Workstation Kasir**: Implementasi kontrol sesi bermain real-time (mulai, jeda, lanjut, pindah unit, dan berhenti) dengan sinkronisasi papan perangkat publik via Server-Sent Events (SSE), pencarian kode member otomatis, serta validasi shift aktif kasir sebelum transaksi berlangsung.
- **Reservasi Anti-Spam & Penalti No-Show**: Pembangunan alur reservasi unit di portal member dan check-in kasir dengan batas waktu tahan (_hold time_ 15–30 menit), jeda (_cooldown_) antar-reservasi, serta penalti pembekuan sementara bagi member yang melewati batas check-in (_no-show_).
- **F&B POS & Gamifikasi Quest**: Pemisahan jalur pesanan F&B antara _open-bill_ sesi bermain aktif dan pesanan mandiri wajib bayar di kasir (otomatis hangus dalam 15 menit jika belum dibayar untuk mencegah pesanan fiktif), serta sistem klaim dan verifikasi _reward code_ quest member oleh kasir.
- **Portal Manajemen Admin**: Pengembangan antarmuka admin untuk pengelolaan unit, katalog produk dan stok F&B, riwayat shift kasir, serta ringkasan laporan operasional.

### Tahap 4 (6 Desember 2026) — Otomatisasi Kupon Quest saat Checkout & Optimasi Transaksi Cloud Database

- **Penyederhanaan 3 Kategori Hadiah Quest**: Pembaruan skema `QuestClaim` (`rewardType`) serta perancangan ulang daftar misi member ke dalam 3 kategori hadiah utama: **Jam Bermain** (`PLAY_TIME`), **Gratis Snack** (`FREE_SNACK`), dan **Potongan Harga** (`DISCOUNT`).
- **Klaim & Potongan Kupon Otomatis di Meja Kasir**: Penambahan endpoint kupon tersedia milik member (`GET /api/quests/member/:memberId/available`) serta integrasi pemilih kupon langsung di modal pelunasan sesi bermain dan pesanan F&B mandiri, sehingga tagihan terpotong secara real-time dan kupon otomatis hangus saat lunas tanpa input kode manual.
- **Optimasi Transaksi & Antrean Cloud Database**: Penyesuaian batas waktu transaksi interaktif Prisma (`timeout: 15000`), paralelisasi pembaruan stok dan pencatatan klaim kupon via `Promise.all`, serta pemunculan pesanan berstatus `PENDING_PAYMENT` pada antrean F&B kasir untuk mendukung latensi database cloud (Aiven.io).
