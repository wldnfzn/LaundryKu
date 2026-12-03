# UI/UX Specification
## Sistem Manajemen Laundry Terpadu (Owner Web Base & Pegawai App Base)

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | UI/UX Specification Sistem Manajemen Laundry Terpadu |
| Versi | 1.0 (Draf) |
| Tanggal | 3 Desember 2026 |
| Referensi | [DESIGN.md](./DESIGN.md), [HLD](./HLD_Sistem_Manajemen_Laundry.md) (13 Layar Stitch AI), [API Specification](./API_Specification.md) |
| Stitch Project ID | `8723465151831231863` |

---

## 1. Sistem Token Visual (Light & Dark Mode)

### 1.1 Palet Warna

| Token | Light Mode (Owner & Pegawai) | Dark Mode (Khusus Owner Web Base) | Fungsi |
|---|---|---|---|
| `--bg-canvas` | `#F8FAFC` | `#0F172A` | Latar belakang utama layar |
| `--bg-surface` | `#FFFFFF` | `#1E293B` | Kartu, tabel, modal, dan form input |
| `--text-primary` | `#18181B` | `#F8FAFC` | Teks utama dan angka transaksi (bukan hitam murni) |
| `--text-secondary` | `#64748B` | `#94A3B8` | Label kolom, metadata waktu, teks bantuan |
| `--border-hairline` | `#E2E8F0` | `#334155` | Garis pemisah 1px antar-baris dan batas input |
| `--accent-primary` | `#0F766E` | `#14B8A6` | Aksen tunggal untuk CTA utama, tab aktif, focus ring |
| `--status-success` | `#15803D` | `#22C55E` | Status Lunas, Aman, Selesai |
| `--status-warning` | `#B45309` | `#F59E0B` | Status Selisih, Express/Quick, Belum Diambil 1x24 Jam |
| `--status-danger` | `#B91C1C` | `#EF4444` | Status Terlambat, Error, Tolak, Stok Kritis |

> [!NOTE]
> **Pegawai App Base** menggunakan **Light Mode saja** agar keterbacaan tetap maksimal di bawah lampu outlet. **Owner Web Base** menyediakan **toggle Light/Dark Mode** di top bar; kedua mode wajib memenuhi rasio kontras minimum WCAG AA (4.5:1 teks normal, 3:1 teks besar).

### 1.2 Tipografi & Skala Spasi
- **Display & Body:** `Geist` (Sans-Serif). Ukuran body minimum di Pegawai App Base adalah `14px` (1rem); judul seksi `18px-22px` dengan ketebalan `600-700`.
- **Angka & Kode:** `Geist Mono` wajib untuk seluruh nominal Rupiah, berat timbangan (`kg`), jumlah potong (`pcs`), `orderCode`, dan jam shift agar rata kanan sejajar di tabel dan struk.
- **Skala Spasi & Radius:** Kelipatan `4px` / `8px`. Radius tombol & input `8px`, radius kartu & modal `12px`. Tanpa efek glow maupun glassmorphism.

---

## 2. Spesifikasi UX: Owner Web Base (React 19 + Vite + Tailwind CSS)

### 2.1 Struktur Shell & Navigasi
- **Desktop (`>= 1024px`):** Sidebar kiri tetap `240px` (8 menu: *Dashboard, Keuangan, Stok & Opname, Operasional, Katalog & Diskon, Tim & Shift, Pusat Persetujuan, Perangkat*) + Top Bar berisi pemilih global outlet (`Semua Outlet`, `Outlet 1`, `Outlet 2`, `Outlet 3`), toggle Light/Dark Mode, dan tombol Keluar.
- **Tablet/Mobile (`< 768px`):** Sidebar berubah menjadi slide-over drawer; tabel lebar menggunakan scroll horizontal internal pada pembungkus tabel tanpa merusak lebar halaman.

### 2.2 Perilaku Komponen Utama Owner
- **Dashboard (`715ac1bc8dac4994aa1d37b707e5dda9`):** 5 kartu metrik teratas memperbarui angka otomatis saat pemilih outlet diubah. Panel Peringatan Operasional menautkan tiap item (mis. selisih kas atau selisih potong) langsung ke halaman detail terkait.
- **Katalog, Harga Outlet & Diskon (`d0cbb20715714a34981cd8b61ce4d86d`):** Layanan yang sudah pernah dipakai pada order menonaktifkan tombol Hapus Permanen dan menampilkan aksi *Nonaktifkan* dengan tooltip penjelasan. Pada tab Diskon, toggle *Tidak Bisa Digabung* menampilkan badge peringatan ringkas.
- **Tim & Shift (`fcdaf4aca3f94fb7b4b17fbd6bdfed49`):** Mendukung input jam shift lintas tengah malam (mis. `22:00 - 06:00`) dengan indikator otomatis *(+1 hari)*. Jadwal mingguan dapat disimpan sebagai template dan diterapkan ke minggu berikutnya dalam 1 klik.
- **Pusat Persetujuan (`370678c4e41945cbafcfd2acf3a0b2a4`):** Setiap pengajuan menampilkan perbandingan nilai *Sebelum* dan *Sesudah*, alasan pegawai, serta tombol *Setujui* (`#0F766E`) dan *Tolak* (`#B91C1C`) dengan konfirmasi singkat.

---

## 3. Spesifikasi UX: Pegawai App Base (React Native + Expo SDK 57)

### 3.1 Ergonomi & Header Status Permanen
- **Target Sentuh:** Seluruh tombol aksi, tab, item daftar, dan stepper memiliki tinggi dan lebar sentuh minimum `48x48 dp`.
- **Header Status Permanen:** Selalu menempel di bagian atas di semua tab, menampilkan:
  1. Nama Outlet (`Outlet 1`)
  2. Shift Aktif & Jam (`Shift 2: 16.00-23.00`)
  3. Status Koneksi & Two-Layer Draft (`Tersinkron` hijau / `Draf Lokal Tersimpan` kuning / `Menunggu Sinkronisasi (N)` kuning)
  4. Pengingat Opname (badge muncul bila `isOpnameDueToday = true`)
- **Bottom Tab Bar:** Maksimal 4 tab utama: **Kasir**, **Scan QR**, **Antrean**, **Stok & Shift**.

### 3.2 Alur & Interaksi Layar Pegawai

#### A. Login Outlet & Buka Shift (`5ab849f62d124318a21c45dbd645e2d7`)
- Validasi `deviceId` dilakukan otomatis di latar belakang saat aplikasi dibuka. Jika ditolak, tampilkan layar blokir dengan kode `deviceId` agar Owner dapat mendaftarkannya.
- Layar Buka Shift menampilkan daftar posisi dan nama pegawai terjadwal. Ketuk *Ganti* di sebelah nama untuk memilih pengganti dari daftar pegawai aktif; baris yang diganti ditandai tag *Pengganti* sebelum tombol *Konfirmasi Tim & Buka Shift* aktif.

#### B. Kasir POS Tablet (`f4bfd5f0c5e04fef87e240df3927b51d`)
- **Input Berat & Total Potong (On-screen Numpad):** Mengetuk kolom *Berat (kg)* atau *Total Potong (pcs)* tidak memunculkan keyboard sistem Android, melainkan membuka **On-screen Numpad besar** di area input sebelah kiri (tombol angka `0-9`, `.`, `Hapus`, dan tombol stepper `+/-` berukuran `>= 52dp`) sehingga ringkasan keranjang di kolom kanan tetap terlihat penuh.
- **Multi-Diskon Berurutan:** Daftar diskon tampil sebagai kartu pilihan yang dapat dicentang. Urutan centang menentukan urutan perhitungan (`1 -> 2 -> 3`). Jika kasir mencentang diskon bertanda *Tidak Bisa Digabung*, diskon lain otomatis tidak dapat dipilih (atau sistem menampilkan pesan penolakan inline jika sudah ada diskon lain terpilih).
- **Autosave Draft:** Setiap perubahan input langsung disimpan ke Lapisan 1 (local storage) dalam `<= 300ms` dengan indikator halus *"Draf tersimpan"* di header.

#### C. Scan QR & Hitung Ulang `Dikemas` (`8677389ce01944488c079e66b3d7b206`)
- **Kamera Kontinu + Feedback Audio/Haptic:** Saat QR terbaca, perangkat memutar **bunyi beep pendek + getar tunggal (haptic)** dan langsung membuka kartu order. Jika terjadi konflik versi (`409`) atau penolakan (`400`/`403`), perangkat memutar **nada error + getar ganda** dan menampilkan pesan error jelas beserta tombol *Muat Ulang Status*.
- **Satu Ketukan Pindah Tahap:** Jika tahap berikutnya bukan `Dikemas`, layar hanya menampilkan satu tombol utama besar (`>= 56dp`): *Pindah ke [Nama Tahap]*. Setelah tersimpan, kartu menutup dalam `800ms` dan kamera siap memindai label berikutnya.
- **Gerbang Wajib Hitung Ulang (`Dikemas`):** Panel hitung ulang otomatis terbuka dengan tombol `-` dan `+` besar (`>= 48dp`). Jika angka fisik berbeda dari `jumlahItemTerima`, dropdown **Alasan Selisih** otomatis muncul dan tombol konfirmasi tetap nonaktif sampai alasan dipilih.

#### D. Antrean Produksi & Belum Diambil 1x24 Jam (`fa1158f611474a94b30fb40b51b09715`)
- Diurutkan dari estimasi selesai terdekat; order `Express` dan `Quick` memiliki badge warna `#B45309` di sisi kiri atas kartu.
- Tab **Belum Diambil** menampilkan jumlah order yang melewati 1x24 jam sejak notifikasi siap diambil dikirim, lengkap dengan tombol 1 ketukan **Kirim Pengingat WhatsApp** yang langsung membuka tautan `wa.me`.

#### E. Stok, Stock Opname & Tutup Shift (`f0a5817c05594fd39403a6d502508f4c`)
- Form Stock Opname menampilkan stok sistem dan input fisik per bahan; selisih kuantitas dan Rupiah terhitung langsung di layar tanpa kolom toleransi.
- Form Tutup Shift meminta input `Kas Fisik` lewat numpad besar, lalu menampilkan ringkasan `Kas Sistem` vs `Kas Fisik` dan `Selisih Kas` sebelum konfirmasi tutup shift.

---

## 4. Layout Cetak Thermal (Kertas Struk Biasa 58mm / 80mm)

```text
================================
     [NAMA LAUNDRY] - OUTLET 1
     Jl. Contoh Alamat Outlet
================================
Order : OUT1-20261203-0142
Tgl   : 03/12/2026 16:20
Kasir : Rina (Shift 2)
Plg   : Ibu Maya (0812-xxxx)
--------------------------------
1. Cuci Kering Setrika (One Day)
   2.4 kg (Tagih 3.0 kg) | 12 pcs
                       Rp 30.000
2. Suits (Reguler) | 2 pcs
                       Rp 35.000
--------------------------------
Subtotal             : Rp 65.000
Diskon 1 (Promo 10%) :-Rp  6.500
Diskon 2 (Pot. 5rb)  :-Rp  5.000
TOTAL AKHIR          : Rp 53.500
Bayar (QRIS - DP)    : Rp 35.000
SISA TAGIHAN         : Rp 18.500
--------------------------------
Est. Selesai: 04/12/2026 16:20
================================
```

**Format Label QR Produksi (Dicetak Terpisah di Kertas Struk Biasa):**
```text
================================
       [ ** EXPRESS ** ]
================================
        +---------------+
        |  [ QR CODE ]  |
        |   (Besar &    |
        |   Terpusat)   |
        +---------------+
     OUT1-20261203-0142-K9
--------------------------------
Pelanggan : Ibu Maya
Layanan   : CKS + Suits
Berat/Pcs : 2.4 kg / 14 pcs
Est. Sls  : 04/12 16:20
Kantong   : 1 dari 1
================================
```
*Catatan cetak:* Pada layanan `Reguler` atau `One Day`, baris penanda paling atas menampilkan nama kecepatan standar; pada `Express` atau `Quick`, dicetak tebal dengan kotak pemisah agar langsung terlihat saat disortir.

---

## 5. Tiga Status Wajib & Aksesibilitas

| Aspek | Ketentuan Implementasi |
|---|---|
| **Loading State** | Skeletal shimmer sesuai dimensi kartu/tabel (Owner Web & Pegawai App). |
| **Empty State** | Ikon relevan sederhana (bukan emoji), judul ringkas, dan 1 tombol aksi (mis. *Belum ada pengajuan persetujuan*). |
| **Error State** | Pesan error spesifik + tombol *Coba Lagi*; pada POS, draf lokal tetap aman dan tidak terhapus saat error jaringan. |
| **Keyboard & Focus (Web)** | Seluruh tombol, input, modal (`Escape` untuk tutup), dan tab dapat dioperasikan dengan keyboard dengan indikator fokus `#0F766E` / `#14B8A6`. |
| **Animasi** | Transisi `150ms-200ms` pada modal & ketukan tombol; berhenti/disederhanakan bila `prefers-reduced-motion` aktif. |
