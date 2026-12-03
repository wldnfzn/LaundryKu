# Master Test Plan
## Sistem Manajemen Laundry Terpadu (3 Outlet)

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | Master Test Plan Sistem Manajemen Laundry Terpadu |
| Versi | 1.0 (Draf) |
| Tanggal | 3 Desember 2026 |
| Referensi | [BRD](./BRD_Sistem_Manajemen_Laundry.md) (v1.4), [TDD](./TDD_Sistem_Manajemen_Laundry.md) (v1.0), [UI/UX Spec](./UI_UX_Specification.md), [API Spec](./API_Specification.md) |

---

## 1. Tujuan dan Ruang Lingkup Pengujian

Dokumen **Test Plan** ini mengatur pelaksanaan verifikasi kualitas (QA internal) dan validasi lapangan (**UAT & Pilot Rollout**) sebelum sistem digunakan penuh di 3 outlet. Rincian teknis skenario uji (Unit, Integration, dan E2E) merujuk pada [TDD_Sistem_Manajemen_Laundry.md](./TDD_Sistem_Manajemen_Laundry.md).

**Cakupan Pengujian:**
- **Owner Web Base** (React 19 + Vite + Tailwind CSS): Dashboard 3 outlet, Keuangan/Laba Rugi (HPP aktual), Stok & Opname, Katalog/Harga Outlet/Diskon, Tim & Shift, Persetujuan & Audit, Ekspor Excel/PDF, Light & Dark Mode.
- **Pegawai App Base** (React Native + Expo SDK 57): Device binding (`X-Device-Id`), Konfirmasi Tim & Buka/Tutup Shift, Kasir POS + On-screen Numpad + Two-Layer Draft, Cetak Nota & Label QR (Bluetooth 58mm/80mm kertas biasa), Scan QR + Audio/Haptic + Hitung Ulang `Dikemas`, Pengingat `Belum Diambil` 1x24 jam, Stock Opname, dan Self-Hosted OTA Updates.

---

## 2. Peran dan Tanggung Jawab

| Peran | Pelaksana | Tanggung Jawab |
|---|---|---|
| **QA Internal** | Developer | Menjalankan Unit Test (`Vitest`/`Jest`), Integration Test (`Supertest` + PostgreSQL Test DB), dan E2E (`Playwright`/`Maestro`) di lingkungan Staging, serta memperbaiki bug sebelum UAT. |
| **Pelaksana UAT Bisnis & Web** | Owner | Memvalidasi laporan keuangan, HPP aktual, harga outlet, diskon, jadwal tim, persetujuan, dan peringatan selisih di Owner Web Base. |
| **Pelaksana UAT Lapangan** | Perwakilan Pegawai Outlet 1 | Menguji operasional kasir tablet, cetak thermal, scan QR di HP produksi, hitung ulang `Dikemas`, stock opname, dan tutup shift. |

---

## 3. Lingkungan, Perangkat Uji, dan Data Awal

| Item | Kebutuhan |
|---|---|
| **Lingkungan Server** | Server `Staging` terpisah dari `Production` (Backend API, PostgreSQL, Worker, Self-Hosted OTA, Disk VPS untuk foto media). |
| **Perangkat Outlet 1 (Pilot)** | 1 Tablet Android, 1 HP Android, 1 Printer Thermal Bluetooth (58mm/80mm) + kertas struk biasa, timbangan manual, koneksi internet/Wi-Fi. |
| **Perangkat Owner** | Laptop/Desktop (Chrome/Edge terbaru) untuk uji Web Base (Light & Dark Mode). |
| **Data Uji Staging** | 3 Outlet (`OUT1`, `OUT2`, `OUT3`), katalog 4 kategori + kecepatan + harga dasar/khusus, diskon combinable & non-combinable, jadwal shift (`08.00-16.00`, `16.00-23.00`), daftar bahan awal. |

---

## 4. Strategi Eksekusi Bertahap (QA Internal -> Pilot Outlet 1 -> Rollout 3 Outlet)

### Fase 1: QA Internal di Staging (`Hari ke-1 s.d. Hari ke-N` / `[ditetapkan Owner]`)
1. Eksekusi penuh Unit Test (`UT-01` s.d. `UT-13`) dan Integration Test (`IT-01` s.d. `IT-16`).
2. Eksekusi E2E Web (`E2E-WEB-01..02`) dan E2E Mobile (`E2E-APP-01..03`).
3. Uji simulasi **Self-Hosted OTA Update** ke perangkat Android uji di lingkungan Staging.

### Fase 2: UAT & Uji Kondisi Lapangan di Outlet 1 Pilot (`[ditetapkan Owner]`, paralel singkat dengan nota manual)
1. **UAT Fungsional (22 Skenario BRD):** Owner dan perwakilan pegawai Outlet 1 menjalankan `UAT-01` s.d. `UAT-22` menggunakan perangkat fisik asli.
2. **Uji Skenario Kegagalan Lapangan (Wajib Lulus):**

| ID Uji Lapangan | Skenario Kondisi Kritis | Cara Pengujian | Kriteria Lulus |
|---|---|---|---|
| `FLD-01` | **Putus Wi-Fi/Sinyal saat Kasir Sibuk** | Matikan Wi-Fi tablet di tengah pembuatan 3 order berturut-turut, tekan Simpan, lalu nyalakan Wi-Fi kembali. | Draf tersimpan lokal, antrean sinkronisasi muncul di header, semua 3 order tersinkron tanpa duplikasi saat online. |
| `FLD-02` | **Printer Bluetooth Putus / Kertas Habis** | Matikan printer saat tekan Simpan & Cetak, atau keluarkan kertas di tengah cetak label QR. | Order tetap tersimpan di sistem; aplikasi menampilkan pesan error cetak yang jelas dan tombol **Cetak Ulang Nota / Label QR** berfungsi tanpa membuat order ganda. |
| `FLD-03` | **Label QR Kertas Struk Lembab / Kusut** | Cetak label QR di kertas struk biasa 58mm/80mm, lipat/basahi sedikit di pinggirnya (simulasi kondisi kantong cucian), lalu scan dengan HP produksi; plus uji ketik manual nomor order jika QR rusak total. | QR terbaca kamera dengan beep + haptic; jika QR dibuat tidak terbaca sama sekali, pencarian manual `orderCode` berhasil membuka order yang sama. |
| `FLD-04` | **Tutup Shift Lewat Tengah Malam** | Buka Shift 2 (`16.00-23.00`), buat transaksi pada pukul `23.15` (atau simulasi jam server), lalu tutup shift pukul `00.10` keesokan harinya. | Semua transaksi tetap masuk ke sesi Shift 2 tanggal operasi yang sama; laporan Kas Shift tidak terpecah ke dua hari. |

3. **Rekonsiliasi Paralel:** Di akhir shift Outlet 1, Owner mencocokkan total omzet dan kas di sistem dengan catatan nota manual paralel selama masa pilot.

### Fase 3: Rollout ke Outlet 2 & Outlet 3 (`[ditetapkan Owner]`)
1. Mendaftarkan `deviceId` (1 tablet + 1 HP) untuk Outlet 2 dan Outlet 3.
2. Verifikasi cetak printer thermal Bluetooth masing-masing cabang dan isolasi akun/serah terima antar-outlet (`UAT-14`, `UAT-19`).

---

## 5. Manajemen Defect (Bug) & Tingkat Keparahan

| Tingkat Keparahan | Definisi | Contoh | Kebijakan Rilis |
|---|---|---|---|
| **S1 - Kritis (Blocker)** | Data hilang/ganda, salah hitung harga/diskon/kas, kebocoran akses antar-outlet, aplikasi crash terus-menerus. | Order hilang saat offline sync; serah terima outlet lain berhasil; selisih hitung diskon salah. | **Wajib diperbaiki** sebelum UAT lanjut / Go-Live. |
| **S2 - Tinggi (Major)** | Fitur utama terganggu namun ada workaround sementara, atau tampilan rusak parah di tablet/HP. | Cetak label QR terpotong; Dark Mode tabel tidak terbaca; gagal ekspor PDF. | **Wajib diperbaiki** sebelum Go-Live 3 outlet. |
| **S3 - Sedang (Minor)** | Masalah kosmetik kecil, typo teks Bahasa Indonesia, atau alignment angka sedikit bergeser. | Label status kurang rapi di layar sempit. | Dapat diperbaiki lewat OTA Update setelah Go-Live. |

---

## 6. Kriteria Masuk dan Kriteria Lulus (Entry & Exit Criteria)

### Kriteria Masuk ke UAT Pilot (Entry Criteria)
- Seluruh fitur Fase 1, Fase 2, dan Fase 3 pada PRD telah selesai diimplementasikan di `Staging`.
- 100% Unit Test (`UT-*`), Integration Test (`IT-*`), dan E2E (`E2E-*`) lulus pada eksekusi lokal developer.
- Tidak ada defect berstatus terbuka dengan tingkat **S1 (Kritis)** maupun **S2 (Tinggi)**.

### Kriteria Lulus Go-Live 3 Outlet (Exit Criteria)
- Seluruh 22 skenario UAT di BRD (`UAT-01` s.d. `UAT-22`) berstatus **Lulus**.
- Seluruh 4 skenario kegagalan lapangan (`FLD-01` s.d. `FLD-04`) terbukti berjalan baik pada perangkat fisik Outlet 1.
- Rekonsiliasi omzet & kas paralel di Outlet 1 cocok 100% tanpa selisih sistem.
- Tidak ada bug terbuka berstatus **S1** atau **S2**.
- Lembar persetujuan Go-Live ditandatangani oleh Owner dan perwakilan pegawai.

---

## 7. Persetujuan Test Plan & Berita Acara UAT

| Peran | Nama | Status Persetujuan | Tanda Tangan & Tanggal |
|---|---|---|---|
| Owner | | | |
| Perwakilan Pegawai Outlet | | | |
| Developer / QA Internal | | | |
