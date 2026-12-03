# Software Architecture Document (SAD)
## Sistem Manajemen Laundry Terpadu (Owner Web Base & Pegawai App Base)

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | SAD Sistem Manajemen Laundry Terpadu |
| Versi | 1.0 (Draf) |
| Tanggal | 3 Desember 2026 |
| Referensi | [BRD](./BRD_Sistem_Manajemen_Laundry.md) (v1.4), [PRD](./issues/prd.md), [SRS](./SRS_Sistem_Manajemen_Laundry.md) (v1.0) |
| Cakupan | Fase 1, Fase 2, dan Fase 3 (3 Outlet) |

---

## 1. Pendahuluan dan Prinsip Arsitektur

Dokumen ini menjelaskan arsitektur perangkat lunak **Sistem Manajemen Laundry Terpadu** yang melayani 3 outlet dengan dua aplikasi klien dan satu backend terpusat.

**Prinsip Arsitektur Utama:**
1. **Satu Sumber Kebenaran (Single Source of Truth):** Seluruh 3 outlet terhubung ke satu basis data relasional terpusat sehingga Owner memantau kondisi real-time tanpa sinkronisasi manual antar-outlet.
2. **Isolasi Transaksional per Outlet:** Data operasional (order, shift, kas, stok, jadwal tim, perangkat) terisolasi ketat per `outlet_id`, sementara data pelanggan dan katalog dasar dipakai bersama.
3. **Pemisahan Logika Bisnis Inti (Pure Domain Core):** Aturan perhitungan harga, pembulatan kiloan, multi-diskon berurutan, dan transisi status order dipisahkan dari antarmuka agar dapat diuji secara terisolasi.
4. **Ketahanan Jaringan Tanpa Kompleksitas CRDT:** Pegawai App Base memakai pola **Two-Layer Offline/Server Autosave Draft** (online-first dengan draf lokal dan antrean retry idempoten), menghindari kerumitan sinkronisasi konflik penuh.
5. **Auditabilitas Penuh:** Seluruh aksi sensitif dan selisih (kas/stok/item) tercatat secara append-only dan terhubung ke nama pegawai berdasarkan atribusi tim shift.

---

## 2. Pandangan Konteks Sistem (C4 Level 1)

```mermaid
flowchart TB
    Owner["Owner (Browser Desktop/Mobile)"] -->|HTTPS| Sys["Sistem Manajemen Laundry Terpadu"]
    Pegawai["Pegawai Outlet (1 Tablet + 1 HP per Outlet)"] -->|App Native| Sys
    Sys -->|Bluetooth ESC/POS| Printer["Printer Thermal 58mm/80mm (3 Outlet)"]
    Sys -->|Deep Link| WA["WhatsApp di Perangkat Outlet"]
    Sys -->|Expo Updates| OTA["Server Self-Hosted OTA"]
```

- **Owner:** Mengakses **Owner Web Base** untuk melihat dashboard gabungan/per outlet, laporan, persetujuan, dan mengatur katalog, diskon, shift, jadwal tim, serta perangkat terdaftar.
- **Pegawai Outlet:** Mengakses **Pegawai App Base** menggunakan satu akun bersama per outlet pada tablet kasir dan HP produksi untuk transaksi POS, scan QR status, hitung ulang, kas shift, dan stock opname.
- **Sistem Eksternal:** Printer thermal Bluetooth (nota & label QR kertas biasa), aplikasi WhatsApp lokal (deep link pesan siap diambil/pengingat), dan Self-Hosted OTA Server (distribusi pembaruan kode aplikasi Android).

---

## 3. Pandangan Kontainer & Komponen (C4 Level 2 & 3)

### 3.1 Diagram Kontainer

```mermaid
flowchart TB
    subgraph ClientOwner ["Klien Owner"]
        Web["Owner Web Base (React 19 + Vite + Tailwind CSS)"]
    end

    subgraph ClientPegawai ["Klien Pegawai (6 Perangkat di 3 Outlet)"]
        App["Pegawai App Base (React Native + Expo SDK 57)"]
        LocalDB["Lapisan 1: Local Storage / SQLite (Draft & Retry Queue)"]
        App <--> LocalDB
    end

    subgraph Backend ["Server Aplikasi (Modular Monolith)"]
        API["REST/JSON API Server"]
        Worker["Background Scheduler & Worker"]
        OTA["Self-Hosted OTA Updates Server"]
    end

    subgraph Data ["Lapisan Data"]
        DB[("Basis Data Relasional Terpusat")]
        Obj[("Object Storage (Foto Bukti & Kondisi Cucian)")]
    end

    Web -->|HTTPS REST/JSON| API
    App -->|HTTPS REST/JSON + X-Device-Id + Idempotency-Key| API
    App <-->|Manifest & Bundle JS| OTA
    API <--> DB
    API <--> Obj
    Worker <--> DB
```

### 3.2 Dekomposisi Komponen per Kontainer

#### A. Owner Web Base (React 19 + Vite + Tailwind CSS)
- **Auth & Session Guard:** Menangani login pribadi Owner, penyegaran token, dan proteksi rute.
- **Dashboard & Analytics Module:** Visualisasi omzet harian/mingguan/bulanan, filter `Semua Outlet` atau per `outlet_id`, serta panel peringatan real-time (stok minimum, selisih kas, selisih opname, selisih item, order terlambat, pergantian tim).
- **Catalog, Pricing & Discount Manager:** UI CRUD kategori, layanan, kecepatan, harga dasar, harga khusus outlet, aturan pembulatan kiloan, serta diskon preset (`is_combinable`).
- **Shift, Team & Device Manager:** Pengaturan shift dinamis lintas tengah malam, jadwal tim mingguan/harian, serta pendaftaran/pencabutan `device_id` outlet.
- **Approval & Audit Viewer:** Pusat persetujuan pembatalan, refund, dan koreksi item pasca-cetak, serta penampil log audit dan ekspor laporan (Excel/PDF).

#### B. Pegawai App Base (React Native + Expo SDK 57)
- **Device & Shift Gate:** Memastikan perangkat memiliki `device_id` terdaftar, memuat sesi shift aktif, serta memandu konfirmasi atau pergantian tim saat buka shift.
- **POS & Pricing Client:** Form input order (kiloan wajib berat + total potong; satuan per potong), pemilih diskon berurutan, dan preview kalkulasi.
- **Two-Layer Draft & Sync Manager:**
  - *Lapisan 1 (Local Draft):* Autosave input form order yang belum selesai ke penyimpanan lokal agar tahan terhadap aplikasi tertutup mendadak.
  - *Lapisan 2 (Sync Queue):* Mengirim mutasi ke API dengan `X-Idempotency-Key`. Jika offline/timeout, menyimpan payload di antrean FIFO lokal dan melakukan retry otomatis saat koneksi pulih.
- **QR Scanner & Quick Status Module:** Pembaca kamera kontinu untuk QR label order, pencarian nomor order cadangan, tombol aksi satu ketukan ke tahap berikutnya, serta modal wajib hitung ulang saat masuk tahap `Dikemas`.
- **ESC/POS Thermal Printer Bridge:** Menghubungkan aplikasi ke printer thermal Bluetooth (58mm/80mm) untuk mencetak struk nota dan label QR pada kertas biasa (mendukung cetak ulang & multi-label per kantong).
- **OTA Update Manager:** Memeriksa manifest pembaruan dari Self-Hosted OTA Server dan mengunduh bundle pembaruan secara senyap untuk diterapkan pada restart berikutnya.

#### C. Backend API & Worker (Modular Monolith)
Backend dirancang sebagai **Modular Monolith** (satu unit deployment dengan batas modul internal yang tegas) agar pengembangan dan pemeliharaan untuk skala 3 outlet tetap ringkas namun siap dipecah bila dibutuhkan nanti. Pilihan stack spesifik backend dan basis data relasional `[ditetapkan saat setup proyek, misalnya Node.js/TypeScript + PostgreSQL]`.

Modul internal backend:
1. **Auth & Device Module:** Validasi JWT Owner, validasi akun bersama + `device_id`, dan pencabutan sesi.
2. **Shift & Attribution Module:** Manajemen sesi shift aktif per outlet dan resolusi otomatis `posisi_id -> pegawai_id` untuk setiap aktivitas.
3. **Catalog & Pricing Engine:** Resolusi harga dasar vs harga khusus outlet, aturan pembulatan (`EXACT`, `CEIL_0_5`, `CEIL_1_0`), minimum order, dan kalkulator multi-diskon berurutan.
4. **Order State Machine:** Penggabungan tahapan campuran layanan, kontrol konkurensi (`version`), validasi gerbang `Dikemas` dan `Diambil`.
5. **Finance & Inventory Module:** Perhitungan kas shift, pengeluaran, laporan laba rugi sederhana, mutasi stok per outlet, dan eksekusi stock opname.
6. **Notification, Approval & Audit Module:** Pembuatan peringatan Owner, alur persetujuan, dan penulisan log audit immutable.
7. **Background Worker:** Cron job untuk menandai order `Siap Diambil` menjadi `Belum Diambil` setelah melewati batas waktu (default 24 jam) dan memicu pengingat jadwal stock opname.

---

## 4. Arsitektur Data & Strategi Konsistensi

- **Isolasi Multi-Outlet:** Setiap tabel transaksional (`sesi_shift`, `orders`, `pembayaran`, `stok_outlet`, `mutasi_stok`, `stock_opname`, `pengeluaran`, `perangkat`) memiliki kolom `outlet_id` yang diindeks dan divalidasi otomatis oleh middleware autentikasi berdasarkan token outlet/perangkat.
- **Optimistic Locking pada Order:** Tabel `orders` menyimpan kolom `version` (integer). Setiap pembaruan status dari tablet kasir maupun HP produksi wajib menyertakan `version` terakhir yang dibaca. Jika ada dua perangkat memperbarui order bersamaan, hanya pembaruan pertama yang berhasil; permintaan kedua menerima `409 Conflict` dan me-refresh status terbaru.
- **Idempotency pada Transaksi:** Tabel `idempotency_keys` menyimpan `(key, outlet_id, response_snapshot, created_at)` untuk mencegah pembuatan order atau pembayaran ganda ketika Pegawai App Base mengirim ulang antrean sinkronisasi.
- **Presisi Finansial & Waktu:** Nominal Rupiah disimpan sebagai integer/decimal presisi tetap (bukan floating-point). Seluruh timestamp disimpan dalam UTC di basis data dan dikonversi ke `Asia/Jakarta` (WIB) pada lapisan tampilan/laporan.

---

## 5. Alur Data Kritis (Sequence Diagrams)

### 5.1 Two-Layer Autosave Draft & Cetak QR saat Order Baru

```mermaid
sequenceDiagram
    actor K as Pegawai (Tablet Kasir)
    participant UI as POS UI
    participant L1 as Lapisan 1 (Local Draft)
    participant L2 as Lapisan 2 (Sync Queue)
    participant API as Backend API
    participant P as Printer Bluetooth

    K->>UI: Input pelanggan, berat, jumlah potong, diskon
    UI->>L1: Autosave perubahan input secara lokal
    K->>UI: Tekan Simpan Order
    UI->>L2: Masukkan ke antrean dengan X-Idempotency-Key
    alt Koneksi Online
        L2->>API: POST /orders (Idempotency-Key)
        API-->>L2: 201 Created (order_code, qr_payload, snapshot)
        L2->>L1: Hapus draf lokal & tandai tersinkron
        L2-->>UI: Tampilkan sukses
        UI->>P: Kirim perintah ESC/POS (Nota + Label QR)
    else Koneksi Putus Sementara
        L2--xAPI: Network Timeout
        L2-->>UI: Tandai "Menunggu Sinkronisasi" (data aman di perangkat)
        Note over L2,API: Retry otomatis FIFO saat koneksi kembali
    end
```

### 5.2 Scan QR Multi-Perangkat & Gerbang Hitung Ulang (Dikemas)

```mermaid
sequenceDiagram
    actor O as Pegawai (HP Produksi)
    participant App as Pegawai App Base
    participant API as Backend API
    participant DB as Basis Data
    participant Web as Owner Web Base

    O->>App: Scan QR Label Order
    App->>API: GET /orders/qr/{qr_payload}
    API-->>App: Detail order + status saat ini + version (v=3)
    O->>App: Ketuk "Pindah ke Dikemas" & isi hitung ulang (14 pcs, terima 15 pcs)
    App->>App: Wajib pilih alasan selisih
    App->>API: PATCH /orders/{id}/status (next=DIKEMAS, v=3, alasan)
    API->>DB: Cek version == 3 & atribusi nama Pengemas dari shift aktif
    alt Version Cocok
        API->>DB: Update status, version=4, simpan peringatan selisih item
        API-->>App: 200 OK
        API-->>Web: Peringatan selisih item tampil di Dashboard Owner
    else Konflik (Sudah diubah perangkat lain)
        API-->>App: 409 Conflict + status terbaru (v=4)
    end
```

---

## 6. Arsitektur Keamanan & Kontrol Akses

1. **Pemisahan Kredensial:**
   - **Owner:** Token JWT dengan role `OWNER` (akses ke seluruh `outlet_id` dan endpoint konfigurasi/laporan).
   - **Pegawai Outlet:** Token JWT dengan role `OUTLET_STAFF`, terikat pada `outlet_id` dan `device_id`. Middleware backend menolak permintaan jika `X-Device-Id` pada header tidak cocok dengan token atau telah dicabut oleh Owner.
2. **Keamanan Transport & Penyimpanan:** Seluruh lalu lintas API menggunakan HTTPS/TLS. Kata sandi di-hash menggunakan bcrypt/Argon2.
3. **Kontrol Tanpa PIN Pribadi:** Karena pegawai memakai akun bersama, keamanan integritas data ditegakkan melalui: (a) pembatasan perangkat terdaftar, (b) wajib konfirmasi tim saat buka shift, (c) pembatasan diskon hanya dari preset Owner, (d) pusat persetujuan Owner untuk pembatalan/refund/ubah item, dan (e) log audit append-only.

---

## 7. Arsitektur Deployment & Operasional

- **Lingkungan (Environments):** Minimal dua lingkungan terpisah, yaitu `Staging` (untuk uji coba fitur & OTA sebelum rilis) dan `Production` (melayani 3 outlet).
- **Hosting Komponen:**
  - **Owner Web Base:** File statis hasil build Vite disajikan melalui CDN/web server dengan HTTPS.
  - **Backend API, Worker, & Self-Hosted OTA Server:** Berjalan di server/VPS atau container terkelola dengan proses worker terpisah untuk penjadwalan (pengingat 1x24 jam dan opname) serta endpoint statis untuk manifest/bundle Expo Updates.
  - **Basis Data & Object Storage:** Basis data relasional terkelola dengan backup otomatis harian; foto bukti pengeluaran, nota pembelian, dan kondisi cucian disimpan di Object Storage (bukan di dalam database) dan direferensikan lewat URL aman.

---

## 8. Ringkasan Keputusan Arsitektur (ADR)

| ID | Keputusan | Alasan | Konsekuensi / Batasan |
|---|---|---|---|
| ADR-01 | Backend **Modular Monolith** | Tim kecil dan skala awal 3 outlet; menghindari kompleksitas jaringan microservices sambil menjaga batas modul tetap bersih. | Semua modul berbagi satu database; perlu menjaga disiplin batas antarmodul. |
| ADR-02 | **Two-Layer Draft & Sync Queue** (bukan Full Offline CRDT) | Sesuai kebutuhan jaringan outlet yang hanya putus sesekali; jauh lebih cepat dibangun dan minim konflik data kas/stok. | Fitur real-time lintas perangkat (seperti scan QR dan tutup shift) tetap mengandalkan koneksi aktif ke server. |
| ADR-03 | **Optimistic Locking (`version`)** untuk pembaruan status | Tablet kasir dan HP produksi di satu outlet mengakses order yang sama secara bersamaan. | Klien harus menangani respons `409 Conflict` dengan menyegarkan tampilan status order terbaru. |
| ADR-04 | **Self-Hosted OTA Updates** pada Expo SDK 57 | Mempercepat perbaikan bug UI/logika JS ke 6 perangkat Android outlet tanpa harus instal ulang APK manual di tiap cabang. | Perubahan modul native (seperti driver Bluetooth baru) tetap membutuhkan build APK baru. |
| ADR-05 | Pemisahan **Pure Domain Engine** untuk Harga & Diskon | Aturan pembulatan kiloan dan multi-diskon berurutan sangat kritis dan sering diuji; pemisahan memudahkan unit test penuh. | Tidak ada logika perhitungan harga yang boleh ditanam langsung di komponen UI atau query SQL. |
