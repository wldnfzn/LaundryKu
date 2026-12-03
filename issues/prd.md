# Product Requirement Document (PRD): Sistem Manajemen Laundry Terpadu

**Referensi:** [BRD_Sistem_Manajemen_Laundry.md](../BRD_Sistem_Manajemen_Laundry.md) (Versi 1.4)  
**Tanggal:** 3 Desember 2026  
**Cakupan:** Fase 1, Fase 2, dan Fase 3 (3 Outlet)

---

## Problem Statement

Usaha laundry dengan 3 outlet ini masih mengelola transaksi kasir, stok bahan baku, pengeluaran, dan status pengerjaan cucian secara terpisah melalui buku nota, catatan stok manual, dan pesan WhatsApp antarpegawai. Kondisi ini menimbulkan enam masalah utama bagi Owner dan Pegawai:

1. **Kontrol Owner terhambat:** Owner harus berkeliling ke 3 outlet untuk mengecek omzet, saldo kas, sisa stok, dan cucian terlambat, serta tidak memiliki laporan laba rugi bulanan yang akurat.
2. **Kebocoran kas dan stok:** Nota manual rawan salah hitung, uang kas sering tidak cocok saat tutup shift, dan pemakaian bahan (deterjen, pewangi, plastik) tidak terlacak sehingga bahan habis mendadak atau boros.
3. **Pelacakan cucian lambat dan rawan hilang:** Status cucian hanya diketahui pegawai yang mengerjakan. Tanpa pencatatan jumlah potong/item saat masuk dan hitung ulang saat dikemas, komplain cucian hilang atau tertukar sulit ditelusuri.
4. **Tanggung jawab shift tidak jelas:** Belum ada catatan siapa yang bertugas di posisi kasir, pencuci, atau penyetrika pada shift tertentu, sementara pegawai di outlet membutuhkan aplikasi yang sangat sederhana tanpa login pribadi per orang.

---

## Solution

Membangun satu sistem terpadu berbasis satu basis data terpusat untuk 3 outlet, terdiri dari dua aplikasi utama yang terhubung ke satu Backend API:

1. **Owner Web Base (SPA: React 19 + Vite + Tailwind CSS):** Pusat kendali berbasis browser bagi Owner untuk memantau dashboard gabungan maupun per outlet, laporan keuangan (omzet, kas shift, piutang, pengeluaran, laba rugi sederhana), stok dan hasil stock opname, kinerja pegawai, selisih hitung ulang item, serta mengelola master katalog layanan, harga khusus outlet, diskon preset, jadwal tim per shift, dan perangkat outlet terdaftar.
2. **Pegawai App Base (Android Native: React Native + Expo SDK 57):** Satu aplikasi untuk 1 tablet kasir dan 1 HP produksi di tiap outlet, menggunakan satu akun bersama per outlet yang terikat pada perangkat terdaftar. Mendukung mekanisme **Two-Layer Offline/Server Autosave Draft** (online-first dengan draf lokal dan sinkronisasi/retry otomatis saat sinyal terputus sementara) serta **Self-Hosted OTA Updates** untuk pembaruan aplikasi tanpa rilis ulang manual ke toko aplikasi. Mencakup konfirmasi tim shift, kasir POS (timbang manual, hitung item, multi-diskon berurutan, cetak nota & label QR ke printer thermal Bluetooth 58mm/80mm, kirim tautan WhatsApp), pembaruan status cepat via scan QR satu ketukan, hitung ulang item saat tahap Dikemas, dan stock opname terjadwal.

---

## User Stories

### A. Autentikasi, Perangkat, & Manajemen Shift/Tim

1. Sebagai Owner, saya ingin login ke Owner Web Base dengan akun pribadi saya, sehingga hanya saya yang dapat mengakses laporan keuangan dan pengaturan bisnis.
2. Sebagai Owner, saya ingin membuat satu akun pegawai bersama untuk masing-masing dari 3 outlet dan mengganti kata sandinya kapan saja, sehingga mantan pegawai tidak lagi memiliki akses.
3. Sebagai Owner, saya ingin mendaftarkan dan mencabut ID perangkat (1 tablet dan 1 HP per outlet) yang diizinkan memakai akun pegawai bersama, sehingga akun outlet tidak bisa dipakai di perangkat asing.
4. Sebagai Owner, saya ingin mengelola daftar nama pegawai (tambah, ubah, nonaktifkan) tanpa membuat akun login per orang, sehingga pengelolaan SDM tetap sederhana.
5. Sebagai Owner, saya ingin mengelola daftar posisi kerja (Kasir, Pencuci, Penyetrika, Pengemas, Petugas Stok, atau posisi baru), sehingga pembagian tugas sesuai kebutuhan operasional.
6. Sebagai Owner, saya ingin mengatur shift per outlet secara fleksibel (nama shift, jam mulai, jam selesai, termasuk shift yang melewati tengah malam), sehingga jumlah shift dapat diubah dari 2 menjadi 1, 3, atau lebih kapan saja.
7. Sebagai Owner, saya ingin menyusun jadwal tim per outlet, per tanggal, per shift, dan per posisi, serta menyimpannya sebagai template mingguan berulang, sehingga saya tidak perlu mengisi jadwal dari nol setiap hari.
8. Sebagai Pegawai, saya ingin aplikasi meminta konfirmasi tim yang dijadwalkan dan input modal awal kas saat membuka shift, sehingga transaksi dan pengerjaan tercatat atas nama tim yang benar.
9. Sebagai Pegawai, saya ingin mengganti nama pegawai pada posisi tertentu saat buka shift jika ada rekan yang berhalangan, sehingga catatan kerja tetap akurat dan Owner mendapat pemberitahuan pergantian tim.
10. Sebagai Pegawai, saya ingin tetap bisa memilih tim dari daftar pegawai secara manual saat buka shift jika Owner belum mengisi jadwal hari itu, sehingga operasional outlet tidak terhenti.
11. Sebagai Pegawai, saya ingin aplikasi mengarahkan pilihan nama satu ketukan hanya jika suatu posisi di shift aktif diisi oleh lebih dari satu orang, sehingga saya tidak perlu memilih nama berulang kali pada kondisi normal.

### B. Katalog Layanan, Harga, & Diskon (Owner)

12. Sebagai Owner, saya ingin menambah, mengubah, menonaktifkan, dan menghapus kategori layanan (awal: Daily Kiloan, Premium Satuan, Shoes & Bags, Households), sehingga katalog selalu mengikuti perkembangan usaha.
13. Sebagai Owner, saya ingin menambah, mengubah, menonaktifkan, dan menghapus layanan di dalam kategori beserta satuannya (kg, pcs, pasang, m2) dan flag wajib hitung item, sehingga input kasir seragam.
14. Sebagai Owner, saya ingin mengatur tingkat kecepatan (Reguler, One Day, Express, Quick) beserta estimasi durasinya dan memilih kecepatan yang tersedia per kategori, sehingga estimasi selesai order terhitung otomatis.
15. Sebagai Owner, saya ingin menetapkan harga dasar katalog dan menimpanya dengan harga khusus untuk outlet tertentu bila diperlukan, sehingga fleksibilitas harga antaroutlet terjaga.
16. Sebagai Owner, saya ingin mengatur aturan pembulatan berat kiloan (tanpa pembulatan, ke atas per 0,5 kg, atau ke atas per 1 kg) dan minimum berat (awal: 3 kg) di pengaturan, sehingga perhitungan harga selalu konsisten.
17. Sebagai Owner, saya ingin mengatur tahapan pengerjaan per layanan dan mengaitkan tiap tahap ke satu posisi kerja, sehingga scan QR otomatis mencatat nama pegawai sesuai tahapnya.
18. Sebagai Owner, saya ingin sistem hanya menonaktifkan (bukan menghapus permanen) layanan yang sudah pernah dipakai pada order, sehingga riwayat transaksi lama tidak rusak.
19. Sebagai Owner, saya ingin membuat diskon preset (persen atau nominal), mengatur cakupan (semua layanan, kategori, atau layanan tertentu), outlet berlaku, periode tanggal, dan menandai apakah diskon tersebut "tidak bisa digabung", sehingga pegawai tidak bisa mengarang potongan harga.

### C. Kasir (POS), Pembayaran, & Nota/QR (Pegawai)

20. Sebagai Pegawai, saya ingin mencari pelanggan berdasarkan nama atau nomor HP dan mendaftarkan pelanggan baru dengan cepat, sehingga antrean kasir tidak menumpuk.
21. Sebagai Pegawai, saya ingin membuat satu order yang menggabungkan beberapa layanan berbeda (misalnya Daily Kiloan dan Premium Satuan), sehingga pelanggan cukup menerima satu nota dan satu QR.
22. Sebagai Pegawai, saya ingin aplikasi mewajibkan input manual berat timbangan (kg) dan total jumlah potong (pcs) untuk layanan kiloan sebelum order bisa disimpan, sehingga tidak ada order kiloan tanpa jumlah potong.
23. Sebagai Pegawai, saya ingin aplikasi meminta input rincian jumlah per potong untuk layanan satuan (misalnya Suits = 2 potong, Sepatu = 2 potong), sehingga setiap potong barang terlacak.
24. Sebagai Pegawai, saya ingin mengambil foto kondisi cucian saat diterima (noda, sobek, luntur) dan menambah catatan khusus, sehingga ada bukti kondisi awal jika terjadi komplain.
25. Sebagai Pegawai, saya ingin memilih satu atau beberapa diskon aktif yang berlaku untuk outlet dan layanan terkait, dengan perhitungan berurutan sesuai urutan yang saya pilih, serta mendapat penolakan jika memilih diskon "tidak bisa digabung" bersamaan dengan diskon lain.
26. Sebagai Pegawai, saya ingin mencatat pembayaran lunas, DP, atau bayar saat ambil dengan metode tunai, transfer, atau QRIS, sehingga status tagihan pelanggan tercatat jelas.
27. Sebagai Pegawai, saya ingin mencetak nota dan label QR order ke printer thermal Bluetooth 58mm/80mm di kertas struk biasa, mencetak ulang label jika rusak, serta mencetak banyak label jika cucian dibagi ke beberapa kantong, sehingga label selalu terbaca selama proses produksi.
28. Sebagai Pegawai, saya ingin mengirim nota digital, notifikasi siap diambil, dan pengingat belum diambil lewat tautan WhatsApp langsung dari aplikasi, sehingga komunikasi ke pelanggan lebih cepat.
29. Sebagai Pegawai, saya ingin draf order tersimpan otomatis di perangkat dan sinkron ke server jika sinyal internet putus sebentar, sehingga transaksi kasir tidak hilang.
30. Sebagai Pegawai, saya ingin mengajukan pembatalan order (jika sudah masuk tahap produksi) atau perubahan jumlah item setelah cetak nota kepada Owner, sehingga koreksi tetap terkontrol.

### D. Pembaruan Status QR, Hitung Ulang, & Serah Terima

31. Sebagai Pegawai, saya ingin melihat antrean kerja per tahap yang diurutkan dari estimasi selesai paling dekat dengan penanda jelas untuk order Express dan Quick, sehingga prioritas pengerjaan tidak tertukar.
32. Sebagai Pegawai, saya ingin memindai QR di label cucian lewat kamera HP/tablet dan langsung melihat satu tombol besar untuk memindahkan order ke tahap berikutnya, lalu kamera siap memindai order berikutnya, sehingga proses scan di area basah/produksi sangat cepat.
33. Sebagai Pegawai, saya ingin mencari order lewat nomor order jika label QR rusak atau tidak terbaca, sehingga alur produksi tetap berjalan.
34. Sebagai Pegawai, saya ingin mengoreksi status yang salah scan (mundur satu tahap) dengan memilih alasan, sehingga kesalahan ketuk bisa diperbaiki dengan jejak audit.
35. Sebagai Pegawai, saya ingin aplikasi mewajibkan hitung ulang item (total potong untuk kiloan, per item untuk satuan) dengan tombol plus/minus saat order masuk tahap Dikemas, dan mewajibkan pilihan alasan jika jumlahnya berbeda dari saat diterima, sehingga selisih langsung terdeteksi dan Owner menerima peringatan.
36. Sebagai Pegawai, saya ingin memindai QR saat pelanggan mengambil cucian, menerima pelunasan jika belum lunas, dan menandai order Diambil (serta ditolak oleh sistem jika belum lunas atau QR berasal dari outlet lain), sehingga serah terima aman.
37. Sebagai Pegawai, saya ingin melihat daftar cucian berstatus Belum Diambil (otomatis tertandai 1x24 jam setelah notifikasi siap diambil dikirim, sesuai durasi yang diatur Owner) dan mengirim pengingat WhatsApp, sehingga rak outlet tidak menumpuk.

### E. Kas Shift, Pengeluaran, Stok, & Stock Opname

38. Sebagai Pegawai, saya ingin mencatat pengeluaran kecil dari laci kas dengan foto bukti, sehingga uang keluar di shift tetap seimbang.
39. Sebagai Pegawai, saya ingin menutup shift dengan menghitung dan memasukkan jumlah kas fisik, lalu sistem menampilkan selisihnya apa adanya ke Owner tanpa perlu proses persetujuan, sehingga tutup kas cepat selesai.
40. Sebagai Pegawai, saya ingin mencatat stok masuk bahan baku per outlet beserta foto nota pembelian, sehingga saldo stok bertambah sesuai kedatangan barang.
41. Sebagai Pegawai, saya ingin menerima pengingat jadwal stock opname dari Owner, mengisi jumlah fisik tiap bahan, dan memilih alasan jika ada selisih, sehingga stok sistem langsung disesuaikan ke hasil hitung fisik dan selisih jumlah maupun nilai rupiahnya tampil ke Owner.
42. Sebagai Owner, saya ingin mengatur master bahan, stok minimum per outlet, standar pemakaian bahan per layanan (untuk pemakaian teoritis vs aktual), jadwal stock opname per outlet, serta menerima notifikasi stok menipis.

### F. Dashboard, Laporan, & Persetujuan Owner

43. Sebagai Owner, saya ingin melihat dashboard gabungan 3 outlet maupun filter per outlet (omzet hari ini, order masuk/selesai/terlambat/belum diambil, saldo kas, dan daftar peringatan), sehingga kondisi bisnis langsung terlihat dalam satu layar.
44. Sebagai Owner, saya ingin melihat laporan keuangan lengkap (omzet per layanan/kecepatan/metode bayar, kas shift dan selisihnya, piutang dan umurnya, pengeluaran operasional, laba rugi sederhana per outlet dan gabungan) dan mengekspornya ke Excel atau PDF.
45. Sebagai Owner, saya ingin melihat laporan operasional (riwayat lengkap tiap order, selisih jumlah item, kinerja pegawai per tahap, pemakaian diskon, pergantian tim, analisis pelanggan) dan mengekspornya.
46. Sebagai Owner, saya ingin menyetujui atau menolak pengajuan pembatalan order, refund, dan perubahan jumlah item setelah cetak nota dari satu pusat persetujuan.
47. Sebagai Pegawai dan Sistem Admin, saya ingin aplikasi Pegawai menerima pembaruan kode/fitur minor secara otomatis melalui Self-Hosted OTA Updates, sehingga perbaikan bug di 6 perangkat outlet tidak perlu instalasi APK manual satu per satu.

---

## Implementation Decisions

### 1. Arsitektur Sistem & Platform
- **Owner Web Base:** Single Page Application (SPA) menggunakan React 19, Vite, dan Tailwind CSS. Dioptimalkan untuk layar desktop/laptop dan tablet browser, dengan routing sisi klien, state management terpusat, serta dukungan unduh ekspor laporan (Excel/PDF).
- **Pegawai App Base:** Aplikasi Android native menggunakan React Native + Expo SDK 57. Mengintegrasikan modul kamera native untuk pemindaian QR berkelanjutan, modul Bluetooth Serial/ESC-POS untuk cetak nota dan label QR pada printer thermal 58mm/80mm di kertas biasa, serta mekanisme **Self-Hosted OTA Updates** (server update mandiri kompatibel dengan protokol Expo Updates) untuk distribusi pembaruan ke 6 perangkat outlet.
- **Backend API & Basis Data Terpusat:** Satu layanan REST/JSON API dengan basis data relasional terpusat yang memisahkan data transaksional per `outlet_id` (stok, kas, shift, jadwal, order) dan berbagi data master terpusat (pelanggan, kategori/layanan dasar, daftar pegawai, posisi). Komunikasi antarperangkat outlet menggunakan sinkronisasi real-time atau polling interval pendek pada layar antrean agar tablet kasir dan HP produksi di outlet yang sama selalu melihat status order terbaru.

### 2. Modul Inti (Deep Modules)

#### A. Modul Autentikasi, Perangkat, & Shift/Tim
- **Antarmuka:** Menyediakan kontrak autentikasi terpisah untuk Owner (email/username + password pribadi) dan Akun Pegawai Bersama per outlet (credential outlet + validasi `device_id` terdaftar).
- **Logika Shift & Atribusi Nama:** Satu outlet maksimal memiliki satu sesi shift aktif pada satu waktu, mendukung jam lintas tengah malam. Saat buka shift, sistem memuat jadwal tim dan menghasilkan peta atribusi `posisi_id -> pegawai_id[]`. Jika satu posisi diisi satu orang, seluruh aksi pada posisi tersebut otomatis tercatat atas namanya; jika lebih dari satu orang, UI memunculkan pemilih satu ketukan; jika posisi kosong, UI meminta pemilihan dari tim shift aktif.

#### B. Modul Katalog, Harga, & Mesin Kalkulasi Order (Pricing & Discount Engine)
- **Katalog Fleksibel:** Mendukung hierarki Kategori -> Layanan -> Matriks Harga per Kecepatan, dengan tabel penimpaan harga khusus per `outlet_id`. Tahapan pengerjaan didefinisikan per layanan dan dipetakan ke `posisi_id`. Layanan yang sudah terikat pada order historis tidak boleh dihapus fisik (hanya soft-disable).
- **Kalkulator Harga & Diskon:** Modul murni (pure domain module) yang menerima daftar item order, aturan pembulatan berat kiloan dari pengaturan Owner (tanpa pembulatan, ceil 0,5 kg, ceil 1 kg), minimum order kategori (misal 3 kg), dan daftar diskon terpilih beserta urutannya.
- **Aturan Gabungan Diskon:** Validasi memastikan maksimal satu diskon bertanda `is_combinable = false` dalam satu order (tidak bisa digabung dengan diskon lain). Diskon yang valid dihitung **secara berurutan** sesuai urutan pilihan kasir, dengan pembatasan akhir agar total potongan tidak melebihi subtotal order. Snapshot harga dan diskon disimpan permanen pada baris transaksi order.

#### C. Modul Siklus Order, QR, & Hitung Ulang (Order State Machine)
- **Pembuatan & Antrean:** Setiap order mendapatkan `order_code` unik dan payload QR unik. Jika order berisi beberapa layanan dengan tahapan berbeda, mesin status menyusun gabungan tahapan berurutan dan melewati otomatis tahap yang tidak berlaku untuk layanan tertentu.
- **Konkurensi Multi-Perangkat:** Menggunakan optimistic locking (berbasis versi/timestamp pembaruan pada record order) saat tablet dan HP outlet memperbarui status order yang sama; pembaruan pertama yang masuk ke server berlaku dan perangkat lain menerima status terbaru.
- **Gerbang Hitung Ulang (Dikemas):** Transisi menuju status `Dikemas` menolak penyimpanan jika jumlah potong/item belum diisi. Jika jumlah berbeda dari catatan awal saat diterima, transaksi tetap diizinkan masuk ke tahap berikutnya setelah alasan dipilih, sambil memicu flag peringatan ke dashboard Owner dan mencatat entri pada laporan selisih item.
- **Gerbang Serah Terima & Pengingat:** Transisi ke `Diambil` memvalidasi kesamaan `outlet_id` perangkat dengan `outlet_id` order serta status pembayaran `Lunas`. Penjadwal backend (cron/worker) menandai order berstatus `Siap Diambil` menjadi `Belum Diambil` apabila melewati batas durasi yang diatur Owner (default 24 jam) sejak notifikasi pertama dikirim.

#### D. Modul Two-Layer Offline/Server Autosave Draft & Cetak Thermal
- **Lapisan 1 (Draf Lokal):** Pada Pegawai App Base, form pembuatan order dan antrean aksi kasir menyimpan state secara otomatis ke penyimpanan lokal terstruktur pada perangkat, sehingga gangguan jaringan sesaat atau aplikasi tertutup mendadak tidak menghilangkan input.
- **Lapisan 2 (Autosave Server & Retry Queue):** Perubahan yang siap dikirim masuk ke antrean sinkronisasi dengan idempotency key per transaksi/aksi. Saat koneksi kembali, aplikasi mengirim antrean secara berurutan agar tidak terjadi duplikasi order.
- **Formatter Cetak Thermal:** Modul terpisah yang mengubah payload order menjadi perintah ESC/POS (58mm dan 80mm), menghasilkan struk pelanggan dan label QR di kertas struk biasa dengan ukuran modul QR yang aman dipindai kamera HP, serta mendukung cetak multi-label per kantong.

#### E. Modul Keuangan, Kas Shift, & Stok/Opname
- **Kas Shift:** Menghitung saldo sistem berdasarkan modal awal ditambah pemasukan tunai shift dikurangi pengeluaran kas laci. Saat tutup shift, kas fisik dicatat dan selisih dihitung tanpa ambang batas toleransi maupun alur persetujuan.
- **Laba Rugi Sederhana:** Menggabungkan total omzet terbayar/diakui per periode dikurangi estimasi HPP bahan (berdasarkan mutasi pemakaian/opname) dan biaya pengeluaran operasional per kategori per outlet.
- **Stok & Stock Opname:** Setiap outlet memiliki saldo stok independen tanpa fitur transfer antaroutlet. Pengaturan jadwal opname memicu notifikasi ke aplikasi outlet terkait. Penyimpanan hasil opname langsung memperbarui saldo stok ke angka fisik dan mencatat selisih kuantitas serta nilai rupiahnya untuk Owner.

#### F. Modul Persetujuan & Jejak Audit
- Mencatat log audit immutable (`actor_pegawai_id`, `device_id`, `outlet_id`, `action`, `before_value`, `after_value`, `timestamp`) untuk perubahan katalog/harga, diskon, pembatalan, refund, perubahan jumlah item pasca-cetak, koreksi mundur status, pergantian tim shift, selisih kas, dan selisih opname.

---

## Testing Decisions

Pengujian berfokus pada **perilaku eksternal (input, output, dan efek samping yang terlihat pengguna/API)**, bukan detail implementasi internal atau struktur UI semata. Karena proyek dimulai dari awal (greenfield), kerangka pengujian dibangun seiring modul inti berikut:

### 1. Unit Test (Logika Bisnis Murni)
- **Modul Kalkulasi Harga & Diskon:** Menguji aturan berat minimum (misal < 3 kg tetap dihitung 3 kg), ketiga mode pembulatan berat (tanpa pembulatan, ke atas 0,5 kg, ke atas 1 kg), perhitungan gabungan multi-diskon berurutan sesuai urutan input, penolakan penggabungan jika ada diskon `tidak bisa digabung`, serta batas potongan maksimal sebesar subtotal.
- **Modul Mesin Status Order & Atribusi Tim:** Menguji penggabungan tahapan dari layanan campuran dalam satu order, validasi wajib hitung ulang saat `Dikemas`, penolakan status `Diambil` jika belum lunas atau beda outlet, aturan transisi pengingat `Belum Diambil` setelah 1x24 jam, dan pemetaan nama pegawai otomatis berdasarkan posisi shift.
- **Modul Kas Shift & Stok/Opname:** Menguji perhitungan selisih kas (positif/negatif/nol) dan perhitungan selisih kuantitas serta nilai rupiah pada stock opname.

### 2. Integration Test (Kontrak API & Basis Data)
- **Autentikasi & Isolasi Perangkat/Outlet:** Memverifikasi penolakan login akun bersama dari `device_id` tak terdaftar atau perangkat outlet lain, serta pencabutan sesi perangkat oleh Owner.
- **Konsistensi Transaksi & Audit:** Memverifikasi pembuatan order (kiloan wajib berat + potong, satuan rincian per item), snapshot harga historis saat master harga diubah, pencatatan jejak audit pada koreksi/persetujuan, serta pencegahan duplikasi order lewat idempotency key saat retry sinkronisasi.
- **Konkurensi Multi-Perangkat:** Simulasi pembaruan status order yang sama secara bersamaan oleh dua perangkat berbeda untuk memastikan mekanisme penolakan konflik berjalan konsisten.

### 3. End-to-End (E2E) Test (Alur Kritis Pengguna)
- **Alur Kasir & QR Produksi (Pegawai App Base):** Buka shift & konfirmasi tim -> buat order campuran kiloan + satuan dengan dua diskon berurutan -> simulasi simpan draf lokal saat offline lalu sinkron saat online -> scan QR (mock kamera/payload QR) hingga tahap `Dikemas` dengan simulasi selisih jumlah item -> verifikasi peringatan muncul di **Owner Web Base** -> pelunasan dan serah terima `Diambil` -> tutup shift dan verifikasi laporan kas & laba rugi di Owner Web Base.

---

## Out of Scope

Item berikut secara sadar dikeluarkan dari cakupan PRD ini (sesuai Fase Lanjutan di BRD):
- Program member, poin loyalitas, dan paket langganan pelanggan (hanya menyiapkan struktur data dasar pelanggan).
- Layanan antar-jemput dan pelacakan kurir GPS.
- Aplikasi khusus pelanggan (self-service ordering).
- Integrasi payment gateway otomatis (QRIS dicatat manual sebagai metode bayar).
- Penggajian (payroll) lengkap dan absensi biometrik/sidik jari.
- Akuntansi penuh (jurnal umum, neraca, perpajakan).
- Transfer stok antaroutlet dan pengambilan cucian lintas outlet.
- Kebijakan lanjutan untuk cucian yang sangat lama tidak diambil (denda, penyitaan, atau donasi).

---

## Further Notes

- **Keamanan Akun Bersama:** Karena pegawai tidak memakai PIN pribadi, akurasi laporan kinerja per pegawai sangat bergantung pada kedisiplinan konfirmasi dan pergantian tim saat buka shift. Penambahan PIN 4 digit per pegawai dapat dipertimbangkan di masa depan tanpa merombak arsitektur akun bersama.
- **Ketahanan Label QR Kertas Biasa:** Karena label QR dicetak di kertas struk thermal biasa (bukan stiker tahan air), SOP operasional outlet perlu mewajibkan penyisipan label ke plastik pelindung atau pengokotan yang aman agar QR tetap terbaca hingga tahap `Dikemas` dan `Diambil`.
- **Kompatibilitas Printer Thermal:** Sebelum implementasi driver cetak ESC/POS di Expo SDK 57, tim teknis perlu mencatat merek dan tipe spesifik printer thermal Bluetooth yang sudah terpasang di ketiga outlet untuk memastikan ukuran karakter dan kepadatan cetak QR terbaca jelas oleh kamera.
