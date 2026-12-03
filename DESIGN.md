# Design System: Sistem Manajemen Laundry Terpadu

## 1. Visual Theme & Atmosphere
Draft design direction (belum ada panduan brand khusus dari Owner). Antarmuka operasional harian dengan kepadatan seimbang (Density 6, Variance 3, Motion 3): bersih, terang, dan sangat mudah dibaca di lingkungan outlet yang sibuk maupun saat Owner memantau 3 cabang dari laptop. Nuansa terinspirasi dari kebersihan linen segar dan ketertiban ruang kerja operasional, tanpa dekorasi berlebihan.

## 2. Color Palette & Roles
- **Linen Canvas** (#F8FAFC) : Latar belakang utama aplikasi (Slate-50), nyaman di mata untuk penggunaan shift panjang.
- **Pure Surface** (#FFFFFF) : Permukaan kartu, tabel, form input, dan panel utama.
- **Charcoal Ink** (#18181B) : Teks utama dan angka transaksi (Zinc-900, bukan hitam murni).
- **Muted Slate** (#64748B) : Teks sekunder, label kolom, metadata waktu, dan keterangan.
- **Hairline Border** (#E2E8F0) : Garis pemisah tipis 1px antar-bagian dan batas input.
- **Deep Teal** (#0F766E) : Warna aksen tunggal (saturasi terkendali) untuk tombol aksi utama (CTA), status aktif, dan fokus input.
- **Semantic Status (Hanya untuk status operasional nyata):**
  - Sukses / Lunas (#15803D)
  - Peringatan / Selisih / Express (#B45309)
  - Bahaya / Terlambat / Error (#B91C1C)

## 3. Typography Rules
- **Display & Headings:** `Geist` (Sans-Serif) : Track-tight, hierarki lewat ketebalan (600-700) dan kontras warna, tanpa huruf kapital berlebihan.
- **Body & Labels:** `Geist` (Sans-Serif) : Minimum 14px (1rem) di mobile/tablet agar mudah dibaca pegawai di area produksi.
- **Numbers, Prices, Weights & Timestamps:** `Geist Mono` (Monospace) : Wajib untuk seluruh angka Rupiah, berat timbangan (kg), jumlah potong (pcs), kode order, dan jam shift agar sejajar rapi dalam tabel dan struk.
- **Banned:** `Inter`, font serif dekoratif pada dashboard maupun POS.

## 4. Component Stylings
* **Buttons:** Datar tanpa efek glow. Tombol aksi utama memakai warna Deep Teal (#0F766E) dengan teks putih kontras tinggi (WCAG AA+). Pada Pegawai App Base, tombol utama berukuran minimal 48px agar mudah diketuk dengan tangan basah. Radius konsisten 8px (bukan pill penuh untuk semua tombol).
* **Cards & Containers:** Radius 12px dengan border 1px (#E2E8F0) dan bayangan sangat tipis atau datar. Digunakan hanya untuk mengelompokkan data yang berbeda, bukan kotak dekoratif seragam.
* **Inputs & Forms:** Label jelas di atas input, teks bantuan opsional, pesan error merah di bawah input. Fokus ring menggunakan Deep Teal (#0F766E).
* **Tables & Lists:** Baris tabel memiliki pemisah tipis horizontal, angka rata kanan menggunakan `Geist Mono`, dan status menggunakan badge teks ringkas tanpa glow.
* **Loaders & States:** Skeletal loader sesuai bentuk kontainer, serta selalu menyediakan Empty State, Loading State, dan Error State yang jelas.

## 5. Layout Principles
- **Owner Web Base (Desktop):** Tata letak sidebar kiri tetap (240px) untuk navigasi modul + area kerja utama dengan pemilih outlet di bar atas (`Semua Outlet` / `Outlet 1` / `Outlet 2` / `Outlet 3`). Pada layar sempit (< 768px), sidebar beralih ke menu drawer.
- **Pegawai App Base (Tablet/Mobile):** Header status permanen di atas (Nama Outlet, Shift Aktif, Tim Bertugas, Status Sinkronisasi Draft) dan navigasi bawah (Bottom Tab) dengan maksimal 4 menu utama (Kasir, Scan QR, Antrean, Stok & Shift). Tanpa scroll horizontal.

## 6. Motion & Interaction
- Transisi halus dan cepat (150ms-200ms) untuk umpan balik ketukan tombol, pembukaan modal hitung ulang, dan konfirmasi scan QR. Menghormati `prefers-reduced-motion`. Tidak ada animasi dekoratif mengambang.

## 7. Anti-Patterns (Banned)
- Dilarang menggunakan gradien biru-ungu atau efek neon/glow.
- Dilarang menggunakan glassmorphism berlebihan pada banyak komponen sekaligus.
- Dilarang menggunakan pure black (`#000000`) atau font `Inter`.
- Dilarang menampilkan angka statistik atau testimoni palsu di antarmuka.
- Dilarang menggunakan emoji sebagai ikon UI utama.
- Dilarang menggunakan karakter em dash pada teks antarmuka.
