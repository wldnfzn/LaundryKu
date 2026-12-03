# Deployment Plan
## Sistem Manajemen Laundry Terpadu (3 Outlet)

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | Deployment Plan Sistem Manajemen Laundry Terpadu |
| Versi | 1.0 (Draf) |
| Tanggal | 3 Desember 2026 |
| Referensi | [SAD](./SAD_Sistem_Manajemen_Laundry.md), [SRS](./SRS_Sistem_Manajemen_Laundry.md), [DDD](./DDD_Sistem_Manajemen_Laundry.md), [Test Plan](./Test_Plan_Sistem_Manajemen_Laundry.md) |

---

## 1. Tujuan dan Topologi Infrastruktur

Dokumen ini menjelaskan arsitektur deployment, prosedur rilis, distribusi aplikasi Android ke 6 perangkat outlet, strategi backup, serta prosedur rollback untuk **Owner Web Base**, **Pegawai App Base**, dan **Backend Terpusat**.

```mermaid
flowchart TB
    Internet["Pengguna (Owner Web & 6 Perangkat Outlet)"] -->|HTTPS 443 / SSL| Nginx["Nginx Reverse Proxy (Docker)"]
    subgraph VPS ["VPS Production (Docker Compose)"]
        Nginx --> WebStatic["Owner Web Base (Build Statis React 19 + Vite)"]
        Nginx --> API["Backend API (TypeScript)"]
        Nginx --> OTA["Self-Hosted OTA Updates Server"]
        API <--> DB[("PostgreSQL (Volume Persisten)")]
        Worker["Background Worker (Timer 1x24 Jam & Opname)"] <--> DB
        API <--> MediaDisk["Disk Lokal VPS (/storage/outlets)"]
    end
    DB -->|pg_dump Harian| ExtBackup["Penyimpanan Backup Eksternal (Retensi 30 Hari)"]
    MediaDisk -->|Sinkronisasi Harian| ExtBackup
```

---

## 2. Pemisahan Lingkungan (Staging vs Production)

| Aspek | Staging | Production |
|---|---|---|
| **Tujuan** | QA Internal & UAT Pilot sebelum rilis | Operasional nyata 3 outlet |
| **Domain / Akses** | IP VPS atau subdomain gratis (mis. `*.sslip.io` / duckdns) | Domain resmi Owner dengan SSL/HTTPS otomatis (Let's Encrypt) |
| **Database & Media** | Database & folder `/storage` terpisah dari data produksi | PostgreSQL produksi + `/storage/outlets/{outlet_id}/` |
| **OTA Channel** | Channel `staging` (uji bundle OTA sebelum ke outlet) | Channel `production` (mengarah ke 6 perangkat outlet) |

---

## 3. Susunan Kontainer Docker Compose (VPS)

1. **`nginx`:** Reverse proxy port 80/443, terminasi SSL (Certbot/Let's Encrypt di Production), menyajikan file statis hasil build Vite (`Owner Web Base`), meneruskan `/api/v1/*` ke `api`, dan `/ota/*` ke `ota-server`.
2. **`api`:** Server REST/JSON TypeScript (Fastify/Hono). Memasang volume persisten `/storage/outlets` untuk foto kondisi cucian, nota pembelian stok, dan bukti kas kecil.
3. **`worker`:** Proses terpisah menggunakan image backend yang sama untuk menjalankan job terjadwal (penandaan `Belum Diambil` 1x24 jam dan pemicu jadwal stock opname).
4. **`postgres`:** Basis data PostgreSQL dengan volume persisten dan kesehatan kontainer (`healthcheck`) sebelum `api` dan `worker` berjalan.
5. **`ota-server`:** Server Self-Hosted OTA Updates kompatibel Expo Updates untuk melayani manifest dan bundle JS/aset Pegawai App Base.

---

## 4. Variabel Lingkungan & Keamanan Server

- **Manajemen Secret:** File `.env` produksi disimpan di VPS dengan izin akses ketat (`chmod 600`), tidak pernah dimasukkan ke repository Git.
- **Daftar Konfigurasi Wajib:**
  - `DATABASE_URL` (kredensial PostgreSQL)
  - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (kunci acak 256-bit terpisah untuk Staging dan Production)
  - `QR_CHECKSUM_SALT` (salt untuk generasi/validasi checksum payload QR)
  - `MEDIA_STORAGE_ROOT=/storage/outlets`
  - `TZ=UTC` (server & DB selalu UTC; tampilan dikonversi ke `Asia/Jakarta`)
- **Firewall VPS:** Hanya membuka port `80` (HTTP redirect ke HTTPS), `443` (HTTPS), dan `22` (SSH dibatasi kunci SSH, tanpa login password root). Port PostgreSQL (`5432`) tidak dibuka ke publik.

---

## 5. Prosedur Deployment & Distribusi Aplikasi

### 5.1 Deployment Backend & Owner Web Base
1. **Build & Migrasi:** Tarik kode rilis terbaru -> build image Docker `api`, `worker`, dan build statis `Owner Web Base` -> jalankan migrasi skema database (`prisma migrate deploy` / `drizzle-kit migrate`).
2. **Validasi Kesehatan (Smoke Check):** Pastikan kontainer berjalan sehat dan endpoint `GET /api/v1/health` mengembalikan `200 OK` sebelum mengarahkan trafik penuh.

### 5.2 Distribusi APK Awal & Self-Hosted OTA (Pegawai App Base)
1. **Build APK Internal:** Bangun APK produksi (`eas build --platform android --profile production` atau build lokal Gradle) yang sudah mengarah ke URL Production dan URL Self-Hosted OTA Server.
2. **Sideload & Registrasi Perangkat (6 Perangkat):**
   - Pasang APK secara langsung (sideload) pada 1 Tablet + 1 HP di masing-masing 3 outlet.
   - Login akun pegawai bersama tiap outlet dan catat `deviceId` yang tampil di layar blokir, lalu daftarkan ke 6 `deviceId` tersebut melalui menu **Perangkat Terdaftar** di Owner Web Base.
   - Uji cetak nota & label QR dengan printer thermal Bluetooth masing-masing outlet.
3. **Pembaruan Rutin via Self-Hosted OTA:**
   - Perbaikan bug UI/logika JavaScript di-publish ke `ota-server` channel `production` (setelah lolos uji di channel `staging`).
   - Ke-6 perangkat otomatis mengunduh bundle baru dan menerapkannya pada restart aplikasi berikutnya tanpa instalasi APK ulang.
   - *Catatan:* Jika ada perubahan konfigurasi native (mis. izin Bluetooth atau SDK Expo baru), wajib build dan sideload APK baru dengan menaikkan `runtimeVersion`.

---

## 6. Jadwal Rollout Bertahap (Selaras Test Plan)

1. **Tahap 1 - Rilis Staging:** Deploy seluruh komponen ke Staging -> QA internal Developer -> uji OTA channel `staging`.
2. **Tahap 2 - Pilot Outlet 1:** Sideload APK ke 2 perangkat Outlet 1 -> aktifkan akun bersama Outlet 1 -> jalankan operasional paralel singkat & validasi `FLD-01` s.d. `FLD-04` -> rekonsiliasi kas & omzet harian dengan Owner.
3. **Tahap 3 - Rollout Outlet 2 & Outlet 3:** Setelah Pilot Outlet 1 dinyatakan lulus oleh Owner, sideload APK dan daftarkan perangkat Outlet 2 dan Outlet 3, pasang domain resmi + SSL Production, lalu hentikan pencatatan manual.

---

## 7. Kebijakan Backup & Pemulihan (Disaster Recovery)

- **Backup Harian Otomatis (Cron pukul 02.00 WIB):**
  1. Ekspor PostgreSQL terkompresi (`pg_dump | gzip`) untuk seluruh data transaksi, master, dan audit log.
  2. Sinkronisasi inkremental folder `/storage/outlets` (foto kondisi cucian, nota stok, bukti kas kecil).
  3. Unggah hasil backup ke **penyimpanan eksternal/cloud terpisah** dari VPS utama dengan kebijakan **retensi 30 hari** (backup lebih lama dari 30 hari dihapus otomatis).
- **Uji Pemulihan (Restore Drill):** Dilakukan minimal 1 kali di lingkungan Staging sebelum Go-Live untuk memastikan file `pg_dump` dan foto dapat dipulihkan utuh.

---

## 8. Prosedur Rollback (Jika Terjadi Kegagalan Rilis)

| Komponen | Kondisi Gagal | Langkah Rollback Cepat |
|---|---|---|
| **Backend API / Owner Web** | Error `5xx` atau bug kritis pasca-deploy | Kembalikan tag image Docker ke versi stabil sebelumnya (`docker compose up -d`), dan pulihkan snapshot database pra-migrasi jika ada perubahan skema yang merusak. |
| **Pegawai App Base (OTA)** | Crash atau gangguan UI pasca-OTA Update | Publish ulang bundle versi stabil sebelumnya pada `ota-server` channel `production` (atau arahkan pointer manifest ke rilis sebelumnya); perangkat akan otomatis kembali ke versi stabil saat dibuka ulang. |
| **Pegawai App Base (Native APK)** | Bug pada build APK baru | Instal ulang file APK versi stabil sebelumnya secara manual di 6 perangkat outlet. |
