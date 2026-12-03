# High-Level Design (HLD)
## Sistem Manajemen Laundry Terpadu (Stitch AI Design & UI Architecture)

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | HLD Sistem Manajemen Laundry Terpadu |
| Versi | 1.1 (Lengkap - 13 Layar Stitch AI) |
| Tanggal | 3 Desember 2026 |
| Referensi | [BRD](./BRD_Sistem_Manajemen_Laundry.md) (v1.4), [PRD](./issues/prd.md), [SRS](./SRS_Sistem_Manajemen_Laundry.md) (v1.0), [SAD](./SAD_Sistem_Manajemen_Laundry.md) (v1.0) |
| Stitch Project ID | `8723465151831231863` (*Sistem Manajemen Laundry Terpadu (HLD)*) |
| Stitch Design System | `assets/efae83355c1f426fbbc8ce419b4edd66` (dari [DESIGN.md](./DESIGN.md)) |

> [!NOTE]
> Desain visual ini dibuat sebagai **draft without direction** karena belum ada panduan brand spesifik dari Owner. Palet warna, tipografi, dan komponen masih dapat disesuaikan sebelum masuk tahap implementasi frontend/mobile.

---

## 1. Tujuan High-Level Design (HLD)

Dokumen HLD ini menjembatani kebutuhan arsitektur pada SAD dan spesifikasi pada SRS menjadi rancangan antarmuka tingkat tinggi, peta navigasi, alur interaksi antarlayar, serta purwarupa visual yang dihasilkan melalui **Google Stitch AI**.

---

## 2. Sistem Desain (Design System)

Sistem desain didefinisikan di [DESIGN.md](./DESIGN.md) dan telah diunggah ke Stitch AI sebagai Design System `assets/efae83355c1f426fbbc8ce419b4edd66`:

- **Atmosfer:** Operasional harian yang bersih, terang, dan fokus pada keterbacaan angka transaksi (Density 6, Variance 3, Motion 3).
- **Palet Warna (Maksimal 2-3 Inti + 1 Aksen):**
  - Latar Utama (`Linen Canvas`): `#F8FAFC` (dipilih agar nyaman dilihat pegawai selama shift 8 jam).
  - Permukaan Kartu/Tabel (`Pure Surface`): `#FFFFFF` dengan border `1px` `#E2E8F0` (menggantikan bayangan berat agar hierarki tetap datar dan rapi).
  - Teks Utama (`Charcoal Ink`): `#18181B` dan Teks Sekunder (`Muted Slate`): `#64748B` (memenuhi kontras WCAG AA+ tanpa hitam murni `#000000`).
  - Aksen Tunggal (`Deep Teal`): `#0F766E` (khusus CTA utama, tab aktif, dan focus ring).
  - Status Semantik: Sukses/Lunas (`#15803D`), Peringatan/Selisih/Express (`#B45309`), Bahaya/Terlambat (`#B91C1C`).
- **Tipografi:** `Geist` untuk judul dan label (minimum `14px` di perangkat outlet), serta `Geist Mono` untuk seluruh angka Rupiah, berat timbangan (`kg`), jumlah potong (`pcs`), kode order, dan jam shift agar sejajar rapi dalam tabel dan nota.

---

## 3. Peta Navigasi & Hierarki Layar

### 3.1 Owner Web Base (React 19 + Vite + Tailwind CSS)

```mermaid
flowchart LR
    Login["Login Owner"] --> Shell["App Shell (Sidebar 240px + Outlet Switcher)"]
    Shell --> Dash["1. Dashboard Utama"]
    Shell --> Keu["2. Keuangan & Laba Rugi"]
    Shell --> Stok["3. Stok & Stock Opname"]
    Shell --> Ops["4. Operasional & Selisih Item"]
    Shell --> Kat["5. Katalog, Harga & Diskon"]
    Shell --> Tim["6. Pegawai, Posisi & Jadwal Shift"]
    Shell --> Appr["7. Pusat Persetujuan & Audit"]
    Shell --> Dev["8. Perangkat Terdaftar"]
```

### 3.2 Pegawai App Base (React Native + Expo SDK 57)

```mermaid
flowchart TD
    Gate["Login Outlet + Validasi Device ID"] --> ShiftGate{"Shift Aktif?"}
    ShiftGate -- "Belum" --> BukaShift["Layar Buka Shift (Konfirmasi/Ganti Tim + Modal Awal)"]
    ShiftGate -- "Sudah" --> Tabs["App Shell (Header Permanen + 4 Bottom Tabs)"]
    BukaShift --> Tabs
    Tabs --> T1["Tab 1: Kasir POS (Two-Layer Draft + Thermal QR)"]
    Tabs --> T2["Tab 2: Scan QR (Status Satu Ketukan + Hitung Ulang Dikemas)"]
    Tabs --> T3["Tab 3: Antrean Produksi & Belum Diambil 1x24 Jam"]
    Tabs --> T4["Tab 4: Stok, Stock Opname & Tutup Shift"]
```

---

## 4. Rancangan Layar Utama (Generated via Stitch AI)

Seluruh layar di bawah ini dihasilkan di proyek Stitch **`8723465151831231863`** menggunakan Design System `assets/efae83355c1f426fbbc8ce419b4edd66`.

### 4.1 Dashboard Utama Owner Web Base
- **Stitch Screen ID:** `715ac1bc8dac4994aa1d37b707e5dda9`
- **Target Perangkat:** Desktop (`2560x2652`)
- **Struktur Komponen:**
  - **Sidebar Kiri Tetap (240px):** Navigasi 8 modul (*Dashboard, Keuangan, Stok & Opname, Operasional, Katalog & Diskon, Tim & Shift, Pusat Persetujuan, Perangkat*). Pada layar `< 768px`, sidebar berubah menjadi menu drawer.
  - **Top Bar:** Pemilih global outlet (`Semua Outlet`, `Outlet 1`, `Outlet 2`, `Outlet 3`) dan tanggal aktif.
  - **Baris Metrik Utama:** 5 kartu metrik (*Omzet Hari Ini*, *Order Masuk*, *Terlambat*, *Belum Diambil 1x24 Jam*, *Saldo Kas*) dengan angka rata kanan `Geist Mono`.
  - **Area Tengah (2 Kolom):** Grafik batang perbandingan omzet 3 outlet di kiri, dan Panel Peringatan Operasional di kanan (menampilkan selisih kas shift, selisih stock opname tanpa toleransi, selisih jumlah potong saat dikemas, dan stok bahan di bawah minimum).
  - **Area Bawah:** Tabel Daftar Order Aktif Terbaru dengan pemisah baris `1px` `#E2E8F0`.

### 4.2 Kasir POS Pegawai App Base (Tablet)
- **Stitch Screen ID:** `f4bfd5f0c5e04fef87e240df3927b51d`
- **Target Perangkat:** Tablet Android (`2560x2168`)
- **Struktur Komponen:**
  - **Header Status Permanen:** Menampilkan `Outlet 1`, `Shift 2 (16.00-23.00)`, `Tim Bertugas`, dan indikator status **Two-Layer Draft** (*Draf Tersinkron* / *Menunggu Sinkronisasi*).
  - **Kolom Kiri (Input Order):** Pencarian/daftar pelanggan, 4 tab kategori (*Daily Kiloan min 3kg*, *Premium Satuan*, *Shoes & Bags*, *Households*), 4 pilihan kecepatan (*Reguler*, *One Day*, *Express*, *Quick*), serta input manual `Berat Timbangan (kg)` dan `Total Jumlah Potong (pcs)` dengan tombol stepper minimal `48px`.
  - **Kolom Kanan (Keranjang & Pembayaran):** Rincian item, pemilih **Multi-Diskon Preset** (tanpa input ketik bebas, dihitung berurutan), status bayar (*Lunas*, *DP*, *Bayar Saat Ambil*) + metode (*Tunai*, *Transfer*, *QRIS*), serta tombol aksi utama `Simpan & Cetak Nota + Label QR Bluetooth`.
  - **Navigasi Bawah:** 4 tab utama (*Kasir*, *Scan QR*, *Antrean*, *Stok & Shift*).

### 4.3 Scan QR & Hitung Ulang Tahap Dikemas (Mobile)
- **Stitch Screen ID:** `8677389ce01944488c079e66b3d7b206`
- **Target Perangkat:** HP Android Produksi (`780x1970`)
- **Struktur Komponen:**
  - **Header Permanen:** Menampilkan `Outlet 1`, `Shift 2`, dan pemegang posisi aktif (contoh: `Pengemas: Sari`).
  - **Area Atas:** Viewfinder kamera pemindai QR label kertas struk + input pencarian nomor order manual sebagai cadangan jika label rusak.
  - **Area Tengah:** Kartu ringkasan order terpindai (`ORD-2026-0142`), badge `Express` (`#B45309`), layanan dan berat (`4.5 kg`), serta jumlah potong awal saat diterima (`15 pcs`).
  - **Panel Bawah (Gerbang Hitung Ulang):** Stepper plus/minus berukuran besar (`>= 48px`) untuk input jumlah fisik, dropdown `Alasan Selisih` yang wajib diisi jika angka berbeda dari catatan awal, serta satu tombol besar `#0F766E` (`Konfirmasi & Pindah ke Dikemas`).

### 4.4 Login Owner Web Base (Desktop)
- **Stitch Screen ID:** `1f769b86cc864b56ba94d6a33e95c21d`
- **Target Perangkat:** Desktop (`2560x2048`)
- **Struktur Komponen:** Kartu autentikasi tunggal di atas `#F8FAFC` dengan input Email/Username, Kata Sandi, pesan error inline, dan tombol CTA `#0F766E` (*Masuk ke Panel Owner*). Tanpa statistik atau testimoni fiktif.

### 4.5 Keuangan & Laba Rugi Sederhana (Owner Web Base)
- **Stitch Screen ID:** `cbb9c80e6ca549a9ac2e255b10a84a33`
- **Target Perangkat:** Desktop (`2560x2646`)
- **Struktur Komponen:** Filter outlet & periode + tombol *Ekspor Excel* / *Ekspor PDF*, ringkasan Laba Rugi Sederhana (`Pendapatan - HPP Bahan - Pengeluaran Operasional = Laba Bersih`), rincian pemasukan per metode bayar (*Tunai, Transfer, QRIS*), tabel Kas Shift & Selisih Kas (tanpa toleransi), tab Pengeluaran Operasional (dengan foto bukti), serta Daftar Piutang beserta umurnya.

### 4.6 Stok Bahan & Stock Opname (Owner Web Base)
- **Stitch Screen ID:** `718c1f07421042c7aa54b189c40382af`
- **Target Perangkat:** Desktop (`2560x3280`)
- **Struktur Komponen:** Pengaturan jadwal stock opname per outlet, tabel master stok bahan (termasuk status di bawah minimum), tabel hasil stock opname (stok sistem, fisik, selisih kuantitas, selisih Rupiah tanpa toleransi, alasan, petugas), serta panel perbandingan pemakaian teoritis vs aktual.

### 4.7 Operasional & Selisih Item (Owner Web Base)
- **Stitch Screen ID:** `28ae63ed17c544548c623b68a73b50cb`
- **Target Perangkat:** Desktop (`2560x2344`)
- **Struktur Komponen:** Filter status (*Semua, Terlambat, Belum Diambil 1x24 Jam, Selisih Hitung Ulang*), tabel order real-time, panel detail riwayat tahap per pegawai & perangkat, tab Laporan Selisih Jumlah Item saat Dikemas, serta tab Rekap Kinerja Pegawai per tahap.

### 4.8 Katalog Layanan, Harga Outlet & Diskon (Owner Web Base)
- **Stitch Screen ID:** `d0cbb20715714a34981cd8b61ce4d86d`
- **Target Perangkat:** Desktop (`2560x2048`)
- **Struktur Komponen:** 3 tab utama: (1) Katalog Layanan & Harga (4 kategori, 4 kecepatan, harga dasar vs Harga Khusus Outlet 1/2/3, soft-disable); (2) Aturan Pembulatan (`EXACT`, `CEIL_0_5`, `CEIL_1_0`), minimum order, dan pemetaan tahapan ke posisi kerja; (3) Diskon Preset dengan status aktif dan flag *Tidak Bisa Digabung*.

### 4.9 Pegawai, Posisi, Shift & Jadwal Tim (Owner Web Base)
- **Stitch Screen ID:** `fcdaf4aca3f94fb7b4b17fbd6bdfed49`
- **Target Perangkat:** Desktop (`2560x3824`)
- **Struktur Komponen:** Pengelolaan daftar nama pegawai (tanpa akun login) dan posisi kerja, pengaturan shift fleksibel lintas tengah malam (`08.00-16.00`, `16.00-23.00`, atau custom), matriks jadwal tim harian/mingguan dengan simpan template berulang, serta riwayat pergantian tim saat buka shift.

### 4.10 Pusat Persetujuan, Jejak Audit & Perangkat Terdaftar (Owner Web Base)
- **Stitch Screen ID:** `370678c4e41945cbafcfd2acf3a0b2a4`
- **Target Perangkat:** Desktop (`2560x2048`)
- **Struktur Komponen:** 3 tab: (1) Antrean Persetujuan (pembatalan order, refund, ubah jumlah potong pasca-cetak dengan tombol *Setujui* / *Tolak*); (2) Manajemen Akun Bersama & Perangkat Terdaftar untuk 3 outlet (ganti kata sandi, cabut sesi, dan cabut akses `device_id`); (3) Tabel Jejak Audit Append-Only.

### 4.11 Login Outlet & Buka Shift - Konfirmasi Tim (Pegawai App Base)
- **Stitch Screen ID:** `5ab849f62d124318a21c45dbd645e2d7`
- **Target Perangkat:** Tablet Android (`2560x2048`)
- **Struktur Komponen:** Status verifikasi `device_id` & shift yang akan dibuka, daftar tim terjadwal per posisi dengan tombol *Ganti Nama* bila berhalangan, input *Modal Awal Kas* (`Geist Mono`), dan tombol utama `#0F766E` (*Konfirmasi Tim & Buka Shift*).

### 4.12 Antrean Produksi & Daftar Belum Diambil 1x24 Jam (Pegawai App Base)
- **Stitch Screen ID:** `fa1158f611474a94b30fb40b51b09715`
- **Target Perangkat:** HP Android (`780x2576`)
- **Struktur Komponen:** 2 tab (*Antrean Produksi* dan *Belum Diambil*), filter per tahap, pengurutan otomatis dari estimasi selesai terdekat dengan badge `Express`/`Quick` (`#B45309`), serta tombol cepat kirim pengingat WhatsApp dan serah terima.

### 4.13 Stok, Stock Opname & Tutup Shift (Pegawai App Base)
- **Stitch Screen ID:** `f0a5817c05594fd39403a6d502508f4c`
- **Target Perangkat:** HP Android (`780x2316`)
- **Struktur Komponen:** 3 tab (*Stock Opname*, *Stok Masuk*, *Kas & Tutup Shift*), pengingat jadwal opname, form input fisik opname dengan hitung selisih otomatis tanpa toleransi dan alasan selisih, catat kas kecil dengan foto bukti, serta form Tutup Shift (input kas fisik).

---

## 5. Pemetaan Layar ke Layanan Backend (UI-to-API Mapping)

| Layar / Modul UI | Operasi Utama | Endpoint / Layanan Backend Terkait |
|---|---|---|
| Login & Buka Shift (App) | Login akun bersama + `device_id`, konfirmasi/ganti tim, input modal awal | Auth & Device Guard, Shift & Attribution Service |
| Kasir POS (App) | Cari pelanggan, hitung harga/pembulatan/diskon, simpan order idempoten, cetak ESC/POS | Catalog & Pricing Engine, Order Creation (`X-Idempotency-Key`) |
| Scan QR & Hitung Ulang (App) | Ambil detail order via QR, pindah tahap (`version`), validasi hitung ulang `Dikemas`, serah terima `Diambil` | Order State Machine (Optimistic Locking) |
| Stok & Tutup Shift (App) | Catat stok masuk, input stock opname terjadwal, hitung kas fisik & selisih kas | Finance & Inventory Service |
| Dashboard & Laporan (Web) | Ringkasan gabungan/filter outlet, grafik omzet, peringatan, ekspor Excel/PDF | Reporting & Export Service |
| Katalog, Tim & Persetujuan (Web) | CRUD katalog/harga outlet/diskon, jadwal tim, setujui/tolak pembatalan/ubah item | Catalog Manager, Shift Planner, Approval & Audit Service |

---

## 6. Standar Status UI, Responsivitas, & Aksesibilitas

1. **Tiga Status Wajib di Setiap Layar Data:**
   - **Loading State:** Menggunakan skeletal shimmer sesuai dimensi kartu/tabel (tanpa spinner generik di seluruh layar).
   - **Empty State:** Menampilkan pesan kontekstual dan satu tombol aksi yang relevan (misalnya *"Belum ada order pada shift ini"* dengan tombol *"Buat Order Baru"*).
   - **Error State:** Menampilkan pesan error spesifik beserta tombol *Coba Lagi* (dan indikator penyimpanan draf lokal pada aplikasi pegawai).
2. **Aksesibilitas & Ergonomi Outlet:**
   - Target sentuh minimum `48x48 px` pada seluruh tombol kasir, stepper hitung ulang, dan aksi scan QR.
   - Navigasi keyboard (`Tab`, `Enter`, `Escape`) dan indikator fokus terlihat (`#0F766E`) pada Owner Web Base.
   - Kontras teks memenuhi rasio minimum WCAG AA (4.5:1 teks normal, 3:1 teks besar).
