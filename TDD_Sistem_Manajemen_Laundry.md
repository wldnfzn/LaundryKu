# Test Design Document (TDD)
## Sistem Manajemen Laundry Terpadu (3 Outlet)

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | Test Design Document (TDD) Sistem Manajemen Laundry Terpadu |
| Versi | 1.0 (Draf) |
| Tanggal | 3 Desember 2026 |
| Referensi | [BRD](./BRD_Sistem_Manajemen_Laundry.md) (v1.4), [PRD](./issues/prd.md), [SRS](./SRS_Sistem_Manajemen_Laundry.md), [DDD](./DDD_Sistem_Manajemen_Laundry.md), [API Spec](./API_Specification.md), [UI/UX Spec](./UI_UX_Specification.md) |

---

## 1. Pendahuluan dan Strategi Pengujian

Dokumen ini mendefinisikan rencana pengujian, desain kasus uji (Unit, Integration, dan E2E), strategi isolasi database/perangkat keras, serta kriteria kelulusan untuk **Owner Web Base**, **Pegawai App Base**, dan **Backend API**.

### 1.1 Prinsip Pengujian
- **Uji Perilaku Eksternal:** Pengujian memverifikasi input, output API/UI, perubahan saldo database, dan log audit yang dihasilkan, bukan detail implementasi internal fungsi.
- **Eksekusi Lokal oleh Developer:** Seluruh suite dijalankan secara manual di mesin lokal developer sebelum merge/rilis (belum menggunakan CI gate otomatis pada fase awal).

### 1.2 Stack Pengujian per Workspace

| Komponen | Framework & Tools | Cakupan |
|---|---|---|
| **Backend API & Pure Domain** | `Vitest` + `Supertest` | Unit test kalkulasi/state machine, Integration test REST API + PostgreSQL |
| **Owner Web Base** | `Vitest` + `React Testing Library` + `Playwright` | Component test & E2E browser (Light & Dark mode, ekspor laporan) |
| **Pegawai App Base (Expo)** | `Jest` + `React Native Testing Library` + `Maestro` | Component/draft offline test & E2E flow di emulator Android |

### 1.3 Strategi Database & Mock Perangkat Keras
- **PostgreSQL Test Database:** Menggunakan instance PostgreSQL lokal/container khusus test. Migrasi Prisma/Drizzle dijalankan sekali sebelum suite, dan seluruh tabel di-truncate antar-test-case agar setiap skenario terisolasi penuh (menguji constraint unik, foreign key, dan partial index `sesi_shift` secara nyata).
- **Mock Hardware & External Adapter:**
  - *Printer Thermal Bluetooth (ESC/POS):* Di-mock melalui interface `PrinterAdapter` yang memverifikasi payload teks nota, keberadaan `qrPayload`, dan penanda `EXPRESS`/`QUICK`.
  - *Kamera Scan QR:* Di-mock pada E2E mobile dengan menyuntikkan string `qrPayload` langsung ke handler scan.
  - *WhatsApp Deep Link:* Memverifikasi URL `https://wa.me/...` yang dibentuk tanpa membuka aplikasi eksternal.

---

## 2. Data Uji Standar (Test Fixtures)

- **Outlet:** `OUT1` (Outlet 1 - Pusat), `OUT2` (Outlet 2), `OUT3` (Outlet 3).
- **Perangkat Terdaftar:** `ANDR-TAB-OUT1-001` (Tablet), `ANDR-MOB-OUT1-002` (HP), serta perangkat tak terdaftar `UNKNOWN-DEV-999`.
- **Pegawai & Posisi:** Rina (Kasir), Budi (Pencuci), Sari (Penyetrika & Pengemas), Andi (Petugas Stok).
- **Katalog & Harga:**
  - `Cuci Kering Setrika` (`KG`, min `3 kg`): Reguler `Rp7.000/kg`, One Day `Rp10.000/kg`, Khusus `OUT2` One Day `Rp12.000/kg`.
  - `Suits` (`PCS`, wajib hitung item): Reguler `Rp17.500/pcs`.
- **Diskon Preset:** `DISC_10_PCT` (`10%`, `isCombinable: true`), `DISC_5K` (`Rp5.000`, `isCombinable: true`), `DISC_PROMO_TUNGGAL` (`20%`, `isCombinable: false`).

---

## 3. Kasus Uji Unit (Unit Test - Pure Domain)

| ID | Modul | Skenario Uji | Ekspektasi Hasil |
|---|---|---|---|
| `UT-01` | Pricing Engine | Berat `2.4 kg` pada kategori min `3 kg` dengan `EXACT` | Berat tagih `3.0 kg`, subtotal dihitung dari `3.0 kg` |
| `UT-02` | Pricing Engine | Berat `3.2 kg` dengan aturan `CEIL_0_5` vs `CEIL_1_0` | `CEIL_0_5` -> `3.5 kg`; `CEIL_1_0` -> `4.0 kg` |
| `UT-03` | Pricing Engine | Harga khusus `OUT2` vs harga dasar `OUT1` | `OUT2` memakai `Rp12.000/kg`, `OUT1` memakai `Rp10.000/kg` |
| `UT-04` | Discount Engine | Gabungan 2 diskon berurutan (`10%` lalu `Rp5.000` pada `Rp100.000`) | Potongan 1 = `Rp10.000`, Potongan 2 = `Rp5.000`, Total Akhir = `Rp85.000` |
| `UT-05` | Discount Engine | Gabungan 2 diskon persen (`10%` lalu `10%` pada `Rp100.000`) | Sisa setelah diskon 1 = `Rp90.000`, diskon 2 = `Rp9.000`, Total = `Rp81.000` |
| `UT-06` | Discount Engine | Urutan berbeda: `Rp5.000` dulu lalu `10%` pada `Rp100.000` | Sisa setelah diskon 1 = `Rp95.000`, diskon 2 = `Rp9.500`, Total = `Rp85.500` |
| `UT-07` | Discount Engine | Memilih `DISC_PROMO_TUNGGAL` (`isCombinable: false`) bersama diskon lain | Mengembalikan error `DISCOUNT_NOT_COMBINABLE` |
| `UT-08` | Discount Engine | Diskon nominal melebihi subtotal (`Rp50.000` pada subtotal `Rp30.000`) | Total potongan dibatasi `Rp30.000`, Total Akhir = `Rp0` |
| `UT-09` | Order State Machine | Order campuran (`Setrika Saja` + `Cuci Kering Setrika`) | Gabungan tahap berurutan memuat `DITERIMA -> DICUCI -> DIKERINGKAN -> DISETRIKA -> DIKEMAS -> SIAP_DIAMBIL -> DIAMBIL` |
| `UT-10` | Order State Machine | Transisi ke `DIKEMAS` tanpa `jumlahKemas` atau beda jumlah tanpa alasan | Ditolak dengan `RECOUNT_REQUIRED` / `RECOUNT_REASON_REQUIRED` |
| `UT-11` | Kas & HPP Engine | `modalAwal 300.000 + tunai 1.250.000 - kasKecil 50.000`, `kasFisik 1.485.000` | `kasSistem = 1.500.000`, `selisihKas = -15.000` |
| `UT-12` | Kas & HPP Engine | HPP Aktual: `Stok Awal 2.000.000 + Beli 1.000.000 - Stok Akhir Opname 1.800.000` | `HPP = 1.200.000` |
| `UT-13` | Team Attribution | Posisi diisi 1 pegawai vs 2 pegawai vs 0 pegawai | 1 -> auto pilih; 2 -> kembalikan kandidat; 0 -> fallback daftar tim shift |

---

## 4. Kasus Uji Integrasi (API + PostgreSQL)

| ID | Endpoint / Area | Skenario Uji | Ekspektasi Hasil |
|---|---|---|---|
| `IT-01` | `POST /auth/outlet/login` | Login dengan `UNKNOWN-DEV-999` atau perangkat milik `OUT2` | `403 DEVICE_NOT_REGISTERED` |
| `IT-02` | `POST /auth/refresh` | Owner mencabut `deviceId` atau mengganti password akun bersama | `401 TOKEN_REVOKED` saat refresh atau akses API |
| `IT-03` | `POST /outlet/orders` | Membuat order saat belum ada `sesi_shift` berstatus `OPEN` | `403 SHIFT_NOT_OPEN` |
| `IT-04` | `POST /outlet/shift/open` | Membuka shift 2 sekaligus di `OUT1` saat shift 1 masih `OPEN` | Ditolak oleh partial unique index PostgreSQL (`409`) |
| `IT-05` | `POST /outlet/shift/open` | Mengganti Pencuci terjadwal (`Budi` -> `Andi`) | `sesi_shift_tim.is_pengganti = true`, alert pergantian tim tersimpan |
| `IT-06` | `POST /outlet/orders` | Mengirim 2 kali request identik dengan `X-Idempotency-Key` sama | Hanya 1 order tercipta di DB, response kedua identik dengan yang pertama |
| `IT-07` | `POST /outlet/orders` | Order kiloan tanpa `beratAktualKg` atau tanpa `jumlahItemTerima` | `400 VALIDATION_ERROR` |
| `IT-08` | `PATCH /owner/catalog/services` | Mengubah harga master setelah order dibuat | Order lama tetap menyimpan `harga_satuan_snapshot` lama; order baru memakai harga baru |
| `IT-09` | `DELETE /owner/catalog/services/:id` | Menghapus layanan yang sudah pernah dipakai pada order | Ditolak hapus fisik; status menjadi `is_active = false` |
| `IT-10` | `PATCH /outlet/orders/:id/status` | Dua perangkat (`Tablet` dan `HP`) mengirim update status dengan `version: 3` bersamaan | Perangkat pertama `200 OK` (`version: 4`), perangkat kedua `409 VERSION_CONFLICT` |
| `IT-11` | `PATCH /outlet/orders/:id/status` | Pindah ke `DIKEMAS` dengan `jumlahKemas = 11` (terima `12`) + alasan | `200 OK`, `hasItemDiscrepancy: true`, peringatan Owner & `audit_logs` tercatat |
| `IT-12` | `POST /outlet/orders/:id/handover` | Serah terima order `OUT2` di perangkat `OUT1`, atau order belum `LUNAS` | `403 WRONG_OUTLET_HANDOVER` / `400 ORDER_UNPAID` |
| `IT-13` | `POST /outlet/stock-opname` | Simpan opname dengan selisih `-2 L` deterjen | `stok_outlet.saldo_qty` langsung berubah ke angka fisik tanpa approval; selisih Rupiah tercatat |
| `IT-14` | Worker 1x24 Jam | Order `SIAP_DIAMBIL` dengan `waktu_notif_siap_ambil` > 24 jam lalu | Worker mengubah `is_belum_diambil = true` dan muncul di `GET /outlet/orders/queue?unclaimedOnly=true` |
| `IT-15` | `POST /media/upload` & `GET` | Upload foto bukti ke disk VPS lalu akses dari token outlet lain | Upload tersimpan di folder outlet asal; akses lintas outlet oleh Pegawai ditolak `403` |
| `IT-16` | `POST /owner/approvals/:id/decide` | Owner menyetujui `UBAH_ITEM_TERIMA` | Jumlah item terima order diperbarui dan `audit_logs` mencatat nilai sebelum-sesudah |

---

## 5. Kasus Uji End-to-End (E2E) & Komponen

### 5.1 E2E Pegawai App Base (Maestro + Mock Adapter)
- **`E2E-APP-01` (Kasir & Two-Layer Draft):** Buka shift & konfirmasi tim -> isi order kiloan + satuan menggunakan On-screen Numpad -> putuskan jaringan emulator -> tekan Simpan Order -> verifikasi status header berubah ke `Menunggu Sinkronisasi (1)` dan draf tetap ada saat app di-restart -> nyalakan jaringan -> verifikasi sinkronisasi otomatis berhasil tanpa duplikasi dan `PrinterAdapter` menerima payload struk + label QR (`EXPRESS`).
- **`E2E-APP-02` (Scan QR & Hitung Ulang):** Buka tab Scan QR -> suntik payload QR `OUT1-20261203-0142-K9` -> verifikasi feedback beep/haptic dipanggil -> geser status ke `DIKEMAS` -> kurangi jumlah potong dengan tombol `-` -> verifikasi tombol konfirmasi terkunci sampai alasan selisih dipilih -> simpan.
- **`E2E-APP-03` (Opname & Tutup Shift):** Isi Stock Opname di tab Stok & Shift -> lanjut Tutup Shift dengan input kas fisik berbeda -> verifikasi ringkasan selisih tampil tanpa tombol menunggu persetujuan.

### 5.2 E2E Owner Web Base (Playwright)
- **`E2E-WEB-01` (Monitoring Multi-Outlet & Tema):** Login Owner -> cek Dashboard Gabungan -> pindah filter ke `Outlet 1` -> verifikasi peringatan selisih kas, selisih opname, dan selisih item dari `E2E-APP-02/03` tampil -> aktifkan **Dark Mode toggle** dan verifikasi seluruh tabel/kartu terbaca jelas tanpa kontras rusak.
- **`E2E-WEB-02` (Katalog, Persetujuan & Ekspor):** Tambah harga khusus `Outlet 2` -> setujui pengajuan pembatalan di Pusat Persetujuan -> buka Laporan Laba Rugi Sederhana dan uji unduh file `.xlsx` dan `.pdf`.

---

## 6. Matriks Ketertelusuran Uji (BRD UAT -> Test Cases)

| UAT BRD | Test Case Terkait | UAT BRD | Test Case Terkait |
|---|---|---|---|
| `UAT-01` | `UT-01`, `IT-07`, `E2E-APP-01` | `UAT-12` | `IT-14` |
| `UAT-02` | `UT-09`, `IT-08` | `UAT-13` | `IT-12` |
| `UAT-03` | `UT-09`, `E2E-APP-01` | `UAT-14` | `IT-01`, `IT-02` |
| `UAT-04` | `UT-04`, `UT-05` | `UAT-15` | `E2E-WEB-01` |
| `UAT-05` | `IT-06`, `IT-08` | `UAT-16` | `IT-06`, `E2E-APP-01` |
| `UAT-06` | `UT-13`, `E2E-APP-02` | `UAT-17` | `UT-03`, `E2E-WEB-02` |
| `UAT-07` | `UT-10`, `IT-11`, `E2E-APP-02` | `UAT-18` | `UT-05`, `UT-06` |
| `UAT-08` | `IT-05` | `UAT-19` | `IT-12` |
| `UAT-09` | `IT-04`, `E2E-WEB-01` | `UAT-20` | `E2E-APP-01`, `E2E-APP-02` |
| `UAT-10` | `UT-11`, `E2E-APP-03` | `UAT-21` | `IT-04` |
| `UAT-11` | `UT-12`, `IT-13`, `E2E-APP-03` | `UAT-22` | `UT-07` |

---

## 7. Kriteria Lulus (Exit Criteria)

Rilis dianggap siap untuk UAT bersama Owner apabila seluruh syarat berikut terpenuhi pada eksekusi lokal:
1. **100% lulus** untuk seluruh Unit Test (`UT-01` s.d. `UT-13`) dan Integration Test (`IT-01` s.d. `IT-16`) terhadap PostgreSQL test database.
2. **100% lulus** untuk seluruh skenario E2E kritis (`E2E-APP-01` s.d. `E2E-APP-03` dan `E2E-WEB-01` s.d. `E2E-WEB-02`) pada Light Mode maupun Dark Mode (Owner Web).
3. Tidak ada error konsol/unhandled rejection pada Owner Web Base maupun Pegawai App Base selama alur E2E.
4. Pengujian fisik printer thermal Bluetooth dan pemindaian label QR kertas biasa diverifikasi langsung minimal 1 kali pada perangkat nyata di outlet sebelum go-live.
