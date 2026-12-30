# Aturan Bisnis DealDeck

Dokumen ini adalah satu-satunya sumber kebenaran untuk refaktor tiap tab dan implementasi Rust + SQLite.
Ubah dokumen ini dulu sebelum mengubah perilaku aplikasi.

## Visi & Target Pasar

- Aplikasi desktop kasir dan manajemen toko untuk **UMKM lokal Indonesia**.
- **Local-first**: Tauri, dengan rencana penyimpanan SQLite di sisi Rust.
- Dapat dikustomisasi sesuai kebutuhan toko. Tidak mengikat ke skema marketplace escrow.

## Bahasa & Format

- **Bahasa Indonesia** adalah bahasa utama: label UI, kalender Senin–Minggu, tanggal dengan locale `id-ID`.
- Mata uang default **Rupiah (`Rp.`)** dengan titik sebagai pemisah ribuan (`Rp. 1.250.000`).
- Semua format uang lewat satu helper terpusat (`src/format.js`: `CURRENCY_PREFIX`, `formatRupiah`, `formatCompactRupiah`), agar mudah diubah ke `Rp` atau multi-bahasa.
- Semua timeline memakai **jam sistem realtime (`new Date()`)**. Tidak ada tanggal yang ditanam di kode.

## Struktur Navigasi & Arsitektur Tab

| Grup | Menu | ID rute |
| --- | --- | --- |
| `MENU` | Dashboard, Laporan, Produk, Pelanggan | `dashboard`, `report`, `products`, `consumer` |
| `KEUANGAN` | Pesanan (menampung modul **Faktur** sementara), Transaksi | `orders`, `invoices`, `transactions` |
| `ALAT` (menempel di kiri bawah) | Pengaturan, **Sampah**, Ulasan, Bantuan | belum ada, `trash`, belum ada, belum ada |

- `Pesanan` dipisahkan dari `Transaksi`.
- Kartu `Upgrade Pro` dihapus. Posisinya digantikan grup `ALAT`.
- `Sampah`: soft delete 30 hari sebelum hapus permanen.

## Aturan Bisnis per Modul

### Dashboard

- **Aktivitas Produk Terbaru:** 3 produk dengan record transaksi paling baru (transaksi terbaru paling kiri), lengkap dengan harga satuan dan omzet `Mingguan / Bulanan`.
- **Aktivitas Pesanan & Omzet:** rentang `Mingguan / Bulanan`; 3 mode: `Pesanan`, `Omzet`, `Bandingkan` (dua metrik sejajar, dua sumbu Y). Yang disorot selalu hari ini atau bulan ini.
- **Agenda Harian** dan **Tugas** adalah **dua entitas berbeda**:
  - Agenda Harian: alur kerja hari itu. Masuk laporan mingguan. Bisa diulang setiap minggu.
  - Tugas: pengingat bertanggal (bulanan). Masuk laporan bulanan, dan ikut laporan mingguan bila jatuh pada minggu berjalan.
- **Kalender:**
  - Tepat 1 warna penanda per tanggal; banyak catatan per tanggal.
  - Cek performa harian: `Pesanan`, `Omzet`, `Pengeluaran / Restock`.
  - Detail tanggal menampilkan `Tugas` (atas) lalu `Agenda Harian` (bawah).
- **Daftar Tugas aktif:** hanya bulan berjalan. Tugas bulan sebelumnya otomatis hilang dari Dashboard, tetapi **tetap tersimpan** di arsip dan Kalender. Urutan: disematkan, belum selesai, lalu selesai (dicoret). Maksimal 5 di kartu.
- **Progres Restock:** hanya memantau progres dan estimasi waktu tunggu. Semua CRUD barang dan restock ada di tab `Produk`.

### Produk (rencana implementasi berikutnya)

- Wajib punya **`cost_price` (HPP)** per kategori dan per produk untuk menghitung laba kotor.
- Status **Aktif / Nonaktif** yang transparan.
- `rating` dan `reviewCount` **read-only** dari ulasan pelanggan terverifikasi. Bukan input admin, dan tidak boleh menyalin angka stok.

### Transaksi, Pesanan & Faktur (rencana berikutnya)

- Pencatatan restock langsung terhubung ke `Transaksi` agar mudah diaudit dan diubah.
- `Pesanan` menaungi `Faktur`.
- `Payout Balance` (konsep escrow) diganti menjadi Saldo Kas / Rekening yang relevan untuk UMKM.

### Soft Delete & Sampah (rencana berikutnya)

- Penghapusan data penting masuk ke menu **Sampah** (grup `ALAT`).
- Dihapus permanen otomatis setelah **30 hari**.

### Keputusan Tertunda

- Pencarian global dan notifikasi di header kanan atas.
- Multi-role atau satu admin lokal. Ditentukan saat masuk modul Alat / Pengaturan.

## Status Implementasi

| Tab | Status |
| --- | --- |
| Dashboard | Selesai direvisi |
| Laporan | Menunggu audit & migrasi |
| Produk | Menunggu audit & migrasi |
| Pelanggan | Menunggu audit & migrasi |
| Pesanan | Menunggu audit & migrasi (baru halaman sementara) |
| Faktur | Menunggu audit & migrasi |
| Transaksi | Menunggu audit & migrasi |
| Sampah | Menunggu audit & migrasi (baru halaman sementara) |
| Pengaturan, Ulasan, Bantuan | Menunggu audit & migrasi |

Data masih tiruan dan hanya tersimpan di memori: perubahan hilang saat aplikasi ditutup.
Penghapusan saat ini permanen (dengan konfirmasi) sampai Sampah dibuat.

## Skema SQLite Awal (Draft)

| Tabel | Garis besar kolom |
| --- | --- |
| `store_settings` | `key`, `value` |
| `products` | `id`, `name`, `sku`, `category`, `price`, `cost_price`, `stock`, `threshold`, `is_active`, `supplier_id`, `deleted_at` |
| `suppliers` | `id`, `name`, `contact` |
| `customers` | `id`, `name`, `phone`, `email`, `city`, `deleted_at` |
| `orders` | `id`, `customer_id`, `ordered_at`, `status`, `total` |
| `invoices` | `id`, `order_id`, `issued_at`, `due_at`, `status`, `total` |
| `transactions` | `id`, `type`, `order_id`, `restock_id`, `amount`, `method`, `occurred_at`, `deleted_at` |
| `calendar_marks` | `date` (PK), `color` |
| `calendar_notes` | `id`, `date`, `title`, `content`, `created_at` |
| `daily_schedules` | `id`, `date`, `time`, `kind`, `title`, `place`, `note`, `repeat_weekly` |
| `tasks` | `id`, `title`, `due_at`, `icon`, `status`, `pinned` |
| `restocks` | `id`, `supplier_id`, `product_id`, `progress`, `eta_date`, `status` |
| `product_reviews` | `id`, `product_id`, `customer_id`, `rating`, `comment`, `verified`, `created_at` |
| `trash_items` | `id`, `table_name`, `record_id`, `payload`, `deleted_at`, `purge_at` |

Uang disimpan sebagai bilangan bulat Rupiah. Waktu disimpan sebagai ISO 8601 waktu lokal.
