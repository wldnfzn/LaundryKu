# API Specification (REST/JSON)
## Sistem Manajemen Laundry Terpadu (3 Outlet)

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | API Specification Sistem Manajemen Laundry Terpadu |
| Versi | 1.0 (Draf) |
| Tanggal | 3 Desember 2026 |
| Base URL | `https://{domain}/api/v1` |
| Referensi | [BRD](./BRD_Sistem_Manajemen_Laundry.md) (v1.4), [SRS](./SRS_Sistem_Manajemen_Laundry.md), [DDD](./DDD_Sistem_Manajemen_Laundry.md) |

---

## 1. Konvensi Umum & Keamanan

### 1.1 Header Wajib

| Header | Berlaku Pada | Keterangan |
|---|---|---|
| `Content-Type` | Semua request JSON | `application/json` (kecuali upload media: `multipart/form-data`) |
| `Authorization` | Semua endpoint terproteksi | `Bearer <access_token>` |
| `X-Device-Id` | Semua endpoint `/outlet/*` | ID unik perangkat Android terdaftar (tablet kasir / HP produksi) |
| `X-Idempotency-Key` | Mutasi kritis (`/orders`, `/payments`, `/shift/open`, `/shift/close`, `/stock-opname`) | UUID v4 dari Pegawai App Base untuk mencegah duplikasi saat retry offline |

### 1.2 Standard Response Envelope

**Sukses (`200 OK`, `201 Created`):**
```json
{
  "success": true,
  "data": {},
  "meta": {
    "timestamp": "2026-12-03T10:15:30.000Z",
    "outletId": "out-1-uuid"
  }
}
```

**Sukses dengan Pagination (`GET` daftar):**
```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 64,
    "serverTime": "2026-12-03T10:15:30.000Z"
  }
}
```

**Error (`4xx` / `5xx`):**
```json
{
  "success": false,
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "Status order sudah diperbarui oleh perangkat lain.",
    "details": {
      "currentVersion": 4,
      "currentStatus": "DIKEMAS"
    }
  }
}
```

### 1.3 Kode Error Domain Utama

| HTTP Status | Error Code | Kondisi |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Input tidak valid (mis. kiloan tanpa berat atau jumlah potong) |
| `400` | `DISCOUNT_NOT_COMBINABLE` | Memilih lebih dari satu diskon ketika ada diskon `is_combinable: false` |
| `400` | `RECOUNT_REQUIRED` | Pindah ke `DIKEMAS` tanpa mengisi `jumlahItemKemas` |
| `400` | `RECOUNT_REASON_REQUIRED` | `jumlahItemKemas != jumlahItemTerima` tanpa mengisi alasan selisih |
| `400` | `ORDER_UNPAID` | Mencoba serah terima `DIAMBIL` saat status bayar belum `LUNAS` |
| `401` | `TOKEN_EXPIRED` / `TOKEN_REVOKED` | Access token kedaluwarsa atau sesi dicabut Owner |
| `403` | `DEVICE_NOT_REGISTERED` | `X-Device-Id` tidak terdaftar atau sudah dicabut |
| `403` | `SHIFT_NOT_OPEN` | Mencoba transaksi/scan saat outlet belum membuka shift |
| `403` | `WRONG_OUTLET_HANDOVER` | Scan QR serah terima untuk order milik outlet lain |
| `409` | `VERSION_CONFLICT` | Optimistic locking gagal (`version` tidak cocok) |

---

## 2. Autentikasi & Refresh Token (`/auth`)

### 2.1 `POST /auth/owner/login`
Login pribadi Owner untuk Owner Web Base.

**Request:**
```json
{
  "email": "owner@laundry.id",
  "password": "PasswordKuat123"
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOi...",
    "refreshToken": "def50200...",
    "expiresIn": 900,
    "user": {
      "id": "own-1",
      "role": "OWNER",
      "nama": "Bapak Wildan"
    }
  }
}
```

### 2.2 `POST /auth/outlet/login`
Login akun pegawai bersama per outlet; wajib mengikat `deviceId`.

**Request:**
```json
{
  "username": "outlet1_staff",
  "password": "StaffOutlet1",
  "deviceId": "ANDR-TAB-OUT1-001"
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOi...",
    "refreshToken": "abc90100...",
    "expiresIn": 900,
    "outlet": {
      "id": "out-1",
      "kode": "OUT1",
      "nama": "Outlet 1 - Pusat"
    },
    "device": {
      "deviceId": "ANDR-TAB-OUT1-001",
      "namaPerangkat": "Tablet Kasir Outlet 1",
      "tipe": "TABLET"
    }
  }
}
```

### 2.3 `POST /auth/refresh`
Memperbarui Access Token memakai Refresh Token (rotasi token). Untuk `OUTLET_STAFF`, backend memvalidasi `token_version` dan `registered_devices.is_active`.

**Request:**
```json
{
  "refreshToken": "abc90100..."
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOi...",
    "refreshToken": "xyz90200...",
    "expiresIn": 900
  }
}
```

### 2.4 `POST /auth/logout`
Menghapus refresh token sesi aktif.

---

## 3. Operasional Pegawai (`/outlet`)

### 3.1 Shift & Konfirmasi Tim

#### `GET /outlet/shift/current`
Mengambil sesi shift yang sedang `OPEN`, atau daftar shift & jadwal tim hari ini jika belum ada shift terbuka.

**Response (`200 OK` - Belum ada shift terbuka):**
```json
{
  "success": true,
  "data": {
    "hasOpenShift": false,
    "suggestedShift": {
      "shiftId": "shf-2",
      "nama": "Shift 2",
      "jamMulai": "16:00",
      "jamSelesai": "23:00",
      "lintasHari": false
    },
    "scheduledTeam": [
      { "posisiId": "pos-kasir", "posisiNama": "Kasir", "pegawai": [{ "id": "peg-1", "nama": "Rina" }] },
      { "posisiId": "pos-cuci", "posisiNama": "Pencuci", "pegawai": [{ "id": "peg-2", "nama": "Budi" }] },
      { "posisiId": "pos-setrika", "posisiNama": "Penyetrika", "pegawai": [{ "id": "peg-3", "nama": "Sari" }] }
    ],
    "allActivePegawai": [
      { "id": "peg-1", "nama": "Rina" },
      { "id": "peg-2", "nama": "Budi" },
      { "id": "peg-3", "nama": "Sari" },
      { "id": "peg-4", "nama": "Andi" }
    ]
  }
}
```

#### `POST /outlet/shift/open`
Header: `X-Idempotency-Key`. Membuka shift dan mencatat pergantian tim bila ada.

**Request:**
```json
{
  "shiftId": "shf-2",
  "tanggalOperasi": "2026-12-03",
  "modalAwal": 300000,
  "tim": [
    { "posisiId": "pos-kasir", "pegawaiId": "peg-1", "pegawaiAwalId": null },
    { "posisiId": "pos-cuci", "pegawaiId": "peg-4", "pegawaiAwalId": "peg-2" },
    { "posisiId": "pos-setrika", "pegawaiId": "peg-3", "pegawaiAwalId": null }
  ]
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "sesiShiftId": "sesi-99",
    "status": "OPEN",
    "waktuBuka": "2026-12-03T09:00:00.000Z",
    "modalAwal": 300000,
    "teamSubstitutionsRecorded": 1
  }
}
```

#### `POST /outlet/shift/close`
Header: `X-Idempotency-Key`. Menutup shift aktif tanpa toleransi selisih kas.

**Request:**
```json
{
  "kasFisik": 1485000,
  "ditutupOlehPegawaiId": "peg-1"
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "sesiShiftId": "sesi-99",
    "status": "CLOSED",
    "modalAwal": 300000,
    "totalTunaiMasuk": 1250000,
    "totalKasKecil": 50000,
    "kasSistem": 1500000,
    "kasFisik": 1485000,
    "selisihKas": -15000
  }
}
```

---

### 3.2 Pelanggan & Katalog Outlet

#### `GET /outlet/customers?q=0812`
Mencari pelanggan berdasarkan nama atau nomor HP.

#### `POST /outlet/customers`
**Request:** `{ "nama": "Ibu Maya", "noHp": "081298765432", "alamat": "Jl. Melati No. 4" }`

#### `GET /outlet/catalog`
Mengembalikan seluruh kategori, layanan, kecepatan, harga efektif untuk outlet pemanggil (harga khusus outlet atau harga dasar), aturan pembulatan outlet, tahapan per layanan, dan daftar diskon aktif yang berlaku hari ini untuk outlet tersebut.

---

### 3.3 Kasir POS & Pembayaran

#### `POST /outlet/orders`
Header: `X-Idempotency-Key`. Membuat order baru, menghitung harga + multi-diskon berurutan, menghasilkan `orderCode` dan `qrPayload`.

**Request:**
```json
{
  "pelangganId": "cust-12",
  "kasirPegawaiId": "peg-1",
  "catatanKhusus": "Pisahkan baju putih",
  "fotoKondisiPaths": ["/media/out-1/kondisi/a1b2.jpg"],
  "diskonIdsOrdered": ["disc-10pct", "disc-5k"],
  "items": [
    {
      "layananId": "lay-cks",
      "kecepatanId": "kec-oneday",
      "beratAktualKg": 2.4,
      "jumlahItemTerima": 12
    },
    {
      "layananId": "lay-suits",
      "kecepatanId": "kec-reg",
      "beratAktualKg": null,
      "jumlahItemTerima": 2
    }
  ],
  "pembayaranAwal": {
    "jumlah": 35000,
    "metode": "QRIS"
  }
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "id": "ord-142",
    "orderCode": "OUT1-20261203-0142",
    "qrPayload": "OUT1-20261203-0142-K9",
    "statusPengerjaan": "DITERIMA",
    "statusBayar": "DP",
    "estimasiSelesai": "2026-12-04T09:15:00.000Z",
    "subtotal": 65000,
    "diskonApplied": [
      { "nama": "Promo 10%", "nominalPotongan": 6500 },
      { "nama": "Potongan Rp5.000", "nominalPotongan": 5000 }
    ],
    "totalDiskon": 11500,
    "totalAkhir": 53500,
    "totalTerbayar": 35000,
    "sisaTagihan": 18500,
    "version": 1,
    "items": [
      {
        "id": "item-1",
        "namaLayanan": "Cuci Kering Setrika",
        "kecepatan": "One Day",
        "beratAktualKg": 2.4,
        "beratTagihKg": 3.0,
        "jumlahItemTerima": 12,
        "subtotalItem": 30000
      },
      {
        "id": "item-2",
        "namaLayanan": "Suits",
        "kecepatan": "Reguler",
        "jumlahItemTerima": 2,
        "subtotalItem": 35000
      }
    ]
  }
}
```

#### `POST /outlet/orders/:id/payments`
Header: `X-Idempotency-Key`. Mencatat pembayaran cicilan atau pelunasan.
**Request:** `{ "jumlah": 18500, "metode": "TUNAI", "kasirPegawaiId": "peg-1" }`

---

### 3.4 Polling Antrean, Scan QR, Hitung Ulang, & Serah Terima

#### `GET /outlet/orders/queue?stage=&updatedSince=2026-12-03T10:00:00Z&unclaimedOnly=false`
Endpoint polling ringan antara Tablet Kasir dan HP Produksi. Mengembalikan daftar order yang berubah sejak `updatedSince` beserta `meta.serverTime` untuk polling berikutnya, diurutkan dari `estimasiSelesai` terdekat.

#### `GET /outlet/orders/qr/:qrPayload`
Mencari order dari hasil scan kamera QR (alternatif manual: `GET /outlet/orders/by-code/:orderCode`).

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "id": "ord-142",
    "orderCode": "OUT1-20261203-0142",
    "statusPengerjaan": "DISETRIKA",
    "nextStage": {
      "kode": "DIKEMAS",
      "nama": "Dikemas",
      "posisiId": "pos-kemas",
      "wajibHitungUlang": true,
      "kandidatPegawai": [{ "id": "peg-3", "nama": "Sari" }]
    },
    "prioritas": "ONE_DAY",
    "version": 3,
    "items": [
      { "id": "item-1", "namaLayanan": "Cuci Kering Setrika", "jumlahItemTerima": 12 },
      { "id": "item-2", "namaLayanan": "Suits", "jumlahItemTerima": 2 }
    ]
  }
}
```

#### `PATCH /outlet/orders/:id/status`
Memindahkan status order ke tahap berikutnya (atau mundur 1 tahap jika `koreksiMundur: true`). Wajib membawa `version`.

**Request (Masuk tahap `DIKEMAS` dengan selisih item):**
```json
{
  "version": 3,
  "keStatus": "DIKEMAS",
  "pegawaiId": "peg-3",
  "catatan": "1 kaos tertinggal di rak setrika, sedang dicari",
  "hitungUlangItems": [
    { "itemId": "item-1", "jumlahKemas": 11, "alasanSelisih": "Tertinggal di area setrika" },
    { "itemId": "item-2", "jumlahKemas": 2, "alasanSelisih": null }
  ]
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "id": "ord-142",
    "statusPengerjaan": "DIKEMAS",
    "version": 4,
    "hasItemDiscrepancy": true
  }
}
```

#### `POST /outlet/orders/:id/whatsapp-notif-log`
Mencatat waktu pengiriman notifikasi WhatsApp `Siap Diambil` (menjadi acuan timer 1x24 jam) atau pengingat `Belum Diambil`.
**Request:** `{ "tipe": "SIAP_DIAMBIL" }` (atau `"PENGINGAT_BELUM_DIAMBIL"`).

#### `POST /outlet/orders/:id/handover`
Header: `X-Idempotency-Key`. Serah terima cucian ke pelanggan (`status -> DIAMBIL`). Menolak jika beda outlet (`403`) atau belum lunas (`400`).
**Request:** `{ "kasirPegawaiId": "peg-1", "pembayaranPelunasan": { "jumlah": 18500, "metode": "TUNAI" } }`

#### `POST /outlet/orders/:id/approval-requests`
Mengajukan pembatalan order, refund, atau perubahan jumlah item pasca-cetak nota ke Owner.
**Request:** `{ "tipe": "UBAH_ITEM_TERIMA", "pegawaiId": "peg-1", "alasan": "Salah hitung awal di depan pelanggan", "payload": { "itemId": "item-1", "jumlahBaru": 11 } }`

---

### 3.5 Stok, Stock Opname, & Kas Kecil (Outlet)

- **`GET /outlet/stock`**: Mengembalikan daftar bahan, `saldoQty`, `stokMinimum`, status di bawah minimum, dan flag `isOpnameDueToday`.
- **`POST /outlet/stock/in`**: Header `X-Idempotency-Key`. Request: `{ "pegawaiId", "fotoNotaPath", "items": [{ "bahanId", "qty", "hargaBeliTotal" }] }`.
- **`POST /outlet/stock-opname`**: Header `X-Idempotency-Key`. Request: `{ "pegawaiId", "items": [{ "bahanId", "stokFisik", "alasan" }] }`. Langsung menyesuaikan saldo dan mengembalikan selisih kuantitas serta Rupiah.
- **`POST /outlet/expenses/petty-cash`**: Header `X-Idempotency-Key`. Request: `{ "pegawaiId", "kategori": "Gas", "jumlah": 25000, "keterangan": "Beli gas 3kg", "fotoBuktiPath": "/media/out-1/kas_kecil/g1.jpg" }`.

---

## 4. Media Storage VPS Lokal (`/media`)

- **`POST /media/upload`**: `multipart/form-data` berisi `file` (JPEG/PNG maks 5MB), `outletId`, dan `kategori` (`kondisi`, `nota`, `kas_kecil`).
  - **Response (`201 Created`):** `{ "success": true, "data": { "path": "/media/out-1/nota/8f9a.jpg" } }`
- **`GET /media/:outletId/:category/:filename`**: Mengalirkan file gambar dari disk lokal VPS setelah memverifikasi token JWT (Owner dapat mengakses semua outlet; Pegawai hanya outlet miliknya).

---

## 5. Endpoint Owner Web Base (`/owner`)

Seluruh endpoint di bawah ini mensyaratkan JWT dengan role `OWNER`.

### 5.1 Dashboard & Laporan
- **`GET /owner/dashboard?outletId=&date=2026-12-03`**: Mengembalikan ringkasan omzet, order masuk/selesai/terlambat/belum diambil, saldo kas, data grafik perbandingan 3 outlet, dan daftar peringatan operasional (selisih kas, selisih opname, selisih item, stok minimum, pergantian tim, persetujuan tertunda).
- **`GET /owner/reports/revenue?outletId=&startDate=&endDate=`**: Omzet per kategori, layanan, kecepatan, dan metode bayar.
- **`GET /owner/reports/profit-loss?outletId=&startDate=&endDate=`**: Laba rugi sederhana (`pendapatan`, `hppPemakaianAktual`, `pengeluaranOperasional`, `labaBersih`).
- **`GET /owner/reports/shift-cash?outletId=&startDate=&endDate=`**: Riwayat kas shift dan selisihnya.
- **`GET /owner/reports/receivables?outletId=`**: Daftar piutang belum lunas beserta umurnya.
- **`GET /owner/reports/item-discrepancies?outletId=&startDate=&endDate=`**: Daftar order dengan selisih hitung ulang `Dikemas`.
- **`GET /owner/reports/staff-performance?outletId=&startDate=&endDate=`**: Jumlah order, kg, dan potong per pegawai per tahap.
- **`GET /owner/reports/export?type=profit-loss&format=xlsx&outletId=&startDate=&endDate=`**: Mengunduh file binary `.xlsx` atau `.pdf`.
- **`POST /owner/expenses`**: Mencatat pengeluaran operasional Owner (`outletId`, `kategori`, `jumlah`, `keterangan`, `fotoBuktiPath`).

### 5.2 Katalog, Harga Outlet, Pengaturan, & Diskon
- **`GET / POST / PATCH / DELETE /owner/catalog/categories`**
- **`GET / POST / PATCH / DELETE /owner/catalog/services`** (Delete mengembalikan soft-disable jika layanan sudah pernah dipakai di order).
- **`PUT /owner/catalog/outlet-prices`**: Menetapkan/menghapus harga khusus outlet `{ "outletId", "layananId", "kecepatanId", "hargaKhusus" }`.
- **`PATCH /owner/outlets/:id/settings`**: Mengatur `aturanPembulatan` (`EXACT`, `CEIL_0_5`, `CEIL_1_0`), `durasiPengingatJam`, dan jadwal stock opname.
- **`GET / POST / PATCH /owner/discounts`**: Mengelola diskon preset termasuk `isCombinable` dan `outletIds`.

### 5.3 Pegawai, Shift, Jadwal Tim, Perangkat, Persetujuan, & Audit
- **`GET / POST / PATCH /owner/staff`** dan **`/owner/positions`**
- **`GET / POST / PATCH /owner/shifts`** (shift fleksibel per outlet, mendukung lintas tengah malam)
- **`GET / PUT /owner/team-schedules`**: Menyusun jadwal tim harian atau menyimpan/menerapkan template mingguan.
- **`PATCH /owner/outlets/:id/shared-account`**: Mengganti kata sandi akun bersama dan menaikkan `token_version` untuk memutus semua sesi aktif.
- **`GET / POST / DELETE /owner/devices`**: Mendaftarkan `deviceId` baru (Tablet/HP) atau mencabut akses perangkat (`is_active = false`).
- **`GET /owner/approvals`** & **`POST /owner/approvals/:id/decide`** (`{ "decision": "APPROVED" | "REJECTED", "catatanOwner" }`)
- **`GET /owner/audit-logs?outletId=&entity=&startDate=&endDate=`**: Membaca log audit append-only.

---

## 6. Self-Hosted OTA Endpoint (`/ota`)

- **`GET /ota/manifest`**: Endpoint protokol Expo Updates. Menerima header `expo-platform: android`, `expo-runtime-version`, dan `expo-current-update-id`. Mengembalikan manifest JSON berisi URL bundle JS dan aset terbaru apabila tersedia versi lebih baru untuk `runtimeVersion` tersebut, atau `204 No Content` jika sudah mutakhir.
