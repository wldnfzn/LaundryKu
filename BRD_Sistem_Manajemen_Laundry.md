# Business Requirement Document (BRD)
## Sistem Manajemen Laundry Terpadu (Web & Aplikasi)

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | BRD Sistem Manajemen Laundry Terpadu |
| Versi | 1.4 (Final Draf) |
| Tanggal | 3 Desember 2026 |
| Pemilik Bisnis | [Nama Owner / Nama Usaha Laundry] |
| Penyusun | [Nama Analis Bisnis] |
| Status | Menunggu tinjauan dan persetujuan Owner |

> [!NOTE]
> Harga, durasi layanan, dan target KPI ditulis sebagai `[ditetapkan Owner]`. Nilai ini tidak dikunci di dokumen karena Owner akan mengaturnya sendiri lewat menu pengaturan sistem.

**Riwayat Perubahan**

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0 | 2 Desember 2026 | Draf awal |
| 1.1 | 2 Desember 2026 | Satu akun pegawai bersama; timbang berat dan hitung total potong untuk kiloan; hitung ulang saat Dikemas. |
| 1.2 | 3 Desember 2026 | 3 outlet; katalog layanan fleksibel (kategori, layanan, kecepatan); diskon preset dari Owner; tanpa toleransi dan tanpa persetujuan untuk selisih stock opname dan kas; jadwal stock opname diatur Owner; pengingat cucian belum diambil 1x24 jam; shift fleksibel; tim kerja per shift menggantikan pilih nama per perangkat; QR per order untuk status pengerjaan; item satuan dirinci dan dihitung ulang. |
| 1.3 | 3 Desember 2026 | Jam shift awal; perangkat per outlet; printer thermal sudah ada dan label QR dicetak di kertas biasa; harga khusus per outlet; satu order boleh memakai beberapa diskon; hitung item per potong; pengambilan hanya di outlet asal; tanpa transfer stok antaroutlet. |
| 1.4 | 3 Desember 2026 | Konfirmasi jam selesai Shift 2 pukul 23.00; perhitungan gabungan diskon secara berurutan; opsi penandaan diskon yang tidak bisa digabung. |

---

## 1. Ringkasan Eksekutif

Usaha laundry ini memiliki **3 outlet**. Transaksi, stok bahan, dan status cucian di tiap outlet masih dicatat terpisah (buku nota, catatan stok manual, pesan WhatsApp antarpegawai). Akibatnya Owner sulit mengetahui omzet, sisa stok, dan cucian yang terlambat di tiap outlet tanpa datang langsung.

Dokumen ini mendefinisikan kebutuhan bisnis untuk satu sistem dengan dua sisi:

1. **Pusat Kontrol Owner** (web dan aplikasi): memantau keuangan, stok, dan operasional ketiga outlet dari satu tempat, sekaligus mengatur katalog layanan, harga, diskon, shift, dan tim kerja.
2. **Pusat Kontrol Pegawai** (aplikasi): kasir, stock opname, dan pembaruan status cucian dengan memindai QR. Setiap outlet memakai **satu akun pegawai bersama**. Siapa mengerjakan apa ditentukan dari **jadwal tim per shift** yang disusun Owner.

Semua outlet memakai satu basis data, sehingga setiap transaksi yang dicatat pegawai langsung terlihat di laporan Owner.

---

## 2. Latar Belakang dan Masalah Saat Ini

| No | Masalah | Dampak ke Bisnis |
|---|---|---|
| M-01 | Nota ditulis tangan, rekap omzet dihitung manual di akhir hari | Rawan salah hitung, uang kas tidak cocok dengan nota |
| M-02 | Stok deterjen, pewangi, plastik, dan hanger tidak tercatat keluar-masuknya | Bahan habis mendadak, pemborosan tidak terdeteksi |
| M-03 | Status cucian hanya diketahui pegawai yang mengerjakan | Pelanggan menanyakan berulang kali, cucian terlambat tidak ketahuan |
| M-04 | Pengeluaran operasional (listrik, air, gas, gaji) tidak tercatat rapi | Owner tidak tahu laba bersih yang sebenarnya |
| M-05 | Owner harus berkeliling ke 3 outlet untuk mengecek kondisi usaha | Waktu Owner tersita, sulit membandingkan kinerja antaroutlet |
| M-06 | Cucian hilang atau tertukar sulit dilacak | Klaim ganti rugi dan kehilangan kepercayaan pelanggan |
| M-07 | Tidak jelas siapa yang bertugas mencuci, menyetrika, atau menjaga kasir di tiap shift | Sulit menelusuri tanggung jawab saat ada masalah |

---

## 3. Tujuan Bisnis dan Indikator Keberhasilan

| ID | Tujuan Bisnis | Indikator Keberhasilan (KPI) | Target |
|---|---|---|---|
| TB-01 | Owner memantau 3 outlet dari jarak jauh | Owner membuka dashboard tanpa perlu datang ke outlet | `[ditetapkan Owner]` |
| TB-02 | Selisih kas terlihat setiap shift | Laporan selisih kas tersedia di setiap tutup shift | Setiap shift |
| TB-03 | Stok bahan tidak habis mendadak | Jumlah kejadian stok habis per bulan per outlet | `[ditetapkan Owner]` |
| TB-04 | Cucian selesai tepat waktu | Persentase order selesai sebelum estimasi selesai | `[ditetapkan Owner]` |
| TB-05 | Laba bersih diketahui setiap bulan | Laporan laba rugi per outlet dan gabungan tersedia otomatis | Setiap bulan |
| TB-06 | Cucian tidak hilang atau tertukar | Jumlah order dengan selisih jumlah item per bulan | `[ditetapkan Owner]` |
| TB-07 | Tanggung jawab kerja tercatat jelas | Setiap tahap pengerjaan tercatat atas nama anggota tim yang bertugas | Setiap order |

---

## 4. Ruang Lingkup

### 4.1 Termasuk dalam Lingkup (In Scope)

- Pengelolaan **3 outlet** dalam satu sistem, dengan laporan per outlet dan gabungan.
- Dashboard Owner berbasis web dan aplikasi mobile.
- **Katalog layanan fleksibel**: kategori, layanan, tingkat kecepatan, harga, satuan, minimum order, dan tahapan pengerjaan bisa ditambah, diubah, dan dihapus Owner.
- **Diskon preset**: Owner membuat daftar diskon, pegawai tinggal memilih.
- Modul keuangan: pemasukan, pengeluaran, kas per shift, laporan laba rugi sederhana.
- Modul stok per outlet: master bahan, stok masuk, pemakaian, stock opname terjadwal, peringatan stok minimum.
- Modul operasional: daftar order, status pengerjaan, order terlambat, cucian belum diambil.
- **Shift fleksibel dan jadwal tim per shift** (kasir, pencuci, penyetrika, dan posisi lain yang diatur Owner).
- **QR per order** yang dicetak di label cucian dan dipindai untuk memperbarui status.
- Penerimaan order: timbang berat dan hitung total potong (kiloan), rincian jumlah per item (satuan), serta hitung ulang saat dikemas.
- Nota cetak dan nota digital, notifikasi siap diambil, dan pengingat cucian belum diambil lewat tautan WhatsApp.
- Akun Owner dan satu akun pegawai bersama per outlet, dibatasi ke perangkat terdaftar.

### 4.2 Tidak Termasuk dalam Lingkup Rilis Pertama

| Item | Keterangan |
|---|---|
| Program member, poin, paket langganan | Belum ada, ingin ada nanti. Data pelanggan disimpan sejak awal agar siap dipakai di fase berikutnya. |
| Layanan antar-jemput | Belum berjalan dan belum diperlukan. |
| Kebijakan cucian yang tidak diambil dalam waktu lama | Belum ada kebijakan. Rilis pertama hanya menandai dan mengingatkan. |
| Aplikasi khusus pelanggan | Pemesanan online mandiri belum diperlukan. |
| Payment gateway otomatis | QRIS dicatat manual sebagai metode bayar. |
| Penggajian (payroll) dan absensi sidik jari | Jadwal tim hanya untuk pencatatan tanggung jawab kerja. |
| Akuntansi penuh (jurnal, neraca, pajak) | Cukup laba rugi sederhana. |
| Transfer stok antaroutlet | Tidak diperlukan. Stok tiap outlet dikelola sendiri. |
| Pengambilan cucian di outlet lain | Tidak diizinkan. Cucian hanya bisa diambil di outlet tempat order dibuat. |

---

## 5. Pemangku Kepentingan dan Pengguna

| Peran | Deskripsi | Akun | Perangkat | Kebutuhan Utama |
|---|---|---|---|---|
| Owner | Pemilik usaha, pengambil keputusan | Akun Owner (pribadi) | Web (laptop) dan aplikasi (HP) | Memantau 3 outlet; mengatur layanan, harga, diskon, shift, tim, dan jadwal stock opname |
| Pegawai | Kasir, pencuci, penyetrika, pengemas, dan petugas stok | Satu akun pegawai bersama per outlet | Per outlet: 1 tablet dan 1 HP terdaftar | Input order cepat, cetak nota dan QR, scan status, stock opname, tutup kas |
| Pelanggan | Pengguna jasa (tidak login ke sistem) | Tidak ada | WhatsApp / nota | Menerima nota, notifikasi siap diambil, dan pengingat |

### 5.1 Cara Kerja Akun Bersama dan Tim per Shift

```mermaid
flowchart TD
    A["Owner atur posisi kerja: Kasir, Pencuci, Penyetrika, Pengemas, dst."] --> B["Owner atur shift per outlet: nama dan jam"]
    B --> C["Owner susun jadwal tim: tanggal + shift + posisi = nama pegawai"]
    C --> D["Pegawai buka shift di tablet outlet"]
    D --> E["Aplikasi tampilkan tim yang dijadwalkan"]
    E --> F{"Ada yang berhalangan?"}
    F -- "Tidak" --> G["Konfirmasi tim"]
    F -- "Ya" --> H["Ganti nama di posisi itu, pergantian dicatat dan dilaporkan ke Owner"]
    H --> G
    G --> I["Setiap aksi otomatis tercatat atas nama anggota tim sesuai posisinya"]
```

1. Owner membuat satu akun pegawai untuk tiap outlet dan mendaftarkan perangkat yang boleh memakainya.
2. Owner mengelola **daftar pegawai** (bukan akun login) dan **daftar posisi kerja**. Posisi bisa ditambah, diubah, atau dihapus.
3. Owner menyusun **jadwal tim** per outlet, per tanggal, per shift: siapa kasirnya, siapa pencucinya, siapa penyetrikanya, dan seterusnya. Satu pegawai boleh memegang lebih dari satu posisi, dan satu posisi boleh diisi lebih dari satu pegawai.
4. Saat membuka shift, pegawai cukup mengonfirmasi tim yang tampil. Bila ada yang berhalangan, nama di posisi itu bisa diganti di tempat.
5. Pegawai **tidak perlu memilih nama** saat bekerja. Sistem mencatat aksi atas nama pemegang posisi yang sesuai:
   - Transaksi dan kas: atas nama **Kasir** shift itu.
   - Scan ke tahap Dicuci: atas nama **Pencuci**; ke tahap Disetrika: atas nama **Penyetrika**; dan seterusnya sesuai posisi yang dikaitkan ke tiap tahap.
   - Stock opname: atas nama **Petugas Stok** shift itu.
6. Bila satu posisi diisi lebih dari satu pegawai, aplikasi menampilkan pilihan nama dari posisi itu saja, cukup satu ketukan.

---

## 6. Proses Bisnis

### 6.1 Alur Order Cucian

```mermaid
flowchart TD
    A["Pelanggan datang membawa cucian"] --> B["Kasir cari atau daftarkan pelanggan"]
    B --> C["Pilih kategori, layanan, dan kecepatan"]
    C --> D{"Jenis layanan?"}
    D -- "Daily Kiloan" --> E["Timbang berat, input manual (kg), lalu hitung total potong (pcs)"]
    D -- "Satuan: Premium, Shoes and Bags, Households" --> F["Input jumlah per item, misalnya Tops 3, Dress 1"]
    E --> G["Tambah layanan lain dalam order yang sama bila ada"]
    F --> G
    G --> H["Pilih diskon dari daftar Owner bila ada"]
    H --> I["Sistem hitung total dan estimasi selesai"]
    I --> J{"Bayar sekarang?"}
    J -- "Lunas" --> K["Catat pembayaran"]
    J -- "Bayar saat ambil / DP" --> L["Catat sebagai piutang"]
    K --> M["Cetak nota dan label QR order"]
    L --> M
    M --> N["Order masuk antrean produksi"]
```

### 6.2 Tahapan Pengerjaan per Layanan

Tahapan tidak dikunci. Owner mengatur tahap mana yang berlaku untuk tiap layanan, dan bisa menambah tahap baru (misalnya "Treatment Noda"). Usulan awal:

| Kategori / Layanan | Tahapan Default |
|---|---|
| Daily Kiloan: Cuci Kering Lipat | Diterima, Dicuci, Dikeringkan, Dikemas, Siap Diambil, Diambil |
| Daily Kiloan: Cuci Kering Setrika | Diterima, Dicuci, Dikeringkan, Disetrika, Dikemas, Siap Diambil, Diambil |
| Daily Kiloan: Setrika Saja | Diterima, Disetrika, Dikemas, Siap Diambil, Diambil |
| Premium Satuan | Diterima, Dicuci, Dikeringkan, Disetrika, Dikemas, Siap Diambil, Diambil |
| Shoes & Bags | Diterima, Dicuci, Dikeringkan, Dikemas, Siap Diambil, Diambil |
| Households | Diterima, Dicuci, Dikeringkan, Dikemas, Siap Diambil, Diambil |

Setiap tahap dikaitkan ke satu posisi kerja (misalnya Dicuci ke Pencuci). Bila satu order berisi beberapa layanan dengan tahapan berbeda, order mengikuti gabungan tahapannya, dan tahap yang tidak berlaku untuk suatu layanan dilewati otomatis.

```mermaid
stateDiagram-v2
    [*] --> Diterima
    Diterima --> TahapProduksi : sesuai tahapan layanan
    TahapProduksi --> Dikemas : hitung ulang item
    Dikemas --> SiapDiambil
    SiapDiambil --> Diambil
    SiapDiambil --> BelumDiambil : lewat 1x24 jam
    BelumDiambil --> Diambil
    Diambil --> [*]
    Diterima --> Dibatalkan : persetujuan Owner
    Dibatalkan --> [*]
```

### 6.3 Pembaruan Status dengan QR

```mermaid
flowchart LR
    A["Pegawai buka menu Scan"] --> B["Arahkan kamera ke QR label"]
    B --> C["Layar tampilkan order dan satu tombol besar: Pindah ke tahap berikutnya"]
    C --> D{"Tahap berikutnya Dikemas?"}
    D -- "Tidak" --> E["Ketuk tombol, status tersimpan atas nama pemegang posisi"]
    D -- "Ya" --> F["Isi hitung ulang item dengan tombol plus/minus"]
    F --> G{"Sama dengan saat diterima?"}
    G -- "Sama" --> E
    G -- "Berbeda" --> H["Pilih alasan singkat, Owner menerima peringatan"]
    H --> E
    E --> B
```

Prinsip kemudahan untuk pegawai:
- Setelah status tersimpan, kamera langsung siap memindai order berikutnya.
- Pegawai tidak perlu mengetik, kecuali angka hitung ulang dan alasan selisih (pilihan cepat ditambah catatan opsional).
- Bila QR rusak atau tidak terbaca, order bisa dicari dengan nomor order.

### 6.4 Alur Stok Bahan

```mermaid
flowchart LR
    A["Pembelian bahan"] --> B["Catat stok masuk + biaya per outlet"]
    B --> C["Stok tersedia"]
    C --> D["Pemakaian dicatat"]
    D --> C
    C --> E["Stock opname sesuai jadwal dari Owner"]
    E --> F["Stok disesuaikan ke hasil hitung fisik"]
    F --> G["Selisih jumlah dan nilai rupiah tampil di laporan Owner"]
    C --> I{"Di bawah stok minimum?"}
    I -- "Ya" --> J["Peringatan ke Owner dan aplikasi outlet"]
```

### 6.5 Alur Kas per Shift

1. Shift dibuka di tablet outlet: konfirmasi tim dan input **modal awal kas**. Hanya ada satu shift aktif per outlet.
2. Semua pembayaran dari tablet dan HP outlet tercatat otomatis ke shift aktif.
3. Pengeluaran kecil dari laci kas dicatat dengan foto bukti.
4. Saat tutup shift, kasir menghitung uang fisik dan memasukkan jumlahnya.
5. Sistem menampilkan selisih kas ke Owner. Tidak ada toleransi dan tidak ada persetujuan; selisih berapa pun ditampilkan apa adanya.
6. Order yang masih dikerjakan berlanjut ke shift berikutnya dan dicatat atas nama tim shift berikutnya.

### 6.6 Pengambilan dan Pengingat

1. Saat order mencapai Siap Diambil, kasir mengirim notifikasi lewat tautan WhatsApp.
2. Bila **1x24 jam** setelah notifikasi dikirim cucian belum diambil, order masuk daftar **Belum Diambil**. Durasi ini bisa diubah Owner.
3. Pegawai bisa mengirim pengingat lewat tautan WhatsApp dari daftar tersebut. Setiap pengingat tercatat.
4. Kebijakan lanjutan (denda, penyimpanan, donasi) belum ada dan tidak termasuk rilis pertama.

---

## 7. Kebutuhan Bisnis: Pusat Kontrol Owner (Web & Aplikasi)

Prioritas memakai metode MoSCoW: **M** = Must have, **S** = Should have, **C** = Could have.

### 7.1 Dashboard

| ID | Kebutuhan | Prioritas |
|---|---|---|
| OW-01 | Ringkasan hari ini: omzet, order masuk, order selesai, order terlambat, cucian belum diambil, saldo kas | M |
| OW-02 | Tampilan gabungan 3 outlet dan filter per outlet | M |
| OW-03 | Grafik omzet harian, mingguan, dan bulanan, bisa dibandingkan antaroutlet | M |
| OW-04 | Daftar peringatan: stok di bawah minimum, selisih kas, selisih opname, selisih jumlah item, order terlambat, pergantian tim, permintaan persetujuan | M |
| OW-05 | Layanan terlaris dan pelanggan dengan transaksi terbanyak | C |

### 7.2 Keuangan

| ID | Kebutuhan | Prioritas |
|---|---|---|
| FN-01 | Melihat pemasukan per outlet, dipisah per metode bayar (tunai, transfer, QRIS) | M |
| FN-02 | Mencatat pengeluaran operasional per outlet dengan kategori (listrik, air, gas, sewa, gaji, perawatan mesin, lain-lain) dan foto bukti | M |
| FN-03 | Laporan kas per shift beserta selisih dan tim yang bertugas | M |
| FN-04 | Daftar piutang: order belum lunas beserta umurnya | M |
| FN-05 | Laporan laba rugi sederhana per outlet dan gabungan | M |
| FN-06 | Ekspor laporan ke Excel dan PDF | S |
| FN-07 | Menyetujui atau menolak pembatalan order dan refund | M |
| FN-08 | Perbandingan kinerja antarperiode (bulan ini vs bulan lalu) | C |

### 7.3 Stok

| ID | Kebutuhan | Prioritas |
|---|---|---|
| ST-01 | Mengelola master bahan: nama, satuan, harga beli terakhir, stok minimum per outlet | M |
| ST-02 | Melihat stok terkini dan riwayat keluar-masuk tiap bahan per outlet | M |
| ST-03 | Mengatur jadwal stock opname per outlet (harian, mingguan, bulanan, atau tanggal tertentu) | M |
| ST-04 | Melihat hasil setiap opname: stok sistem, stok fisik, selisih jumlah, selisih nilai rupiah, alasan, petugas | M |
| ST-05 | Menetapkan standar pemakaian bahan per layanan sebagai dasar pemakaian teoritis | S |
| ST-06 | Membandingkan pemakaian teoritis dengan pemakaian aktual hasil opname | S |
| ST-07 | Mencatat pembelian bahan dan pemasok | S |
| ST-08 | Notifikasi otomatis saat stok mencapai batas minimum | M |

### 7.4 Operasional

| ID | Kebutuhan | Prioritas |
|---|---|---|
| OP-01 | Melihat semua order beserta status terkini secara real-time, per outlet | M |
| OP-02 | Daftar order terlambat dan daftar cucian Belum Diambil | M |
| OP-03 | Riwayat lengkap tiap order: tahap, waktu, nama pegawai, posisi, dan perangkat | M |
| OP-04 | Rekap kinerja pegawai: jumlah order, kg, dan item per tahap per periode | S |
| OP-05 | Daftar order dengan selisih jumlah item antara saat diterima dan saat dikemas, beserta alasan | M |
| OP-06 | Mengatur durasi pengingat cucian belum diambil (awal: 1x24 jam) dan template pesan WhatsApp | M |
| OP-07 | Mengelola outlet: nama, alamat, nomor WhatsApp, jam operasional | M |
| OP-08 | Mencatat jadwal perawatan mesin cuci dan pengering | C |

### 7.5 Katalog Layanan dan Harga

| ID | Kebutuhan | Prioritas |
|---|---|---|
| LY-01 | Menambah, mengubah, menonaktifkan, dan menghapus **kategori layanan** | M |
| LY-02 | Menambah, mengubah, menonaktifkan, dan menghapus **layanan** di dalam kategori | M |
| LY-03 | Mengatur **tingkat kecepatan** (misalnya Reguler, One Day, Express, Quick) beserta estimasi durasinya, dan memilih kecepatan mana yang tersedia di tiap kategori | M |
| LY-04 | Mengatur harga per kombinasi layanan dan kecepatan | M |
| LY-05 | Mengatur satuan harga per layanan (kg, pcs, pasang, m²) | M |
| LY-06 | Mengatur minimum order per layanan atau kategori (awal: Daily Kiloan minimal 3 kg) | M |
| LY-07 | Mengatur tahapan pengerjaan per layanan dan posisi kerja untuk tiap tahap | M |
| LY-08 | Mengatur apakah layanan wajib hitung item (kiloan: total potong; satuan: jumlah per item) | M |
| LY-09 | Layanan yang sudah pernah dipakai di order hanya bisa dinonaktifkan, tidak terhapus permanen, agar riwayat order tetap utuh | M |
| LY-10 | Harga katalog berlaku sama di semua outlet sebagai harga dasar. Owner bisa menetapkan **harga khusus outlet** untuk layanan dan kecepatan tertentu; bila tidak diatur, outlet memakai harga dasar | M |
| LY-11 | Jumlah item dihitung **per potong** untuk semua layanan. Contoh: satu setel Suits (jas dan celana) = 2 potong, sepasang sepatu = 2 potong. Harga tetap mengikuti satuan harga yang diatur Owner per layanan | M |

Katalog awal yang akan dimasukkan ke sistem:

| Kategori | Kecepatan | Layanan |
|---|---|---|
| Daily Kiloan (minimal 3 kg) | Reguler, One Day, Express, Quick | Cuci Kering Lipat; Cuci Kering Setrika; Setrika Saja |
| Premium Satuan | Reguler, One Day, Express | Tops; Bottoms; Suits; Jacket; Dress; Gaun; Coat |
| Shoes & Bags | Reguler, One Day, Express | Nylon, Canvas & Rubber; Suede & Leather; Tas Non Leather Kecil; Tas Non Leather Besar; Tas Leather Kecil; Tas Leather Besar |
| Households | Reguler, One Day, Express | Bed Cover Single; Bed Cover Double; Pillow Case; Blanket; Bed Sheet Single; Bed Sheet Double; Doormats; Tablecloth; Towel |

Harga dan estimasi durasi tiap kombinasi: `[ditetapkan Owner di menu katalog]`.

### 7.6 Diskon

| ID | Kebutuhan | Prioritas |
|---|---|---|
| DS-01 | Membuat diskon preset: nama, jenis (persen atau nominal), nilai | M |
| DS-02 | Mengatur cakupan diskon: semua layanan, kategori tertentu, atau layanan tertentu | M |
| DS-03 | Mengatur outlet tempat diskon berlaku dan periode berlaku (tanggal mulai dan selesai) | M |
| DS-04 | Mengaktifkan dan menonaktifkan diskon kapan saja | M |
| DS-06 | Menandai diskon tertentu sebagai "tidak bisa digabung" dengan diskon lain | M |
| DS-05 | Melihat laporan pemakaian diskon: berapa kali dipakai dan total potongan per diskon | S |

### 7.7 Pegawai, Shift, dan Tim

| ID | Kebutuhan | Prioritas |
|---|---|---|
| TM-01 | Mengelola daftar pegawai: nama, nomor HP, status aktif | M |
| TM-02 | Mengelola posisi kerja (awal: Kasir, Pencuci, Penyetrika, Pengemas, Petugas Stok); bisa ditambah, diubah, dihapus | M |
| TM-03 | Mengelola shift per outlet: nama shift, jam mulai, jam selesai. Jumlah shift bebas (1, 2, atau lebih), bisa diubah kapan saja, dan boleh melewati tengah malam. Awal: Shift 1 08.00-16.00, Shift 2 16.00-23.00 | M |
| TM-04 | Menyusun jadwal tim per outlet, per tanggal, per shift, per posisi | M |
| TM-05 | Menyimpan jadwal sebagai template mingguan yang berulang, sehingga Owner tidak perlu mengisi setiap hari | S |
| TM-06 | Melihat riwayat pergantian tim yang dilakukan pegawai saat buka shift | M |
| TM-07 | Mengelola akun pegawai bersama per outlet (ganti kata sandi, cabut sesi) dan daftar perangkat terdaftar | M |

---

## 8. Kebutuhan Bisnis: Pusat Kontrol Pegawai (Aplikasi)

Semua fitur di bagian ini dipakai lewat akun pegawai bersama outlet. Pencatatan nama mengikuti jadwal tim (Bagian 5.1).

### 8.1 Shift dan Tim

| ID | Kebutuhan | Prioritas |
|---|---|---|
| SH-01 | Membuka shift: aplikasi menampilkan shift sesuai jam dan tim yang dijadwalkan; pegawai mengonfirmasi dan mengisi modal awal | M |
| SH-02 | Mengganti nama di posisi tertentu bila ada yang berhalangan; pergantian tercatat dan dilaporkan ke Owner | M |
| SH-03 | Bila belum ada jadwal untuk shift itu, pegawai memilih tim dari daftar pegawai sebelum mulai | M |
| SH-04 | Menutup shift: input kas fisik, sistem menampilkan selisih | M |
| SH-05 | Tim shift aktif selalu terlihat di layar utama | S |

### 8.2 Kasir

| ID | Kebutuhan | Prioritas |
|---|---|---|
| KS-01 | Mencari pelanggan berdasarkan nama atau nomor HP; mendaftarkan pelanggan baru | M |
| KS-02 | Membuat order berisi satu atau beberapa layanan: pilih kategori, layanan, kecepatan, parfum, catatan khusus | M |
| KS-03 | Daily Kiloan: wajib input berat manual dari angka timbangan dan total jumlah potong | M |
| KS-04 | Layanan satuan: input jumlah per item dalam hitungan potong (misalnya Tops 3, Suits 2 untuk jas dan celana, sepatu 2 untuk sepasang) | M |
| KS-05 | Memilih satu atau beberapa diskon dari daftar diskon aktif yang berlaku untuk outlet dan layanan tersebut; pegawai tidak bisa mengetik nilai diskon sendiri | M |
| KS-06 | Sistem menghitung total, menerapkan minimum order, dan menghitung estimasi selesai otomatis | M |
| KS-07 | Mencatat pembayaran: lunas, DP, atau bayar saat ambil; metode tunai, transfer, QRIS | M |
| KS-08 | Mencetak nota (rincian layanan, berat, jumlah item) dan **label QR order** | M |
| KS-09 | Mencetak ulang label QR dan mencetak lebih dari satu label untuk order yang dibagi ke beberapa kantong | S |
| KS-10 | Mengirim nota digital, notifikasi siap diambil, dan pengingat lewat tautan WhatsApp | M |
| KS-11 | Proses serah terima: scan QR, terima pelunasan, tandai Diambil | M |
| KS-12 | Mengajukan pembatalan order ke Owner | M |
| KS-13 | Mencatat foto kondisi cucian saat diterima (noda, sobek, luntur) | S |
| KS-14 | Mencatat pengeluaran kecil dari kas laci dengan foto bukti | S |
| KS-15 | Tetap bisa mencatat transaksi saat internet putus, lalu sinkron otomatis | S |

### 8.3 Status Pengerjaan Cucian (Scan QR)

| ID | Kebutuhan | Prioritas |
|---|---|---|
| PR-01 | Memindai QR label dengan kamera HP atau tablet untuk membuka order | M |
| PR-02 | Setelah scan, layar menampilkan ringkasan order dan **satu tombol besar** ke tahap berikutnya | M |
| PR-03 | Status tersimpan otomatis atas nama pemegang posisi yang terkait dengan tahap itu | M |
| PR-04 | Setelah tersimpan, kamera langsung siap memindai order berikutnya | M |
| PR-05 | Saat masuk Dikemas, wajib hitung ulang: kiloan total potong, satuan jumlah per item, dengan tombol plus/minus | M |
| PR-06 | Bila hasil hitung ulang berbeda, pegawai memilih alasan dari daftar singkat; Owner menerima peringatan | M |
| PR-07 | Melihat antrean kerja per tahap, diurutkan dari estimasi selesai paling dekat, dengan penanda jelas untuk Express dan Quick | M |
| PR-08 | Mencari order dengan nomor order bila QR tidak terbaca | M |
| PR-09 | Menambahkan catatan dan foto pada tahap tertentu | S |
| PR-10 | Mengoreksi status yang salah scan (mundur satu tahap) dengan alasan; koreksi tercatat | S |

### 8.4 Stock Opname

| ID | Kebutuhan | Prioritas |
|---|---|---|
| SO-01 | Mencatat stok masuk beserta jumlah dan foto nota pembelian | M |
| SO-02 | Mencatat pemakaian bahan | S |
| SO-03 | Menerima pengingat di aplikasi saat jadwal stock opname tiba | M |
| SO-04 | Melakukan stock opname: daftar bahan tampil, pegawai mengisi jumlah fisik | M |
| SO-05 | Sistem menghitung selisih dan langsung menyesuaikan stok ke jumlah fisik | M |
| SO-06 | Mengisi alasan selisih (tumpah, rusak, salah catat, lainnya) | S |
| SO-07 | Melihat daftar bahan yang mendekati stok minimum | M |

---

## 9. Aturan Bisnis

| ID | Aturan |
|---|---|
| AB-01 | Harga kiloan dihitung dari berat aktual dengan pembulatan `[ditetapkan Owner]`. Bila berat di bawah minimum (awal: 3 kg), harga dihitung sebesar minimum. |
| AB-02 | Harga, kecepatan, minimum order, dan tahapan diambil dari katalog yang diatur Owner. |
| AB-03 | Diskon hanya bisa dipilih dari daftar diskon aktif yang dibuat Owner. Pegawai tidak bisa memasukkan nilai diskon sendiri, dan diskon preset tidak membutuhkan persetujuan. |
| AB-04 | Satu order boleh memakai lebih dari satu diskon, kecuali untuk diskon yang ditandai Owner "tidak bisa digabung". Gabungan diskon dihitung secara **berurutan** (diskon berikutnya dihitung dari sisa tagihan setelah diskon sebelumnya), dan total potongan tidak boleh melebihi subtotal order. |
| AB-05 | Order yang sudah masuk tahap produksi pertama tidak bisa dibatalkan pegawai. Pembatalan dan refund hanya lewat persetujuan Owner. |
| AB-06 | Order tidak boleh ditandai Diambil sebelum lunas. |
| AB-07 | Harga dan diskon yang tersimpan di order adalah nilai saat transaksi. Perubahan katalog tidak mengubah order lama. |
| AB-08 | Transaksi yang sudah tersimpan tidak bisa dihapus. Koreksi dilakukan lewat pembatalan beserta alasan dan jejak audit. |
| AB-09 | Selisih stock opname **tanpa toleransi dan tanpa persetujuan**: stok langsung disesuaikan ke hasil hitung fisik, dan selisihnya ditampilkan ke Owner. |
| AB-10 | Selisih kas **tanpa toleransi dan tanpa persetujuan**: selisih berapa pun ditampilkan ke Owner bersama tim yang bertugas. |
| AB-11 | Jadwal stock opname ditentukan Owner per outlet. |
| AB-12 | Order yang belum diambil 1x24 jam setelah notifikasi siap diambil dikirim ditandai Belum Diambil. Durasi bisa diubah Owner. |
| AB-13 | Order kiloan tidak bisa disimpan tanpa berat dan total jumlah potong. Order satuan tidak bisa disimpan tanpa jumlah per item. |
| AB-14 | Jumlah item saat diterima tidak bisa diubah setelah nota dicetak, kecuali lewat persetujuan Owner. |
| AB-15 | Order tidak bisa masuk Siap Diambil sebelum hitung ulang di tahap Dikemas diisi. Bila ada selisih, order tetap bisa lanjut setelah alasan dipilih. |
| AB-16 | Setiap order memiliki satu QR unik yang menjadi identitas order di semua tahap. |
| AB-21 | Order hanya bisa diserahkan di outlet tempat order dibuat. Scan QR order milik outlet lain di menu serah terima ditolak. |
| AB-22 | Stok tiap outlet berdiri sendiri; tidak ada transfer stok antaroutlet. |
| AB-23 | Harga di order memakai harga khusus outlet bila ada, selain itu harga dasar katalog. |
| AB-17 | Satu akun pegawai bersama per outlet, hanya bisa login dari perangkat terdaftar outlet tersebut. |
| AB-18 | Aplikasi pegawai tidak bisa dipakai untuk transaksi dan scan sebelum shift dibuka dan tim dikonfirmasi. |
| AB-19 | Aksi pegawai dicatat atas nama pemegang posisi yang terkait. Bila posisi itu kosong di shift aktif, aplikasi meminta memilih nama dari tim shift. |
| AB-20 | Perubahan jumlah shift, jam shift, posisi, dan katalog berlaku untuk transaksi berikutnya, tidak mengubah data lama. |

---

## 10. Matriks Hak Akses

| Fitur | Owner | Akun Pegawai Bersama (per outlet) |
|---|:---:|:---:|
| Dashboard dan laporan semua outlet | Ya | Tidak |
| Buat order, timbang, hitung item, pilih diskon, terima pembayaran | Ya | Ya, outlet sendiri |
| Buka / tutup shift, konfirmasi dan ganti tim | Ya | Ya, outlet sendiri |
| Scan QR dan perbarui status, hitung ulang saat dikemas | Ya | Ya, outlet sendiri |
| Catat stok masuk dan stock opname | Ya | Ya, outlet sendiri |
| Catat pengeluaran | Ya | Kas kecil saja |
| Atur katalog layanan, harga, kecepatan, tahapan | Ya | Tidak |
| Atur diskon preset | Ya | Tidak |
| Atur pegawai, posisi, shift, jadwal tim | Ya | Tidak |
| Atur jadwal stock opname dan durasi pengingat | Ya | Tidak |
| Kelola akun bersama dan perangkat | Ya | Tidak |
| Persetujuan pembatalan, refund, ubah jumlah item | Ya | Tidak |

> [!NOTE]
> Kontrol untuk akun bersama tidak dilakukan lewat pembagian peran, tetapi lewat tiga hal: jadwal tim yang menentukan nama di setiap aksi, aturan persetujuan Owner, dan jejak audit.

---

## 11. Kebutuhan Data

```mermaid
erDiagram
    OUTLET ||--|| AKUN_PEGAWAI_BERSAMA : memiliki
    OUTLET ||--o{ PERANGKAT : mendaftarkan
    OUTLET ||--o{ SHIFT : mengatur
    OUTLET ||--o{ ORDER : menerima
    OUTLET ||--o{ STOK_OUTLET : menyimpan
    PEGAWAI ||--o{ JADWAL_TIM : dijadwalkan
    POSISI ||--o{ JADWAL_TIM : diisi
    SHIFT ||--o{ JADWAL_TIM : memuat
    SHIFT ||--o{ SESI_SHIFT : dibuka
    SESI_SHIFT ||--o{ PEMBAYARAN : mencakup
    SESI_SHIFT ||--o{ PENGELUARAN : mencakup
    KATEGORI_LAYANAN ||--o{ LAYANAN : berisi
    LAYANAN ||--o{ HARGA_LAYANAN : dihargai
    KECEPATAN ||--o{ HARGA_LAYANAN : menentukan
    HARGA_LAYANAN ||--o{ HARGA_OUTLET : ditimpa
    OUTLET ||--o{ HARGA_OUTLET : menetapkan
    LAYANAN ||--o{ TAHAPAN_LAYANAN : melalui
    POSISI ||--o{ TAHAPAN_LAYANAN : mengerjakan
    PELANGGAN ||--o{ ORDER : membuat
    ORDER ||--|{ ITEM_ORDER : berisi
    LAYANAN ||--o{ ITEM_ORDER : dipakai
    ORDER ||--o{ ORDER_DISKON : memakai
    DISKON ||--o{ ORDER_DISKON : diterapkan
    ORDER ||--o{ RIWAYAT_STATUS : dilacak
    PEGAWAI ||--o{ RIWAYAT_STATUS : mengerjakan
    ORDER ||--o{ PEMBAYARAN : dibayar
    BAHAN ||--o{ STOK_OUTLET : dicatat
    BAHAN ||--o{ MUTASI_STOK : bergerak
    STOCK_OPNAME ||--|{ DETAIL_OPNAME : berisi
```

| Entitas | Data Utama |
|---|---|
| Outlet | Nama, alamat, nomor WhatsApp, jam operasional, jadwal stock opname, durasi pengingat |
| Kategori Layanan | Nama, kecepatan yang tersedia, minimum order, status aktif |
| Layanan | Kategori, nama, satuan, wajib hitung item, status aktif |
| Kecepatan | Nama (Reguler, One Day, Express, Quick), estimasi durasi |
| Harga Layanan | Layanan, kecepatan, harga dasar |
| Harga Outlet | Outlet, layanan, kecepatan, harga khusus (opsional) |
| Tahapan Layanan | Layanan, urutan tahap, nama tahap, posisi kerja |
| Diskon | Nama, jenis, nilai, cakupan, outlet, periode, status bisa digabung/tidak, status aktif |
| Pelanggan | Nama, nomor HP, alamat (opsional), riwayat order (disiapkan untuk program member) |
| Order | Nomor order, kode QR, outlet, pelanggan, tanggal masuk, estimasi selesai, daftar diskon dan nilai potongannya, total, status bayar, status pengerjaan, waktu notifikasi siap diambil |
| Item Order | Order, layanan, kecepatan, berat (kg), jumlah item saat diterima, jumlah saat dikemas, alasan selisih, harga |
| Riwayat Status | Order, tahap, nama pegawai, posisi, perangkat, waktu, catatan, foto |
| Pegawai | Nama, nomor HP, status aktif (bukan akun login) |
| Posisi | Nama posisi (Kasir, Pencuci, Penyetrika, Pengemas, Petugas Stok, dst.) |
| Shift | Outlet, nama, jam mulai, jam selesai, status aktif |
| Jadwal Tim | Outlet, tanggal, shift, posisi, pegawai |
| Sesi Shift | Shift, tanggal, waktu buka/tutup, tim terkonfirmasi, pergantian tim, modal awal, kas fisik, selisih |
| Bahan / Stok Outlet | Nama, satuan, harga beli terakhir; stok dan stok minimum per outlet |
| Mutasi Stok | Outlet, bahan, jenis (masuk/pakai/penyesuaian opname), jumlah, waktu, pegawai, bukti |
| Pengeluaran | Outlet, kategori, jumlah, keterangan, bukti, pencatat |
| Akun Pegawai Bersama / Perangkat | Outlet, nama pengguna, kata sandi terenkripsi; nama perangkat, ID perangkat, status aktif |

---

## 12. Laporan yang Dibutuhkan Owner

Semua laporan bisa dilihat per outlet dan gabungan 3 outlet.

| Laporan | Isi | Periode |
|---|---|---|
| Omzet | Pendapatan per kategori, layanan, kecepatan, dan metode bayar | Harian, mingguan, bulanan |
| Kas Shift | Tim bertugas, modal awal, pemasukan, pengeluaran kas, kas fisik, selisih | Per shift |
| Piutang | Order belum lunas dan umurnya | Real-time |
| Laba Rugi Sederhana | Pendapatan, HPP bahan, biaya operasional, laba bersih | Bulanan |
| Stok | Stok terkini, mutasi, bahan di bawah minimum | Real-time |
| Stock Opname | Stok sistem, stok fisik, selisih jumlah dan nilai, alasan, petugas | Per opname |
| Order | Order masuk, selesai, terlambat, Belum Diambil | Harian |
| Selisih Jumlah Item | Order dengan selisih, item, alasan, pegawai yang mengemas | Real-time |
| Kinerja Pegawai | Jumlah order, kg, dan item per tahap per pegawai | Mingguan, bulanan |
| Pemakaian Diskon | Jumlah pemakaian dan total potongan per diskon | Bulanan |
| Pergantian Tim | Jadwal awal, pengganti, waktu, outlet | Mingguan |
| Pelanggan | Pelanggan baru, pelanggan aktif, frekuensi order | Bulanan |

---

## 13. Kebutuhan Non-Fungsional

| ID | Kategori | Kebutuhan |
|---|---|---|
| NF-01 | Platform | Owner: web (browser desktop) dan aplikasi Android/iOS. Pegawai: aplikasi Android di tablet dan HP. |
| NF-02 | Kemudahan Pakai | Alur scan cukup: buka scan, arahkan kamera, ketuk satu tombol. Tombol berukuran besar agar mudah diketuk dengan tangan basah atau sambil memegang cucian. Pegawai baru bisa memakai aplikasi setelah pelatihan singkat. |
| NF-03 | Offline | Aplikasi pegawai tetap mencatat order dan status saat internet putus, lalu sinkron otomatis. |
| NF-04 | Keamanan | Akun Owner pribadi dan satu akun pegawai bersama per outlet yang dibatasi ke perangkat terdaftar. Kata sandi terenkripsi. Owner bisa mengganti kata sandi dan mencabut sesi semua perangkat outlet sekaligus. |
| NF-05 | Jejak Audit | Perubahan data penting (katalog, harga, diskon, pembatalan, penyesuaian stok, selisih kas, perubahan jumlah item, koreksi status, pergantian tim) mencatat nama, perangkat, waktu, dan nilai sebelum-sesudah. |
| NF-06 | Cadangan Data | Backup otomatis harian; data bisa dipulihkan bila terjadi kerusakan. |
| NF-07 | Kinerja | Scan QR hingga status tersimpan dan pencarian pelanggan terasa instan pada koneksi seluler biasa. Target waktu respons `[ditetapkan saat desain teknis]`. |
| NF-08 | Perangkat Keras | Memakai printer thermal yang sudah ada di setiap outlet untuk nota dan label QR. Label QR dicetak di kertas biasa (kertas struk), sehingga ukuran QR harus tetap terbaca kamera di lebar kertas printer tersebut. Pemindaian QR lewat kamera tablet dan HP. Timbangan tidak terhubung ke sistem; berat diinput manual. |
| NF-09 | Multi-Outlet | Data outlet terpisah untuk stok, kas, shift, dan tim; data pelanggan dan katalog dipakai bersama. Struktur data mendukung penambahan outlet baru tanpa migrasi ulang. |
| NF-10 | Konfigurasi | Katalog layanan, kecepatan, harga, diskon, posisi, shift, jadwal opname, dan durasi pengingat diatur lewat menu Owner tanpa perlu perubahan program. |
| NF-11 | Sinkron Antarperangkat | Tablet dan HP outlet bisa dipakai bersamaan. Perubahan status di satu perangkat segera terlihat di perangkat lain. Bila dua perangkat mengubah order yang sama, perubahan yang tersimpan lebih dulu berlaku dan perangkat lain diberi tahu. |
| NF-12 | Privasi | Nomor HP pelanggan hanya dipakai untuk keperluan layanan. |
| NF-13 | Bahasa | Antarmuka menggunakan Bahasa Indonesia. Nama layanan mengikuti katalog Owner. |

---

## 14. Asumsi, Batasan, dan Ketergantungan

**Asumsi**
- Ada 3 outlet. Setiap outlet memiliki 1 tablet (kasir), 1 HP (area produksi), 1 printer thermal, dan koneksi internet. Total 6 perangkat terdaftar.
- Data pelanggan dan katalog layanan dipakai bersama di ketiga outlet; harga bisa dibedakan per outlet. Order hanya bisa diambil di outlet tempat order dibuat.
- Pegawai terdaftar di daftar pusat dan bisa dijadwalkan di outlet mana pun.
- Timbangan yang dipakai adalah timbangan biasa; angka beratnya dibaca dan diketik pegawai.
- Notifikasi pelanggan memakai tautan WhatsApp dari perangkat outlet (bukan WhatsApp Business API).

**Batasan**
- Anggaran dan target waktu peluncuran belum ditetapkan.
- Pencatatan nama mengikuti jadwal tim. Akurasi data kinerja bergantung pada jadwal yang benar dan pergantian tim yang dicatat saat buka shift.

**Ketergantungan**
- Printer thermal di setiap outlet (sudah tersedia) harus kompatibel dengan aplikasi; merek dan tipe perlu dicek saat desain teknis.
- Owner menyediakan data awal: harga dan durasi tiap layanan, daftar bahan dan stok awal per outlet, daftar pegawai, posisi, shift, dan jadwal tim.

---

## 15. Tahapan Rilis

| Fase | Cakupan | Kebutuhan Terkait |
|---|---|---|
| Fase 1 (MVP) | Multi-outlet, katalog layanan, diskon preset, pegawai/posisi/shift/jadwal tim, kasir, label QR dan scan status, hitung ulang, kas shift, pengingat Belum Diambil, dashboard dasar | OW-01 s.d. OW-04, FN-01, FN-03, FN-04, FN-07, OP-01 s.d. OP-03, OP-05 s.d. OP-07, LY-01 s.d. LY-11, DS-01 s.d. DS-04, DS-06, TM-01 s.d. TM-04, TM-06, TM-07, SH-01 s.d. SH-04, KS-01 s.d. KS-08, KS-10 s.d. KS-12, PR-01 s.d. PR-08 |
| Fase 2 | Stok dan stock opname terjadwal, pengeluaran, laba rugi | ST-01 s.d. ST-04, ST-08, SO-01, SO-03 s.d. SO-05, SO-07, FN-02, FN-05 |
| Fase 3 | Penyempurnaan: template jadwal mingguan, foto kondisi, offline, standar pemakaian bahan, ekspor laporan, kinerja pegawai, laporan diskon | Semua kebutuhan prioritas S dan C |
| Fase Lanjutan | Program member, poin, dan paket langganan; kebijakan cucian tidak diambil; antar-jemput; aplikasi pelanggan; payment gateway | Di luar lingkup rilis pertama |

---

## 16. Risiko dan Mitigasi

| ID | Risiko | Dampak | Mitigasi |
|---|---|---|---|
| R-01 | Pegawai enggan beralih dari nota manual | Data tidak lengkap | Alur scan satu tombol, pelatihan langsung, masa transisi singkat |
| R-02 | Internet di outlet tidak stabil | Transaksi tertunda | Mode offline dan sinkron otomatis |
| R-03 | Pegawai lupa scan saat pindah tahap | Status tidak akurat | Scan cukup satu ketukan; peringatan untuk order yang lama tidak berubah status |
| R-04 | Jadwal tim tidak sesuai kenyataan dan pergantian tidak dicatat | Pekerjaan tercatat atas nama yang salah | Tim wajib dikonfirmasi saat buka shift; pergantian dilaporkan ke Owner |
| R-05 | Label QR dari kertas biasa mudah basah, sobek, atau lepas | Order sulit dilacak | Label dimasukkan ke kantong plastik atau distaples ke kantong cucian; cetak ulang label; cari dengan nomor order; label lebih dari satu untuk order besar |
| R-06 | Kecurangan kas | Kebocoran pendapatan | Nota hanya keluar dari sistem, nomor order berurutan, diskon hanya dari preset, selisih kas selalu tampil |
| R-07 | Selisih opname tidak ditindaklanjuti karena tanpa persetujuan | Kebocoran bahan berulang | Selisih jumlah dan nilai rupiah tampil di dashboard dan peringatan Owner |
| R-08 | Perangkat hilang atau kata sandi akun bersama tersebar | Akses tidak sah | Login hanya dari perangkat terdaftar; Owner mencabut perangkat dan mengganti kata sandi |
| R-09 | Salah ketik berat atau jumlah item | Harga salah, selisih palsu | Angka tampil besar untuk dicek pelanggan, tercetak di nota, perubahan setelah cetak lewat persetujuan Owner |
| R-10 | Owner mengubah katalog atau shift di tengah hari | Kebingungan di outlet | Perubahan hanya berlaku untuk transaksi berikutnya; data lama tetap |

---

## 17. Kriteria Penerimaan (Contoh Skenario UAT)

| No | Skenario | Hasil yang Diharapkan |
|---|---|---|
| UAT-01 | Owner menambah layanan "Karpet" di kategori Households dengan kecepatan Reguler dan Express | Layanan langsung muncul di aplikasi kasir ketiga outlet dengan harga sesuai pengaturan |
| UAT-02 | Kasir membuat order Cuci Kering Setrika One Day 2,4 kg, 12 potong | Harga dihitung sebesar minimum 3 kg; nota dan label QR tercetak dengan berat dan jumlah potong |
| UAT-03 | Kasir membuat order berisi Daily Kiloan dan Premium Satuan (Tops 3, Dress 1) | Satu nomor order dan satu QR; tahapan mengikuti gabungan kedua layanan |
| UAT-04 | Kasir memilih diskon preset yang berlaku | Potongan diterapkan otomatis; kolom nilai diskon tidak bisa diketik |
| UAT-05 | Kasir mencoba memakai diskon yang sudah lewat periode atau tidak berlaku di outletnya | Diskon tidak muncul di daftar |
| UAT-06 | Pegawai di HP memindai QR order dan mengetuk "Pindah ke Disetrika" | Status tersimpan atas nama Penyetrika di jadwal shift; kamera siap memindai lagi; perubahan terlihat di tablet dan dashboard Owner |
| UAT-07 | Saat Dikemas, hitung ulang Tops 2 padahal saat diterima Tops 3 | Aplikasi meminta alasan, Owner menerima peringatan, order masuk laporan selisih jumlah item |
| UAT-08 | Pegawai membuka shift dan Pencuci yang dijadwalkan berhalangan | Nama bisa diganti; pergantian muncul di laporan Owner |
| UAT-09 | Owner mengubah shift outlet dari 2 menjadi 3 | Shift baru tersedia untuk dibuka mulai hari berikutnya; sesi shift lama tidak berubah |
| UAT-10 | Kasir menutup shift dengan kas fisik kurang dari kas sistem | Selisih langsung tampil di laporan dan peringatan Owner tanpa proses persetujuan |
| UAT-11 | Petugas Stok melakukan opname terjadwal dengan selisih | Stok langsung disesuaikan; selisih jumlah dan nilai tampil di laporan Owner |
| UAT-12 | Notifikasi siap diambil dikirim dan cucian belum diambil setelah 24 jam | Order masuk daftar Belum Diambil; pegawai bisa mengirim pengingat lewat WhatsApp |
| UAT-13 | Kasir mencoba menandai Diambil untuk order belum lunas | Sistem menolak dan meminta pelunasan |
| UAT-14 | Akun pegawai outlet A dicoba login dari perangkat outlet B atau perangkat tak terdaftar | Login ditolak |
| UAT-15 | Owner melihat dashboard gabungan lalu memfilter satu outlet | Angka gabungan sama dengan jumlah ketiga outlet; filter menampilkan data outlet terpilih saja |
| UAT-16 | Internet putus saat kasir membuat order | Order tersimpan di perangkat dan tersinkron saat koneksi kembali |
| UAT-17 | Owner menetapkan harga khusus Cuci Kering Setrika Reguler untuk outlet B | Kasir outlet B memakai harga khusus; outlet A dan C tetap memakai harga dasar |
| UAT-18 | Kasir memilih dua diskon aktif yang bisa digabung pada satu order (misalnya 10% dan 10% dari subtotal Rp100.000) | Kedua diskon dihitung berurutan (total menjadi Rp81.000), tercatat di order dan nota; total potongan tidak melebihi subtotal |
| UAT-22 | Kasir memilih diskon yang ditandai "tidak bisa digabung" pada order yang sudah memiliki diskon | Sistem menolak penggabungan dan menampilkan keterangan bahwa diskon tersebut tidak bisa digabung |
| UAT-19 | Pegawai outlet A memindai QR order milik outlet B di menu serah terima | Sistem menolak dan menampilkan outlet asal order |
| UAT-20 | Label QR dicetak di kertas struk printer outlet lalu dipindai dengan HP | QR terbaca dan order terbuka |
| UAT-21 | Shift 2 ditutup setelah lewat tengah malam | Semua transaksi shift tetap masuk ke sesi shift yang sama |

---

## 18. Keputusan Owner dan Pertanyaan Terbuka

### 18.1 Keputusan yang Sudah Diterima

| Topik | Keputusan |
|---|---|
| Jumlah outlet | 3 outlet |
| Layanan | Sesuai katalog di Bagian 7.5; kategori dan layanan bisa ditambah, diubah, dihapus |
| Diskon | Ditetapkan Owner; pegawai tinggal memilih; satu order boleh memakai lebih dari satu diskon (dihitung berurutan) dengan opsi diskon "tidak bisa digabung" |
| Toleransi selisih opname dan kas | Tidak ada; cukup ditampilkan |
| Frekuensi stock opname | Diatur Owner |
| Cucian belum diambil | Ditandai 1x24 jam setelah notifikasi; kebijakan lanjutan belum ada |
| Member, poin, langganan | Belum ada; masuk fase lanjutan |
| Antar-jemput | Belum berjalan, tidak masuk rilis pertama |
| Perangkat | Per outlet: 1 tablet, 1 HP, dan printer thermal (sudah ada) |
| Label QR | Dicetak di kertas biasa dengan printer thermal outlet |
| Harga | Harga dasar sama di semua outlet; tiap outlet bisa punya harga khusus |
| Hitungan item | Per potong (Suits jas dan celana = 2, sepasang sepatu = 2) |
| Pengambilan cucian | Hanya di outlet tempat order dibuat |
| Transfer stok antaroutlet | Tidak diperlukan |
| Anggaran dan target waktu | Belum ditetapkan |
| Shift | Awal: Shift 1 08.00-16.00, Shift 2 16.00-23.00; jumlah dan jam bisa diubah Owner |
| Hitung ulang layanan satuan | Ya, dirinci per item |
| Status pengerjaan | QR per order, scan untuk memperbarui status |
| Pencatatan pegawai | Tim per shift berdasarkan jadwal dari Owner |

### 18.2 Pertanyaan Terbuka

Tidak ada pertanyaan terbuka tersisa. Seluruh keputusan bisnis telah dikonfirmasi Owner dan siap masuk ke tahap desain sistem/UI serta penetapan anggaran dan jadwal.

---

## 19. Glosarium

| Istilah | Arti |
|---|---|
| BRD | Business Requirement Document, dokumen kebutuhan bisnis |
| POS | Point of Sale, aplikasi kasir |
| Stock Opname | Penghitungan fisik stok untuk dicocokkan dengan catatan sistem |
| HPP | Harga Pokok Penjualan, di sini biaya bahan yang terpakai |
| Piutang | Tagihan order yang belum dibayar pelanggan |
| Shift | Periode kerja yang diatur Owner per outlet (nama dan jam) |
| Sesi Shift | Satu kali pembukaan sampai penutupan shift pada tanggal tertentu |
| Posisi | Tugas dalam shift, misalnya Kasir, Pencuci, Penyetrika |
| Jadwal Tim | Susunan siapa memegang posisi apa di shift tertentu |
| Kecepatan | Tingkat layanan berdasarkan waktu selesai: Reguler, One Day, Express, Quick |
| Label QR | Label cetak berisi kode QR unik per order untuk dipindai di setiap tahap |
| Hitung Ulang | Penghitungan kembali jumlah item saat Dikemas untuk dicocokkan dengan jumlah saat diterima |
| Belum Diambil | Status order yang belum diambil setelah batas waktu sejak notifikasi siap diambil |
| Akun Pegawai Bersama | Satu akun login per outlet yang dipakai semua pegawai di perangkat terdaftar |
| MoSCoW | Metode prioritas: Must, Should, Could, Won't |
| UAT | User Acceptance Testing, uji penerimaan oleh pengguna |
| MVP | Minimum Viable Product, versi pertama dengan fitur inti |

---

## 20. Persetujuan

| Peran | Nama | Tanda Tangan | Tanggal |
|---|---|---|---|
| Owner | | | |
| Perwakilan Pegawai | | | |
| Analis Bisnis | | | |
