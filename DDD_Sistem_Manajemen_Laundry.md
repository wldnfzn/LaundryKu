# Domain & Detailed Design Document (DDD)
## Sistem Manajemen Laundry Terpadu (3 Outlet)

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | DDD Sistem Manajemen Laundry Terpadu |
| Versi | 1.0 (Draf) |
| Tanggal | 3 Desember 2026 |
| Referensi | [BRD](./BRD_Sistem_Manajemen_Laundry.md) (v1.4), [PRD](./issues/prd.md), [SRS](./SRS_Sistem_Manajemen_Laundry.md) (v1.0), [SAD](./SAD_Sistem_Manajemen_Laundry.md) (v1.0), [HLD](./HLD_Sistem_Manajemen_Laundry.md) (v1.1) |
| Stack Terpilih | TypeScript (Fastify/Hono) + PostgreSQL + Prisma/Drizzle, React 19 + Vite + Tailwind CSS, React Native + Expo SDK 57 |

---

## Bagian I: Domain-Driven Design (DDD)

### 1. Bounded Contexts & Context Map

```mermaid
flowchart LR
    IAM["Identity & Device Context"] -->|Outlet & Device Guard| SHIFT["Shift & Team Context"]
    CAT["Catalog & Pricing Context"] -->|Snapshot Harga & Diskon| ORD["Order & Production Context"]
    SHIFT -->|Atribusi Nama Pegawai| ORD
    SHIFT -->|Sesi Shift Aktif| FIN["Finance & Kas Context"]
    ORD -->|Pembayaran & Piutang| FIN
    INV["Inventory & Opname Context"] -->|HPP Pemakaian Aktual| FIN
    ORD -->|Event Audit| AUD["Approval & Audit Context"]
    FIN -->|Event Audit| AUD
    INV -->|Event Audit| AUD
```

| Bounded Context | Tanggung Jawab Utama |
|---|---|
| **Identity & Device** | Autentikasi Owner, akun pegawai bersama per outlet, registrasi dan pencabutan `device_id`. |
| **Shift & Team** | Definisi shift dinamis lintas tengah malam, daftar nama pegawai, posisi kerja, jadwal tim, sesi shift aktif, dan resolusi atribusi nama. |
| **Catalog & Pricing** | Kategori, layanan, kecepatan, harga dasar & harga khusus outlet, aturan pembulatan kiloan, minimum berat, dan diskon preset. |
| **Order & Production** | Pembuatan order (`OUT1-YYYYMMDD-0001`), payload QR ber-checksum, mesin status gabungan layanan, gerbang hitung ulang `Dikemas`, serah terima `Diambil`, dan pengingat `Belum Diambil`. |
| **Finance & Kas** | Pembayaran, piutang, pengeluaran kas laci dan operasional, tutup shift tanpa toleransi selisih, dan laba rugi sederhana (HPP aktual). |
| **Inventory & Opname** | Saldo stok independen per outlet, stok masuk, jadwal stock opname, penyesuaian fisik tanpa toleransi, dan peringatan stok minimum. |
| **Approval & Audit** | Pusat persetujuan Owner (pembatalan, refund, ubah item pasca-cetak) dan log audit append-only. |

### 2. Aggregates, Entities, & Value Objects

| Aggregate Root | Entities di Dalamnya | Value Objects | Invarian Utama |
|---|---|---|---|
| **Order** | `ItemOrder`, `OrderDiskon`, `RiwayatStatus`, `Pembayaran` | `OrderCode`, `QrPayload`, `MoneyIDR`, `WeightKg`, `ItemCount` | Kiloan wajib `berat_kg > 0` dan `jumlah_item_terima >= 1`. Maksimal 1 diskon `is_combinable = false`. Transisi `Dikemas` wajib `jumlah_item_kemas`. Transisi `Diambil` wajib `LUNAS` dan `outlet_id` sama. |
| **SesiShift** | `PegawaiBertugasShift`, `PengeluaranKas` | `ShiftWindow`, `MoneyIDR` | Maksimal 1 `SesiShift` berstatus `OPEN` per outlet. Tidak ada transaksi sebelum `OPEN`. |
| **KatalogLayanan** | `Layanan`, `HargaLayanan`, `HargaOutlet`, `TahapanLayanan` | `RoundingRule`, `DurationHours` | Layanan yang sudah dipakai order hanya boleh di-soft-disable (`is_active = false`). |
| **StockOpname** | `DetailOpname` | `Quantity`, `MoneyIDR` | Hasil hitung fisik langsung menimpa saldo `StokOutlet` tanpa toleransi; selisih dicatat untuk Owner. |

### 3. Domain Events

- `ShiftOpened` / `TeamMemberSubstituted` (memicu peringatan pergantian tim ke Owner).
- `OrderCreated` (memicu snapshot harga/diskon dan pencatatan ke kas shift jika ada pembayaran awal).
- `OrderStatusChanged` (mencatat riwayat pegawai hasil atribusi posisi dan memeriksa konflik `version`).
- `ItemRecountMismatchDetected` (dipicu saat `jumlah_item_kemas != jumlah_item_terima`, mengirim peringatan ke Owner).
- `OrderMarkedUnclaimed` (dipicu worker setelah 1x24 jam dari `waktu_notif_siap_ambil`).
- `ShiftClosedWithVariance` (selisih kas != 0 dilaporkan ke Owner tanpa persetujuan).
- `StockOpnameCompleted` & `StockBelowMinimumDetected`.

---

## Bagian II: Detailed Design - Skema Basis Data (PostgreSQL)

Seluruh nilai uang menggunakan `BIGINT` (satuan Rupiah bulat, tanpa desimal pecahan) atau `NUMERIC(14,2)`. Seluruh timestamp menggunakan `TIMESTAMPTZ` (UTC di DB, ditampilkan WIB).

### 1. Tabel Inti & Autentikasi

- **`outlets`**: `id (UUID PK)`, `kode (VARCHAR(10) UNIQUE, mis. OUT1)`, `nama`, `alamat`, `no_wa`, `durasi_pengingat_jam (INT DEFAULT 24)`, `aturan_pembulatan (ENUM: EXACT, CEIL_0_5, CEIL_1_0)`, `jadwal_opname_cron_atau_tipe`, `created_at`.
- **`owners`**: `id (UUID PK)`, `email (UNIQUE)`, `password_hash`, `nama`, `created_at`.
- **`outlet_shared_accounts`**: `id (UUID PK)`, `outlet_id (FK -> outlets, UNIQUE)`, `username (UNIQUE)`, `password_hash`, `token_version (INT DEFAULT 1)`.
- **`registered_devices`**: `id (UUID PK)`, `outlet_id (FK -> outlets)`, `device_id (VARCHAR(128) UNIQUE)`, `nama_perangkat`, `tipe (ENUM: TABLET, MOBILE)`, `is_active (BOOLEAN)`, `last_seen_at`.

### 2. Tabel Pegawai, Posisi, Shift, & Tim

- **`pegawai`**: `id (UUID PK)`, `nama`, `no_hp`, `is_active (BOOLEAN)`.
- **`posisi_kerja`**: `id (UUID PK)`, `nama (mis. Kasir, Pencuci, Penyetrika, Pengemas, Petugas Stok)`, `urutan (INT)`, `is_active (BOOLEAN)`.
- **`shifts`**: `id (UUID PK)`, `outlet_id (FK)`, `nama`, `jam_mulai (TIME)`, `jam_selesai (TIME)`, `lintas_hari (BOOLEAN)`, `is_active (BOOLEAN)`.
- **`jadwal_tim`**: `id (UUID PK)`, `outlet_id (FK)`, `tanggal (DATE)`, `shift_id (FK)`, `posisi_id (FK)`, `pegawai_id (FK)`, `is_template (BOOLEAN)`, `hari_mingguan (INT NULL)`.
- **`sesi_shift`**: `id (UUID PK)`, `outlet_id (FK)`, `shift_id (FK)`, `tanggal_operasi (DATE)`, `status (ENUM: OPEN, CLOSED)`, `modal_awal (BIGINT)`, `kas_sistem (BIGINT NULL)`, `kas_fisik (BIGINT NULL)`, `selisih_kas (BIGINT NULL)`, `waktu_buka`, `waktu_tutup`, `ditutup_oleh_pegawai_id (FK NULL)`. Index unik parsial: `UNIQUE (outlet_id) WHERE status = 'OPEN'`.
- **`sesi_shift_tim`**: `id (UUID PK)`, `sesi_shift_id (FK)`, `posisi_id (FK)`, `pegawai_id (FK)`, `is_pengganti (BOOLEAN)`, `pegawai_awal_id (FK NULL)`.

### 3. Tabel Katalog, Harga, & Diskon

- **`kategori_layanan`**: `id (UUID PK)`, `nama`, `minimum_berat_kg (NUMERIC(5,2) DEFAULT 0)`, `is_active (BOOLEAN)`.
- **`kecepatan_layanan`**: `id (UUID PK)`, `nama`, `estimasi_jam (INT)`, `is_active (BOOLEAN)`.
- **`kategori_kecepatan`**: `kategori_id (FK)`, `kecepatan_id (FK)` (PK gabungan).
- **`layanan`**: `id (UUID PK)`, `kategori_id (FK)`, `nama`, `satuan (ENUM: KG, PCS, PASANG, M2)`, `wajib_hitung_item (BOOLEAN)`, `is_active (BOOLEAN)`.
- **`harga_layanan`**: `id (UUID PK)`, `layanan_id (FK)`, `kecepatan_id (FK)`, `harga_dasar (BIGINT)`, `UNIQUE (layanan_id, kecepatan_id)`.
- **`harga_outlet`**: `id (UUID PK)`, `outlet_id (FK)`, `layanan_id (FK)`, `kecepatan_id (FK)`, `harga_khusus (BIGINT)`, `UNIQUE (outlet_id, layanan_id, kecepatan_id)`.
- **`tahapan_layanan`**: `id (UUID PK)`, `layanan_id (FK)`, `kode_tahap (VARCHAR(30))`, `nama_tahap`, `urutan (INT)`, `posisi_id (FK)`.
- **`diskon_preset`**: `id (UUID PK)`, `nama`, `jenis (ENUM: PERCENT, FIXED)`, `nilai (NUMERIC(12,2))`, `cakupan (ENUM: ALL, CATEGORY, SERVICE)`, `target_id (UUID NULL)`, `outlet_ids (UUID[])`, `tanggal_mulai (DATE)`, `tanggal_selesai (DATE)`, `is_combinable (BOOLEAN DEFAULT TRUE)`, `is_active (BOOLEAN)`.

### 4. Tabel Order, QR, Pembayaran, & Status

- **`pelanggan`**: `id (UUID PK)`, `nama`, `no_hp (UNIQUE)`, `alamat (TEXT NULL)`, `created_at`. Index trigram pada `nama` dan `no_hp`.
- **`orders`**: `id (UUID PK)`, `outlet_id (FK)`, `sesi_shift_id (FK)`, `pelanggan_id (FK)`, `order_code (VARCHAR(30) UNIQUE)`, `qr_payload (VARCHAR(64) UNIQUE)`, `status_pengerjaan (VARCHAR(30))`, `status_bayar (ENUM: BELUM_LUNAS, DP, LUNAS)`, `is_belum_diambil (BOOLEAN DEFAULT FALSE)`, `waktu_notif_siap_ambil (TIMESTAMPTZ NULL)`, `estimasi_selesai (TIMESTAMPTZ)`, `subtotal (BIGINT)`, `total_diskon (BIGINT)`, `total_akhir (BIGINT)`, `total_terbayar (BIGINT DEFAULT 0)`, `catatan_khusus (TEXT NULL)`, `foto_kondisi_paths (TEXT[])`, `version (INT DEFAULT 1)`, `created_at`.
- **`order_items`**: `id (UUID PK)`, `order_id (FK)`, `layanan_id (FK)`, `kecepatan_id (FK)`, `nama_layanan_snapshot`, `satuan_snapshot`, `berat_aktual_kg (NUMERIC(6,2) NULL)`, `berat_tagih_kg (NUMERIC(6,2) NULL)`, `harga_satuan_snapshot (BIGINT)`, `jumlah_item_terima (INT)`, `jumlah_item_kemas (INT NULL)`, `alasan_selisih_item (TEXT NULL)`, `subtotal_item (BIGINT)`.
- **`order_diskon`**: `id (UUID PK)`, `order_id (FK)`, `diskon_id (FK)`, `urutan (INT)`, `nama_diskon_snapshot`, `jenis_snapshot`, `nilai_snapshot`, `nominal_potongan (BIGINT)`.
- **`pembayaran`**: `id (UUID PK)`, `order_id (FK)`, `outlet_id (FK)`, `sesi_shift_id (FK)`, `pegawai_id (FK)`, `device_id`, `jumlah (BIGINT)`, `metode (ENUM: TUNAI, TRANSFER, QRIS)`, `created_at`.
- **`riwayat_status`**: `id (UUID PK)`, `order_id (FK)`, `dari_status`, `ke_status`, `pegawai_id (FK)`, `posisi_id (FK)`, `device_id`, `catatan (TEXT NULL)`, `foto_path (TEXT NULL)`, `is_koreksi_mundur (BOOLEAN DEFAULT FALSE)`, `created_at`.

### 5. Tabel Stok, Opname, Keuangan, Persetujuan, & Audit

- **`bahan_baku`**: `id (UUID PK)`, `nama`, `satuan`, `harga_beli_terakhir (BIGINT)`, `is_active (BOOLEAN)`.
- **`stok_outlet`**: `id (UUID PK)`, `outlet_id (FK)`, `bahan_id (FK)`, `saldo_qty (NUMERIC(10,2))`, `stok_minimum (NUMERIC(10,2))`, `UNIQUE (outlet_id, bahan_id)`.
- **`mutasi_stok`**: `id (UUID PK)`, `outlet_id (FK)`, `bahan_id (FK)`, `jenis (ENUM: MASUK, PAKAI, OPNAME_ADJ)`, `qty_perubahan (NUMERIC(10,2))`, `nilai_rupiah (BIGINT)`, `pegawai_id (FK)`, `foto_nota_path (TEXT NULL)`, `created_at`.
- **`stock_opname`**: `id (UUID PK)`, `outlet_id (FK)`, `sesi_shift_id (FK)`, `pegawai_id (FK)`, `total_nilai_selisih (BIGINT)`, `created_at`.
- **`detail_opname`**: `id (UUID PK)`, `opname_id (FK)`, `bahan_id (FK)`, `stok_sistem (NUMERIC(10,2))`, `stok_fisik (NUMERIC(10,2))`, `selisih_qty (NUMERIC(10,2))`, `selisih_rupiah (BIGINT)`, `alasan (TEXT NULL)`.
- **`pengeluaran`**: `id (UUID PK)`, `outlet_id (FK)`, `sesi_shift_id (FK NULL)`, `sumber (ENUM: KAS_LACI, OPERASIONAL_OWNER)`, `kategori`, `jumlah (BIGINT)`, `keterangan`, `foto_bukti_path`, `pencatat_nama`, `created_at`.
- **`approval_requests`**: `id (UUID PK)`, `outlet_id (FK)`, `order_id (FK)`, `tipe (ENUM: BATAL_ORDER, REFUND, UBAH_ITEM_TERIMA)`, `payload_json (JSONB)`, `alasan`, `status (ENUM: PENDING, APPROVED, REJECTED)`, `diajukan_oleh_pegawai_id (FK)`, `diputuskan_at (TIMESTAMPTZ NULL)`.
- **`audit_logs`**: `id (UUID PK)`, `outlet_id (UUID NULL)`, `actor_type (OWNER, PEGAWAI, SYSTEM)`, `actor_id (UUID)`, `device_id (VARCHAR NULL)`, `action`, `entity`, `entity_id`, `before_json (JSONB NULL)`, `after_json (JSONB NULL)`, `created_at`.
- **`idempotency_keys`**: `key (UUID)`, `outlet_id (UUID)`, `status_code (INT)`, `response_json (JSONB)`, `created_at`, `PRIMARY KEY (key, outlet_id)`.

---

## Bagian III: Detailed Design - Kontrak API Utama (REST/JSON)

Base Path: `/api/v1`. Seluruh endpoint pegawai wajib menyertakan header `Authorization: Bearer <token>` dan `X-Device-Id: <device_id>`.

| Modul | Method & Endpoint | Ringkasan Request / Response & Validasi |
|---|---|---|
| **Auth** | `POST /auth/owner/login` | Body: `{ email, password }` -> `{ accessToken, owner }` |
| **Auth** | `POST /auth/outlet/login` | Body: `{ username, password, deviceId }` -> Validasi `registered_devices.is_active`; `403` jika tidak terdaftar. |
| **Shift** | `GET /outlet/shift/current` | Mengembalikan `sesi_shift` aktif atau jadwal tim untuk shift saat ini. |
| **Shift** | `POST /outlet/shift/open` | Body: `{ shiftId, modalAwal, tim: [{ posisiId, pegawaiId, pegawaiAwalId? }] }` -> Buka shift & kirim alert jika ada `pegawaiAwalId`. |
| **Shift** | `POST /outlet/shift/close` | Body: `{ kasFisik }` -> Hitung `kasSistem` & `selisihKas` (tanpa toleransi), tutup shift. |
| **Order** | `POST /outlet/orders` | Header `X-Idempotency-Key`. Body: `{ pelangganId, items: [...], diskonIdsOrdered: [...], pembayaranAwal?, catatanKhusus, fotoKondisiPaths }` -> `201 Created` (`orderCode`, `qrPayload`, `snapshot`). |
| **QR & Status** | `GET /outlet/orders/qr/:qrPayload` | Mengembalikan detail order, `version`, tahap berikutnya, dan flag `wajibHitungUlang` jika tahap berikut `DIKEMAS`. |
| **QR & Status** | `PATCH /outlet/orders/:id/status` | Body: `{ version, keStatus, hitungUlangItems?: [{ itemId, jumlahKemas, alasanSelisih? }], koreksiMundur?: boolean, alasanKoreksi? }` -> `409 Conflict` jika `version` tidak cocok. |
| **Serah Terima** | `POST /outlet/orders/:id/handover` | Body: `{ pembayaranPelunasan? }` -> Tolak `403` jika beda `outlet_id`, tolak `400` jika belum `LUNAS`. |
| **Stok & Opname** | `POST /outlet/stock-opname` | Body: `{ items: [{ bahanId, stokFisik, alasan? }] }` -> Langsung update `stok_outlet.saldo_qty`, catat selisih. |
| **Media (VPS Disk)** | `POST /media/upload` | Multipart form (`outlet_id`, `kategori: kondisi \| nota \| kas_kecil`). Simpan ke `/storage/outlets/{outlet_id}/{kategori}/{uuid}.jpg`; akses via `GET /media/{outlet_id}/{kategori}/{filename}` dengan Bearer token. |
| **Owner** | `GET /owner/reports/profit-loss` | Query: `outletId?`, `startDate`, `endDate` -> `{ pendapatan, hppBahan, pengeluaranOperasional, labaBersih }`. |

---

## Bagian IV: Algoritma Kritis & State Machine

### 1. Algoritma Kalkulasi Harga & Multi-Diskon Berurutan

1. **Resolusi Harga Item:**
   - Untuk setiap item order: ambil `harga_khusus` dari `harga_outlet` jika tersedia; jika tidak, ambil `harga_dasar` dari `harga_layanan`.
   - Jika `satuan == KG`:
     - Terapkan `aturan_pembulatan` outlet (`EXACT`: tetap; `CEIL_0_5`: `Math.ceil(berat * 2) / 2`; `CEIL_1_0`: `Math.ceil(berat)`).
     - `berat_tagih = Math.max(berat_terbulat, kategori.minimum_berat_kg)`.
     - `subtotal_item = Math.round(berat_tagih * harga_satuan)`.
   - Jika `satuan != KG`: `subtotal_item = jumlah_item_terima * harga_satuan`.
2. **Validasi & Kalkulasi Diskon Berurutan:**
   - `subtotal_order = sum(subtotal_item)`.
   - Jika jumlah diskon terpilih `> 1` dan ada minimal satu diskon dengan `is_combinable == false`, tolak dengan `400 Bad Request`.
   - Inisialisasi `sisa_tagihan = subtotal_order`.
   - Loop `diskon` sesuai urutan array `diskonIdsOrdered` yang dipilih kasir:
     - Jika `jenis == PERCENT`: `potongan = Math.round(sisa_tagihan * (nilai / 100))`.
     - Jika `jenis == FIXED`: `potongan = Math.min(sisa_tagihan, nilai)`.
     - `sisa_tagihan = Math.max(0, sisa_tagihan - potongan)`.
     - Simpan `potongan` ke baris `order_diskon`.
   - `total_akhir = sisa_tagihan`.

### 2. Generator Kode Order & Payload QR Ber-Checksum

- **Format `order_code`:** `{KODE_OUTLET}-{YYYYMMDD}-{URUTAN_4_DIGIT}` (contoh: `OUT1-20261203-0042`). Urutan di-reset per hari per outlet menggunakan sequence/counter atomik di PostgreSQL.
- **Format `qr_payload`:** `{order_code}-{CHK2}` di mana `CHK2` adalah 2 karakter alfanumerik checksum CRC/hash singkat dari `order_code` + salt server. Ukuran string sekitar 22 karakter sehingga tetap padat dan mudah terbaca kamera pada kertas struk 58mm.

### 3. Perhitungan HPP Bahan & Laba Rugi Sederhana

Sesuai keputusan desain bahwa HPP dihitung dari pemakaian aktual hasil Stock Opname + pembelian pada periode berjalan:
- **HPP Pemakaian Bahan:** `Nilai Stok Awal Periode + Total Nilai Pembelian Stok Masuk - Nilai Stok Akhir (hasil opname/saldo akhir periode)`.
- **Laba Bersih:** `Total Pendapatan Order (sesuai periode) - HPP Pemakaian Bahan - Total Pengeluaran Operasional (Kas Laci + Operasional Owner)`.

### 4. Resolusi Atribusi Pegawai dari Tim Shift

Saat Pegawai App Base melakukan aksi yang terikat ke `posisi_id` pada `sesi_shift` aktif:
- Query `sesi_shift_tim` untuk `(sesi_shift_id, posisi_id)`:
  - Jika hasil = **1 pegawai**: otomatis catat `pegawai_id` tersebut.
  - Jika hasil **> 1 pegawai**: klien menampilkan pemilih 1 ketukan berisi nama-nama di posisi tersebut sebelum mengirim request.
  - Jika hasil = **0 pegawai** (posisi kosong): klien menampilkan daftar seluruh tim shift aktif untuk dipilih 1 ketukan.
