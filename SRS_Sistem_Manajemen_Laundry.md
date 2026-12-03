# Software Requirements Specification (SRS)
## Sistem Manajemen Laundry Terpadu (Owner Web Base & Pegawai App Base)

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | SRS Sistem Manajemen Laundry Terpadu |
| Versi | 1.0 (Draf) |
| Tanggal | 3 Desember 2026 |
| Referensi Utama | [BRD_Sistem_Manajemen_Laundry.md](./BRD_Sistem_Manajemen_Laundry.md) (v1.4) dan [issues/prd.md](./issues/prd.md) |
| Cakupan | Fase 1, Fase 2, dan Fase 3 untuk 3 Outlet |

---

## 1. Pendahuluan

### 1.1 Tujuan
Dokumen Software Requirements Specification (SRS) ini menjabarkan kebutuhan perangkat lunak secara rinci, terukur, dan dapat diuji untuk **Sistem Manajemen Laundry Terpadu**. Dokumen ini menjadi acuan teknis bagi tim pengembang (frontend, mobile, backend) dan tim pengujian (QA) agar sistem yang dibangun sesuai dengan kebutuhan bisnis di BRD dan keputusan produk di PRD.

### 1.2 Ruang Lingkup Perangkat Lunak
Sistem terdiri dari tiga komponen utama yang terhubung pada satu basis data terpusat untuk mengelola 3 outlet:
1. **Owner Web Base:** Single Page Application (SPA) berbasis **React 19 + Vite + Tailwind CSS** untuk pemantauan keuangan, stok, operasional, persetujuan, dan konfigurasi master data lintas outlet.
2. **Pegawai App Base:** Aplikasi Android native berbasis **React Native + Expo SDK 57** untuk operasional outlet (1 tablet kasir dan 1 HP produksi per outlet), dilengkapi **Two-Layer Offline/Server Autosave Draft** dan **Self-Hosted OTA Updates**.
3. **Backend API & Basis Data Terpusat:** Layanan API terpusat yang menangani logika bisnis, isolasi data per outlet, autentikasi, manajemen sesi shift, mesin status order/QR, sinkronisasi idempoten, penjadwalan pengingat, dan ekspor laporan.

### 1.3 Definisi dan Akronim

| Istilah | Definisi |
|---|---|
| SPA | Single Page Application, aplikasi web dengan pemuatan satu halaman utama |
| OTA | Over-The-Air Updates, mekanisme pembaruan kode aplikasi React Native tanpa instalasi APK ulang |
| ESC/POS | Protokol perintah standar untuk pencetakan pada printer thermal |
| Idempotency Key | Pengenal unik per permintaan agar pengiriman ulang akibat gangguan jaringan tidak menggandakan data |
| Optimistic Locking | Mekanisme pencegahan konflik penulisan bersamaan menggunakan nomor versi atau timestamp record |
| QR | Quick Response Code unik per order sebagai pengenal saat pembaruan status dan serah terima |
| HPP | Harga Pokok Penjualan, dihitung dari biaya pemakaian bahan baku laundry |

---

## 2. Deskripsi Umum

### 2.1 Perspektif Produk dan Arsitektur

```mermaid
flowchart LR
    OW["Owner Web Base (React 19 + Vite + Tailwind)"] -->|HTTPS REST/JSON| API["Backend API Terpusat"]
    PA["Pegawai App Base (React Native + Expo SDK 57)"] -->|HTTPS REST/JSON + Idempotency| API
    PA <-->|Lapisan 1: Draf Lokal| LDB["Penyimpanan Lokal Perangkat"]
    PA -->|Bluetooth ESC/POS| PRT["Printer Thermal 58mm/80mm"]
    PA -->|Kamera Native| QR["Scan Label QR Kertas Biasa"]
    PA -->|Deep Link| WA["Aplikasi WhatsApp Perangkat"]
    PA <-->|Expo Updates Protocol| OTA["Server Self-Hosted OTA"]
    API <--> DB["Basis Data Relasional Terpusat"]
    API --> CRON["Worker Penjadwal (Pengingat 1x24 Jam & Opname)"]
```

### 2.2 Fungsi Utama Produk
1. Autentikasi Owner pribadi dan satu akun pegawai bersama per outlet yang terikat pada perangkat terdaftar.
2. Pengaturan shift fleksibel dan penjadwalan tim per posisi kerja (Kasir, Pencuci, Penyetrika, Pengemas, Petugas Stok).
3. Pengelolaan katalog layanan fleksibel, harga khusus per outlet, aturan pembulatan kiloan, minimum order, dan diskon preset (multi-diskon berurutan dengan opsi tidak bisa digabung).
4. Transaksi kasir (POS), simpan draf lokal, cetak nota dan label QR kertas biasa, serta tautan WhatsApp.
5. Pembaruan status cucian satu ketukan via scan QR, hitung ulang item wajib saat tahap Dikemas, dan validasi serah terima.
6. Manajemen kas per shift (tanpa toleransi/persetujuan selisih), pengeluaran, piutang, dan laporan laba rugi sederhana.
7. Manajemen stok per outlet (tanpa transfer antaroutlet) dan stock opname terjadwal (tanpa toleransi/persetujuan selisih).
8. Dashboard gabungan/filter per outlet, pusat persetujuan Owner, ekspor Excel/PDF, dan jejak audit immutable.

### 2.3 Karakteristik Pengguna

| Pengguna | Hak Akses & Perangkat | Karakteristik Operasional |
|---|---|---|
| Owner | Akun pribadi di Web (laptop/desktop) dan browser HP | Mengakses laporan gabungan 3 outlet, melakukan konfigurasi, dan memberi persetujuan. |
| Pegawai Outlet | Satu akun bersama per outlet di 1 tablet + 1 HP Android terdaftar | Kemampuan teknologi beragam; bekerja di lingkungan basah/sibuk sehingga butuh tombol besar dan alur scan cepat. |

### 2.4 Asumsi dan Batasan Sistem
- Setiap outlet memiliki 1 tablet Android (kasir), 1 HP Android (produksi), 1 printer thermal Bluetooth, timbangan manual, dan koneksi internet.
- Nilai berat kiloan dibaca dan diketik manual oleh pegawai; tidak ada integrasi langsung dengan timbangan digital.
- Data pelanggan dan katalog dasar dipakai bersama oleh 3 outlet, sedangkan transaksi order, kas, shift, tim, dan stok terisolasi per `outlet_id`.
- Pengambilan cucian hanya diizinkan di outlet asal tempat order dibuat.
- Tidak ada fitur transfer stok antaroutlet, payment gateway otomatis, aplikasi pelanggan, maupun integrasi WhatsApp Business API.

---

## 3. Kebutuhan Antarmuka Eksternal

### 3.1 Antarmuka Pengguna (UI)
- **Owner Web Base:** Antarmuka responsif berbasis web (React 19 + Tailwind CSS) dengan navigasi sidebar/header untuk Dashboard, Keuangan, Stok, Operasional, Katalog & Diskon, Tim & Shift, Perangkat, serta Pusat Persetujuan.
- **Pegawai App Base:** Antarmuka mobile Android (Expo SDK 57) dengan indikator permanen di layar utama yang menampilkan **Nama Outlet**, **Shift Aktif**, **Status Koneksi & Sinkronisasi Draf**, serta **Tim Bertugas**. Tombol aksi utama (Buat Order, Scan QR, Tutup Shift, Stock Opname) berukuran minimum 48x48 dp agar mudah diketuk.

### 3.2 Antarmuka Perangkat Keras
- **Printer Thermal Bluetooth (58mm dan 80mm):** Berkomunikasi melalui Bluetooth Serial/ESC-POS untuk mencetak nota transaksi dan label QR pada kertas struk biasa. Ukuran modul QR pada kertas 58mm harus cukup jelas untuk dipindai kamera HP pada jarak standar (10-20 cm).
- **Kamera Perangkat (Tablet/HP):** Digunakan oleh modul pemindai QR native untuk pembacaan kode QR secara kontinu.
- **Timbangan:** Tidak terhubung ke perangkat lunak; input berat dilakukan manual melalui keypad numerik di aplikasi.

### 3.3 Antarmuka Perangkat Lunak & Komunikasi
- **Protokol API:** HTTPS dengan payload JSON. Seluruh permintaan terautentikasi membawa token sesi (JWT/Bearer) dan header identifikasi perangkat (`X-Device-Id`) untuk aplikasi pegawai.
- **Idempotency:** Permintaan mutasi penting (buat order, pembayaran, perubahan status, tutup shift, simpan opname) wajib menyertakan `X-Idempotency-Key` (UUID v4 yang dibuat di perangkat).
- **WhatsApp Deep Link:** Menggunakan skema URL `https://wa.me/<nomor_hp>?text=<pesan_terenkode>` untuk membuka aplikasi WhatsApp di perangkat dengan isi pesan dari template Owner.
- **Self-Hosted OTA Server:** Aplikasi Pegawai memeriksa manifest pembaruan dari server OTA mandiri kompatibel Expo Updates saat aplikasi dibuka atau di latar belakang.

---

## 4. Kebutuhan Fungsional Sistem

### 4.1 Autentikasi, Perangkat, & Isolasi Outlet
- **SRS-AUTH-01:** Sistem harus menyediakan endpoint login terpisah untuk Owner (email/username + kata sandi) dan Akun Pegawai Bersama (kode outlet/username + kata sandi + `device_id`).
- **SRS-AUTH-02:** Sistem harus menolak login Akun Pegawai Bersama apabila `device_id` belum didaftarkan oleh Owner atau terdaftar pada outlet yang berbeda, dengan kode respons `403 Forbidden`.
- **SRS-AUTH-03:** Owner dapat mencabut akses `device_id` tertentu atau mengganti kata sandi akun bersama outlet, yang seketika membatalkan seluruh token sesi aktif pada perangkat terkait.
- **SRS-AUTH-04:** Sistem harus memblokir seluruh endpoint transaksi kasir, scan QR, dan stock opname apabila outlet tersebut tidak memiliki `sesi_shift` berstatus `OPEN`.

### 4.2 Manajemen Pegawai, Posisi, Shift Fleksibel, & Jadwal Tim
- **SRS-TIM-01:** Owner dapat membuat, mengubah, dan menonaktifkan data **Pegawai** (nama, nomor HP, status aktif) dan **Posisi Kerja** (awal: Kasir, Pencuci, Penyetrika, Pengemas, Petugas Stok).
- **SRS-TIM-02:** Owner dapat menambah, mengubah, dan menonaktifkan definisi **Shift** per outlet (nama shift, jam mulai, jam selesai). Sistem harus mendukung jumlah shift dinamis (1, 2, 3, atau lebih) dan rentang jam yang melewati tengah malam (contoh: 16.00-23.00 atau 22.00-06.00).
- **SRS-TIM-03:** Owner dapat menyusun jadwal tim berdasarkan kombinasi `(outlet_id, tanggal, shift_id, posisi_id) -> pegawai_id[]` dan menyimpannya sebagai template mingguan berulang. Satu posisi dapat diisi oleh lebih dari satu pegawai.
- **SRS-TIM-04:** Saat membuka shift di Pegawai App Base, sistem menampilkan jadwal tim yang sesuai. Pegawai wajib mengonfirmasi tim dan mengisi `modal_awal` sebelum sesi shift menjadi `OPEN`. Jika ada anggota berhalangan, pegawai dapat mengganti nama pada posisi tersebut; sistem mencatat `pergantian_tim` dan mengirim notifikasi peringatan ke Owner.
- **SRS-TIM-05:** Jika jadwal tim untuk shift tersebut belum diisi Owner, aplikasi mewajibkan pemilihan pegawai per posisi dari daftar pegawai aktif sebelum shift dapat dibuka.
- **SRS-TIM-06:** Untuk setiap aksi yang terikat ke suatu posisi (misalnya transaksi kasir ke posisi Kasir, atau pindah tahap ke posisi terkait), sistem otomatis mengatribusikan nama pegawai yang memegang posisi tersebut pada sesi shift aktif. Jika posisi diisi lebih dari satu pegawai, UI menampilkan modal pemilihan satu ketukan dari daftar pegawai di posisi tersebut saja.

### 4.3 Katalog Layanan, Harga Khusus Outlet, Pembulatan, & Diskon Preset
- **SRS-KAT-01:** Owner dapat melakukan operasi CRUD pada **Kategori Layanan**, **Layanan** (termasuk `satuan`: kg/pcs/pasang/m2, `wajib_hitung_item`: boolean, dan `tahapan_ids`), serta **Tingkat Kecepatan** (nama dan estimasi durasi dalam jam).
- **SRS-KAT-02:** Jika suatu layanan sudah pernah direferensikan oleh minimal satu order, permintaan hapus permanen harus ditolak dan sistem hanya mengizinkan perubahan status menjadi `nonaktif`.
- **SRS-KAT-03:** Owner dapat mengatur harga dasar per kombinasi `(layanan_id, kecepatan_id)` serta menimpanya dengan **Harga Khusus Outlet** `(outlet_id, layanan_id, kecepatan_id, harga)`. Jika harga khusus tidak ada, sistem memakai harga dasar.
- **SRS-KAT-04:** Owner dapat mengatur `minimum_berat` per kategori/layanan (default Daily Kiloan: 3 kg) dan `aturan_pembulatan_kiloan` di pengaturan sistem dengan pilihan: `EXACT` (tanpa pembulatan), `CEIL_0_5` (ke atas kelipatan 0,5 kg), atau `CEIL_1_0` (ke atas kelipatan 1 kg).
- **SRS-KAT-05:** Owner dapat membuat **Diskon Preset** dengan atribut: nama, jenis (`PERCENT` atau `FIXED`), nilai, cakupan (`ALL`, `CATEGORY`, `SERVICE`), daftar `outlet_id` berlaku, tanggal mulai-selesai, status aktif, dan flag `is_combinable` (bisa digabung atau tidak).
- **SRS-KAT-06:** Kalkulasi gabungan diskon pada satu order wajib memvalidasi bahwa diskon dengan `is_combinable = false` tidak dapat digabung dengan diskon lain. Jika valid, sistem menghitung potongan **secara berurutan** mengikuti indeks urutan pilihan kasir, di mana dasar perhitungan diskon ke-$n$ adalah sisa tagihan setelah diskon ke-$(n-1)$, dan total akhir minimum adalah `Rp0`.

### 4.4 Kasir (POS), Pembayaran, Cetak Thermal, & WhatsApp
- **SRS-POS-01:** Pegawai dapat mencari pelanggan berdasarkan potongan nama atau nomor HP, serta mendaftarkan pelanggan baru (nama wajib, nomor HP wajib, alamat opsional).
- **SRS-POS-02:** Dalam satu order, kasir dapat menambahkan satu atau lebih item layanan dari kategori yang berbeda.
- **SRS-POS-03:** Validasi input order:
  - Layanan bertipe kiloan (`satuan = kg`) wajib memiliki `berat_kg > 0` (input manual) dan `jumlah_item_terima >= 1` (integer total potong).
  - Layanan satuan wajib memiliki rincian `jumlah_item_terima >= 1` per potong (contoh: Suits = 2 potong, Sepatu = 2 potong).
- **SRS-POS-04:** Aplikasi hanya menampilkan diskon preset yang berstatus aktif, berada dalam rentang tanggal hari ini, sesuai dengan `outlet_id`, dan cocok dengan cakupan layanan pada order. Pegawai tidak diperbolehkan mengetik nominal/persentase diskon secara bebas.
- **SRS-POS-05:** Saat order disimpan, sistem membekukan (snapshot) harga satuan, aturan pembulatan, nilai diskon, estimasi selesai, dan menghasilkan `order_code` serta `qr_payload` unik.
- **SRS-POS-06:** Kasir dapat mencatat pembayaran awal (Lunas, DP, atau Bayar Saat Ambil) dengan metode `TUNAI`, `TRANSFER`, atau `QRIS`. Status pembayaran otomatis dihitung sebagai `BELUM_LUNAS`, `DP`, atau `LUNAS`.
- **SRS-POS-07:** Aplikasi menghasilkan perintah cetak ESC/POS (58mm/80mm) untuk mencetak struk nota pelanggan dan minimal 1 label QR pada kertas struk biasa, serta menyediakan fitur cetak ulang label dan cetak jumlah label sesuai banyaknya kantong cucian.
- **SRS-POS-08:** Aplikasi menyediakan tombol kirim tautan WhatsApp untuk nota digital, notifikasi cucian `Siap Diambil`, dan pengingat `Belum Diambil` menggunakan template pesan yang diatur Owner.

### 4.5 Two-Layer Offline/Server Autosave Draft & Sinkronisasi
- **SRS-OFF-01 (Lapisan 1 - Draf Lokal):** Setiap perubahan pada form pembuatan order di Pegawai App Base otomatis tersimpan secara lokal (local storage/SQLite) setiap ada perubahan input, sehingga jika aplikasi tertutup atau berpindah layar, draf order dapat dipulihkan.
- **SRS-OFF-02 (Lapisan 2 - Autosave Server & Antrean Retry):** Saat perangkat online, draf atau transaksi yang dikirim disinkronkan ke server dengan `X-Idempotency-Key`. Jika jaringan terputus sementara saat tombol simpan ditekan, transaksi masuk ke antrean kirim lokal berurutan dan ditandai `Menunggu Sinkronisasi`.
- **SRS-OFF-03:** Begitu koneksi pulih, aplikasi otomatis mengirim antrean secara FIFO tanpa memerlukan input ulang kasir. Server menjamin tidak ada duplikasi order untuk `X-Idempotency-Key` yang sama.

### 4.6 Mesin Status Pengerjaan (Scan QR), Hitung Ulang Item, & Pengambilan
- **SRS-QR-01:** Saat order memiliki lebih dari satu layanan dengan tahapan berbeda, sistem menyusun daftar tahapan gabungan secara berurutan dan melewati otomatis tahap yang tidak dimiliki suatu layanan.
- **SRS-QR-02:** Pada menu Scan QR di Pegawai App Base, pemindaian QR langsung menampilkan ringkasan order, tanda prioritas (`Express`/`Quick`), dan **satu tombol aksi utama** untuk memindahkan order ke tahap berikutnya. Setelah status tersimpan, tampilan kembali siap memindai QR berikutnya.
- **SRS-QR-03:** Sistem menyediakan pencarian manual berdasarkan `order_code` sebagai cadangan apabila label QR rusak/tidak terbaca.
- **SRS-QR-04:** Untuk mencegah konflik antarperangkat (tablet kasir dan HP produksi), pembaruan status menggunakan optimistic locking (`version`). Jika versi tidak cocok, server mengembalikan `409 Conflict` beserta status terbaru order.
- **SRS-QR-05 (Gerbang Hitung Ulang):** Perpindahan status menuju `Dikemas` wajib menyertakan `jumlah_item_kemas` per baris item. Jika `jumlah_item_kemas != jumlah_item_terima`, sistem mewajibkan `alasan_selisih`, tetap mengizinkan transisi status, namun membuat record `peringatan_selisih_item` untuk Owner.
- **SRS-QR-06:** Koreksi mundur satu tahap dapat dilakukan dengan memilih alasan koreksi dan tercatat di riwayat audit.
- **SRS-QR-07 (Gerbang Serah Terima):** Transisi ke `Diambil` harus ditolak (`400/403`) apabila `outlet_id` perangkat berbeda dengan `outlet_id` order atau status bayar belum `LUNAS`.
- **SRS-QR-08 (Pengingat 1x24 Jam):** Pekerja latar belakang (scheduler) memeriksa order berstatus `Siap Diambil` secara berkala. Jika waktu saat ini melewati `waktu_notif_siap_ambil + durasi_pengingat` (default 24 jam, dapat diubah Owner), status tampilan ditandai `Belum Diambil` dan muncul di daftar pengingat outlet.

### 4.7 Kas Shift & Keuangan
- **SRS-KEU-01:** Selama shift berlangsung, pegawai dapat mencatat pengeluaran kas kecil dari laci kas dengan kategori, nominal, keterangan, dan unggahan foto bukti.
- **SRS-KEU-02:** Saat tutup shift, kasir memasukkan `kas_fisik`. Sistem menghitung `kas_sistem = modal_awal + total_bayar_tunai_shift - total_pengeluaran_kas_shift` dan `selisih_kas = kas_fisik - kas_sistem`.
- **SRS-KEU-03:** Tidak ada batas toleransi maupun alur persetujuan untuk selisih kas; hasil selisih (positif/negatif/nol) langsung disimpan dan dikirim sebagai laporan/peringatan ke Owner.
- **SRS-KEU-04:** Owner dapat mencatat pengeluaran operasional outlet di luar kas laci (listrik, air, gas, sewa, gaji, perawatan mesin) beserta foto bukti.
- **SRS-KEU-05:** Sistem menyusun laporan **Laba Rugi Sederhana** per outlet dan gabungan 3 outlet untuk rentang periode tertentu: `Laba Bersih = Pendapatan - HPP Pemakaian Bahan - Total Pengeluaran Operasional`.

### 4.8 Stok Bahan & Stock Opname Terjadwal
- **SRS-STK-01:** Owner dapat mengelola master bahan dan menetapkan `stok_minimum` per outlet. Saldo stok tiap outlet dikelola terpisah tanpa transfer antaroutlet.
- **SRS-STK-02:** Pegawai dapat mencatat stok masuk (pembelian) beserta jumlah, harga beli, dan foto nota pembelian. Sistem memperbarui saldo stok dan harga beli terakhir bahan tersebut.
- **SRS-STK-03:** Owner dapat mengatur jadwal stock opname per outlet (harian, mingguan, bulanan, atau tanggal khusus), yang memicu notifikasi pengingat di aplikasi pegawai outlet terkait pada jadwalnya.
- **SRS-STK-04:** Saat menyimpan stock opname, sistem menghitung `selisih_qty = stok_fisik - stok_sistem` dan `selisih_rupiah = selisih_qty * harga_beli_terakhir`. Stok sistem langsung disesuaikan ke `stok_fisik` tanpa toleransi dan tanpa menunggu persetujuan Owner, sementara laporan selisih ditampilkan ke Owner.
- **SRS-STK-05:** Jika saldo stok bahan berada pada atau di bawah `stok_minimum`, sistem memicu peringatan stok minimum di dashboard Owner dan aplikasi outlet terkait.

### 4.9 Dashboard, Laporan, Ekspor, Persetujuan, & Jejak Audit
- **SRS-RPT-01:** Owner Web Base menampilkan ringkasan real-time (omzet, order masuk/selesai/terlambat/belum diambil, saldo kas, daftar peringatan) dengan filter `Semua Outlet` atau per `outlet_id`.
- **SRS-RPT-02:** Owner dapat melihat dan mengekspor ke format **Excel (.xlsx)** dan **PDF (.pdf)** untuk laporan: Omzet, Kas Shift, Piutang, Laba Rugi Sederhana, Stok & Stock Opname, Order & Selisih Item, Kinerja Pegawai, Pemakaian Diskon, Pergantian Tim, dan Pelanggan.
- **SRS-RPT-03:** Pengajuan pembatalan order (yang sudah melewati tahap Diterima), refund, dan perubahan jumlah item pasca-cetak nota masuk ke **Pusat Persetujuan Owner** dengan status `PENDING`, `APPROVED`, atau `REJECTED`.
- **SRS-AUD-01:** Setiap aksi sensitif (ubah katalog/harga/diskon, pembatalan, refund, ubah jumlah item, koreksi mundur status, pergantian tim, selisih kas, selisih opname) wajib menulis log ke tabel audit yang bersifat append-only (tidak dapat diubah/dihapus).

### 4.10 Self-Hosted OTA Updates
- **SRS-OTA-01:** Pegawai App Base dikonfigurasi mengarah ke URL endpoint Self-Hosted OTA Server untuk memeriksa pembaruan bundle JS/aset sesuai `runtimeVersion` aplikasi.
- **SRS-OTA-02:** Pembaruan OTA diterapkan pada restart aplikasi berikutnya agar tidak mengganggu transaksi kasir atau proses scan yang sedang berjalan.

---

## 5. Kebutuhan Data dan Integritas

### 5.1 Entitas Utama & Kunci Relasi
- **Outlet:** `id`, `nama`, `alamat`, `no_wa`, `durasi_pengingat_jam` (default 24), `jadwal_opname_rule`.
- **AkunPegawaiBersama & Perangkat:** `outlet_id`, `username`, `password_hash`, `device_id`, `nama_perangkat`, `is_active`.
- **Pegawai, Posisi, Shift, JadwalTim, SesiShift:** Menghubungkan `outlet_id`, `shift_id`, `posisi_id`, `pegawai_id`, `waktu_buka`, `waktu_tutup`, `modal_awal`, `kas_fisik`, `selisih_kas`.
- **Katalog (Kategori, Layanan, Kecepatan, HargaDasar, HargaOutlet, TahapanLayanan):** Mendukung soft-disable (`is_active`), `is_combinable` pada Diskon.
- **Order, ItemOrder, OrderDiskon, Pembayaran, RiwayatStatus:** Menyimpan `outlet_id`, `order_code`, `qr_payload`, `version` (optimistic locking), snapshot harga/diskon, `berat_kg`, `jumlah_item_terima`, `jumlah_item_kemas`, `alasan_selisih`, `waktu_notif_siap_ambil`.
- **StokOutlet, MutasiStok, StockOpname, DetailOpname, Pengeluaran:** Terisolasi per `outlet_id`.
- **AuditLog & PermintaanPersetujuan:** Menyimpan `actor_pegawai_id`, `device_id`, `outlet_id`, `entity`, `entity_id`, `before_json`, `after_json`, `created_at`.

### 5.2 Aturan Integritas Data
1. Penghapusan fisik dilarang untuk data master yang memiliki riwayat transaksi (Layanan, Kategori, Pegawai, Outlet, Pelanggan).
2. Seluruh nilai uang disimpan dalam tipe desimal/integer presisi tetap (tanpa floating-point biner) untuk menghindari galat pembulatan Rupiah.
3. Timestamp seluruh server disimpan dalam UTC dan ditampilkan dalam zona waktu lokal outlet (`Asia/Jakarta` / WIB).

---

## 6. Kebutuhan Non-Fungsional

| ID | Kategori | Spesifikasi |
|---|---|---|
| NFR-01 | Kinerja | Target waktu respons API transaksi kasir, pencarian pelanggan, dan pembaruan status QR `[ditetapkan saat desain teknis]`. Pembuatan ekspor PDF/Excel besar dilakukan secara asinkron atau dioptimalkan agar tidak memblokir UI. |
| NFR-02 | Keamanan | Komunikasi wajib HTTPS/TLS. Kata sandi di-hash menggunakan algoritma modern (bcrypt/Argon2). Token sesi memiliki masa berlaku dan dapat dicabut oleh Owner. |
| NFR-03 | Keandalan & Pemulihan | Cadangan basis data otomatis harian dengan retensi `[ditetapkan saat desain teknis]`. Draf lokal dan antrean retry pada Pegawai App Base menjamin nol kehilangan data saat koneksi terputus sementara. |
| NFR-04 | Konkurensi | Sistem harus menangani akses simultan dari minimal 6 perangkat pegawai (3 outlet x 2 perangkat) dan perangkat Owner secara bersamaan tanpa race condition pada status order maupun saldo kas. |
| NFR-05 | Kemudahan Pakai | Alur scan QR maksimal 2 ketukan (buka scan -> ketuk tombol tahap berikutnya). |
| NFR-06 | Pemeliharaan | Kode bisnis inti (kalkulator harga/diskon, mesin status) dipisahkan dari lapisan UI agar dapat diuji secara terisolasi dan mudah dikembangkan untuk Fase Lanjutan. |

---

## 7. Matriks Ketertelusuran (Traceability Matrix)

| ID BRD | Modul PRD | ID SRS | Kategori Uji (Testing) |
|---|---|---|---|
| OW-01 s.d. OW-05, OP-01 s.d. OP-09 | Dashboard, Operasional & Audit | SRS-RPT-01 s.d. 03, SRS-AUD-01 | Integration & E2E |
| FN-01 s.d. FN-08, KS-14 | Kas Shift & Keuangan | SRS-KEU-01 s.d. 05 | Unit, Integration & E2E |
| ST-01 s.d. ST-08, SO-01 s.d. SO-07 | Stok & Stock Opname | SRS-STK-01 s.d. 05 | Unit & Integration |
| LY-01 s.d. LY-11, DS-01 s.d. DS-06, AB-01 s.d. AB-04 | Katalog & Kalkulasi Harga/Diskon | SRS-KAT-01 s.d. 06 | Unit & Integration |
| TM-01 s.d. TM-07, SH-01 s.d. SH-05, AB-17 s.d. AB-20 | Autentikasi, Perangkat & Shift/Tim | SRS-AUTH-01 s.d. 04, SRS-TIM-01 s.d. 06 | Unit, Integration & E2E |
| KS-01 s.d. KS-15, NF-03, NF-08 | Kasir POS, Draft Offline & Thermal | SRS-POS-01 s.d. 08, SRS-OFF-01 s.d. 03 | Unit, Integration & E2E |
| PR-01 s.d. PR-10, AB-13 s.d. AB-16, AB-21 | Mesin Status QR & Hitung Ulang | SRS-QR-01 s.d. 08 | Unit, Integration & E2E |
| NF-01 s.d. NF-13 | Arsitektur & Self-Hosted OTA | SRS-OTA-01 s.d. 02, NFR-01 s.d. 06 | Integration & Operasional |
