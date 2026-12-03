import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  bigint,
  numeric,
  boolean,
  timestamp,
  date,
  time,
  jsonb,
  primaryKey,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const outlets = pgTable('outlets', {
  id: uuid('id').defaultRandom().primaryKey(),
  kode: varchar('kode', { length: 10 }).notNull().unique(),
  nama: varchar('nama', { length: 120 }).notNull(),
  alamat: text('alamat').notNull(),
  noWa: varchar('no_wa', { length: 30 }).notNull(),
  durasiPengingatJam: integer('durasi_pengingat_jam').notNull().default(24),
  aturanPembulatan: varchar('aturan_pembulatan', { length: 20 }).notNull().default('EXACT'),
  jadwalOpnameRule: varchar('jadwal_opname_rule', { length: 50 }).notNull().default('WEEKLY_SUN'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const owners = pgTable('owners', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 160 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  nama: varchar('nama', { length: 120 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const outletSharedAccounts = pgTable('outlet_shared_accounts', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id')
    .notNull()
    .unique()
    .references(() => outlets.id),
  username: varchar('username', { length: 80 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  tokenVersion: integer('token_version').notNull().default(1),
});

export const registeredDevices = pgTable('registered_devices', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id')
    .notNull()
    .references(() => outlets.id),
  deviceId: varchar('device_id', { length: 128 }).notNull().unique(),
  namaPerangkat: varchar('nama_perangkat', { length: 120 }).notNull(),
  tipe: varchar('tipe', { length: 20 }).notNull(), // TABLET | MOBILE
  isActive: boolean('is_active').notNull().default(true),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
});

export const pegawai = pgTable('pegawai', {
  id: uuid('id').defaultRandom().primaryKey(),
  nama: varchar('nama', { length: 120 }).notNull(),
  noHp: varchar('no_hp', { length: 30 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const posisiKerja = pgTable('posisi_kerja', {
  id: uuid('id').defaultRandom().primaryKey(),
  nama: varchar('nama', { length: 80 }).notNull(),
  urutan: integer('urutan').notNull().default(1),
  isActive: boolean('is_active').notNull().default(true),
});

export const shifts = pgTable('shifts', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id')
    .notNull()
    .references(() => outlets.id),
  nama: varchar('nama', { length: 80 }).notNull(),
  jamMulai: time('jam_mulai').notNull(),
  jamSelesai: time('jam_selesai').notNull(),
  lintasHari: boolean('lintas_hari').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
});

export const jadwalTim = pgTable('jadwal_tim', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id')
    .notNull()
    .references(() => outlets.id),
  tanggal: date('tanggal'),
  shiftId: uuid('shift_id')
    .notNull()
    .references(() => shifts.id),
  posisiId: uuid('posisi_id')
    .notNull()
    .references(() => posisiKerja.id),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id),
  isTemplate: boolean('is_template').notNull().default(false),
  hariMingguan: integer('hari_mingguan'),
});

export const sesiShift = pgTable('sesi_shift', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id')
    .notNull()
    .references(() => outlets.id),
  shiftId: uuid('shift_id')
    .notNull()
    .references(() => shifts.id),
  tanggalOperasi: date('tanggal_operasi').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('OPEN'), // OPEN | CLOSED
  modalAwal: bigint('modal_awal', { mode: 'number' }).notNull(),
  kasSistem: bigint('kas_sistem', { mode: 'number' }),
  kasFisik: bigint('kas_fisik', { mode: 'number' }),
  selisihKas: bigint('selisih_kas', { mode: 'number' }),
  waktuBuka: timestamp('waktu_buka', { withTimezone: true }).defaultNow().notNull(),
  waktuTutup: timestamp('waktu_tutup', { withTimezone: true }),
  ditutupOlehPegawaiId: uuid('ditutup_oleh_pegawai_id').references(() => pegawai.id),
});

export const sesiShiftTim = pgTable('sesi_shift_tim', {
  id: uuid('id').defaultRandom().primaryKey(),
  sesiShiftId: uuid('sesi_shift_id')
    .notNull()
    .references(() => sesiShift.id),
  posisiId: uuid('posisi_id')
    .notNull()
    .references(() => posisiKerja.id),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id),
  isPengganti: boolean('is_pengganti').notNull().default(false),
  pegawaiAwalId: uuid('pegawai_awal_id').references(() => pegawai.id),
});

export const kategoriLayanan = pgTable('kategori_layanan', {
  id: uuid('id').defaultRandom().primaryKey(),
  nama: varchar('nama', { length: 100 }).notNull(),
  minimumBeratKg: numeric('minimum_berat_kg', { precision: 5, scale: 2 }).notNull().default('0'),
  isActive: boolean('is_active').notNull().default(true),
});

export const kecepatanLayanan = pgTable('kecepatan_layanan', {
  id: uuid('id').defaultRandom().primaryKey(),
  nama: varchar('nama', { length: 60 }).notNull(),
  estimasiJam: integer('estimasi_jam').notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const kategoriKecepatan = pgTable(
  'kategori_kecepatan',
  {
    kategoriId: uuid('kategori_id')
      .notNull()
      .references(() => kategoriLayanan.id),
    kecepatanId: uuid('kecepatan_id')
      .notNull()
      .references(() => kecepatanLayanan.id),
  },
  (t) => [primaryKey({ columns: [t.kategoriId, t.kecepatanId] })],
);

export const layanan = pgTable('layanan', {
  id: uuid('id').defaultRandom().primaryKey(),
  kategoriId: uuid('kategori_id')
    .notNull()
    .references(() => kategoriLayanan.id),
  nama: varchar('nama', { length: 120 }).notNull(),
  satuan: varchar('satuan', { length: 20 }).notNull(), // KG | PCS | PASANG | M2
  wajibHitungItem: boolean('wajib_hitung_item').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
});

export const hargaLayanan = pgTable(
  'harga_layanan',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    layananId: uuid('layanan_id')
      .notNull()
      .references(() => layanan.id),
    kecepatanId: uuid('kecepatan_id')
      .notNull()
      .references(() => kecepatanLayanan.id),
    hargaDasar: bigint('harga_dasar', { mode: 'number' }).notNull(),
  },
  (t) => [uniqueIndex('harga_layanan_uniq').on(t.layananId, t.kecepatanId)],
);

export const hargaOutlet = pgTable(
  'harga_outlet',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    outletId: uuid('outlet_id')
      .notNull()
      .references(() => outlets.id),
    layananId: uuid('layanan_id')
      .notNull()
      .references(() => layanan.id),
    kecepatanId: uuid('kecepatan_id')
      .notNull()
      .references(() => kecepatanLayanan.id),
    hargaKhusus: bigint('harga_khusus', { mode: 'number' }).notNull(),
  },
  (t) => [uniqueIndex('harga_outlet_uniq').on(t.outletId, t.layananId, t.kecepatanId)],
);

export const tahapanLayanan = pgTable('tahapan_layanan', {
  id: uuid('id').defaultRandom().primaryKey(),
  layananId: uuid('layanan_id')
    .notNull()
    .references(() => layanan.id),
  kodeTahap: varchar('kode_tahap', { length: 30 }).notNull(),
  namaTahap: varchar('nama_tahap', { length: 80 }).notNull(),
  urutan: integer('urutan').notNull(),
  posisiId: uuid('posisi_id')
    .notNull()
    .references(() => posisiKerja.id),
});

export const diskonPreset = pgTable('diskon_preset', {
  id: uuid('id').defaultRandom().primaryKey(),
  nama: varchar('nama', { length: 120 }).notNull(),
  jenis: varchar('jenis', { length: 20 }).notNull(), // PERCENT | FIXED
  nilai: numeric('nilai', { precision: 12, scale: 2 }).notNull(),
  cakupan: varchar('cakupan', { length: 20 }).notNull().default('ALL'),
  targetId: uuid('target_id'),
  outletIds: jsonb('outlet_ids').$type<string[]>().notNull().default([]),
  tanggalMulai: date('tanggal_mulai').notNull(),
  tanggalSelesai: date('tanggal_selesai').notNull(),
  isCombinable: boolean('is_combinable').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
});

export const pelanggan = pgTable('pelanggan', {
  id: uuid('id').defaultRandom().primaryKey(),
  nama: varchar('nama', { length: 120 }).notNull(),
  noHp: varchar('no_hp', { length: 30 }).notNull().unique(),
  alamat: text('alamat'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id')
    .notNull()
    .references(() => outlets.id),
  sesiShiftId: uuid('sesi_shift_id')
    .notNull()
    .references(() => sesiShift.id),
  pelangganId: uuid('pelanggan_id')
    .notNull()
    .references(() => pelanggan.id),
  orderCode: varchar('order_code', { length: 30 }).notNull().unique(),
  qrPayload: varchar('qr_payload', { length: 64 }).notNull().unique(),
  statusPengerjaan: varchar('status_pengerjaan', { length: 30 }).notNull().default('DITERIMA'),
  statusBayar: varchar('status_bayar', { length: 20 }).notNull().default('BELUM_LUNAS'),
  isBelumDiambil: boolean('is_belum_diambil').notNull().default(false),
  waktuNotifSiapAmbil: timestamp('waktu_notif_siap_ambil', { withTimezone: true }),
  estimasiSelesai: timestamp('estimasi_selesai', { withTimezone: true }).notNull(),
  subtotal: bigint('subtotal', { mode: 'number' }).notNull(),
  totalDiskon: bigint('total_diskon', { mode: 'number' }).notNull().default(0),
  totalAkhir: bigint('total_akhir', { mode: 'number' }).notNull(),
  totalTerbayar: bigint('total_terbayar', { mode: 'number' }).notNull().default(0),
  catatanKhusus: text('catatan_khusus'),
  fotoKondisiUrls: jsonb('foto_kondisi_urls').$type<string[]>().notNull().default([]),
  version: integer('version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id),
  layananId: uuid('layanan_id')
    .notNull()
    .references(() => layanan.id),
  kecepatanId: uuid('kecepatan_id')
    .notNull()
    .references(() => kecepatanLayanan.id),
  namaLayananSnapshot: varchar('nama_layanan_snapshot', { length: 120 }).notNull(),
  satuanSnapshot: varchar('satuan_snapshot', { length: 20 }).notNull(),
  beratAktualKg: numeric('berat_aktual_kg', { precision: 6, scale: 2 }),
  beratTagihKg: numeric('berat_tagih_kg', { precision: 6, scale: 2 }),
  hargaSatuanSnapshot: bigint('harga_satuan_snapshot', { mode: 'number' }).notNull(),
  jumlahItemTerima: integer('jumlah_item_terima').notNull(),
  jumlahItemKemas: integer('jumlah_item_kemas'),
  alasanSelisihItem: text('alasan_selisih_item'),
  subtotalItem: bigint('subtotal_item', { mode: 'number' }).notNull(),
});

export const orderDiskon = pgTable('order_diskon', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id),
  diskonId: uuid('diskon_id')
    .notNull()
    .references(() => diskonPreset.id),
  urutan: integer('urutan').notNull(),
  namaDiskonSnapshot: varchar('nama_diskon_snapshot', { length: 120 }).notNull(),
  jenisSnapshot: varchar('jenis_snapshot', { length: 20 }).notNull(),
  nilaiSnapshot: numeric('nilai_snapshot', { precision: 12, scale: 2 }).notNull(),
  nominalPotongan: bigint('nominal_potongan', { mode: 'number' }).notNull(),
});

export const pembayaran = pgTable('pembayaran', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id),
  outletId: uuid('outlet_id')
    .notNull()
    .references(() => outlets.id),
  sesiShiftId: uuid('sesi_shift_id')
    .notNull()
    .references(() => sesiShift.id),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id),
  deviceId: varchar('device_id', { length: 128 }).notNull(),
  jumlah: bigint('jumlah', { mode: 'number' }).notNull(),
  metode: varchar('metode', { length: 20 }).notNull(), // TUNAI | TRANSFER | QRIS
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const riwayatStatus = pgTable('riwayat_status', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id),
  dariStatus: varchar('dari_status', { length: 30 }).notNull(),
  keStatus: varchar('ke_status', { length: 30 }).notNull(),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id),
  posisiId: uuid('posisi_id').references(() => posisiKerja.id),
  deviceId: varchar('device_id', { length: 128 }).notNull(),
  catatan: text('catatan'),
  fotoUrl: text('foto_url'),
  isKoreksiMundur: boolean('is_koreksi_mundur').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const bahanBaku = pgTable('bahan_baku', {
  id: uuid('id').defaultRandom().primaryKey(),
  nama: varchar('nama', { length: 120 }).notNull(),
  satuan: varchar('satuan', { length: 30 }).notNull(),
  hargaBeliTerakhir: bigint('harga_beli_terakhir', { mode: 'number' }).notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const stokOutlet = pgTable(
  'stok_outlet',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    outletId: uuid('outlet_id')
      .notNull()
      .references(() => outlets.id),
    bahanId: uuid('bahan_id')
      .notNull()
      .references(() => bahanBaku.id),
    saldoQty: numeric('saldo_qty', { precision: 10, scale: 2 }).notNull().default('0'),
    stokMinimum: numeric('stok_minimum', { precision: 10, scale: 2 }).notNull().default('0'),
  },
  (t) => [uniqueIndex('stok_outlet_uniq').on(t.outletId, t.bahanId)],
);

export const mutasiStok = pgTable('mutasi_stok', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id')
    .notNull()
    .references(() => outlets.id),
  bahanId: uuid('bahan_id')
    .notNull()
    .references(() => bahanBaku.id),
  jenis: varchar('jenis', { length: 20 }).notNull(), // MASUK | PAKAI | OPNAME_ADJ
  qtyPerubahan: numeric('qty_perubahan', { precision: 10, scale: 2 }).notNull(),
  nilaiRupiah: bigint('nilai_rupiah', { mode: 'number' }).notNull().default(0),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id),
  fotoNotaUrl: text('foto_nota_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const stockOpname = pgTable('stock_opname', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id')
    .notNull()
    .references(() => outlets.id),
  sesiShiftId: uuid('sesi_shift_id')
    .notNull()
    .references(() => sesiShift.id),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id),
  totalNilaiSelisih: bigint('total_nilai_selisih', { mode: 'number' }).notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const detailOpname = pgTable('detail_opname', {
  id: uuid('id').defaultRandom().primaryKey(),
  opnameId: uuid('opname_id')
    .notNull()
    .references(() => stockOpname.id),
  bahanId: uuid('bahan_id')
    .notNull()
    .references(() => bahanBaku.id),
  stokSistem: numeric('stok_sistem', { precision: 10, scale: 2 }).notNull(),
  stokFisik: numeric('stok_fisik', { precision: 10, scale: 2 }).notNull(),
  selisihQty: numeric('selisih_qty', { precision: 10, scale: 2 }).notNull(),
  selisihRupiah: bigint('selisih_rupiah', { mode: 'number' }).notNull(),
  alasan: text('alasan'),
});

export const pengeluaran = pgTable('pengeluaran', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id')
    .notNull()
    .references(() => outlets.id),
  sesiShiftId: uuid('sesi_shift_id').references(() => sesiShift.id),
  sumber: varchar('sumber', { length: 30 }).notNull(), // KAS_LACI | OPERASIONAL_OWNER
  kategori: varchar('kategori', { length: 60 }).notNull(),
  jumlah: bigint('jumlah', { mode: 'number' }).notNull(),
  keterangan: text('keterangan').notNull(),
  fotoBuktiUrl: text('foto_bukti_url'),
  pencatatNama: varchar('pencatat_nama', { length: 120 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const approvalRequests = pgTable('approval_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id')
    .notNull()
    .references(() => outlets.id),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id),
  tipe: varchar('tipe', { length: 30 }).notNull(), // BATAL_ORDER | REFUND | UBAH_ITEM_TERIMA
  payloadJson: jsonb('payload_json').notNull(),
  alasan: text('alasan').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('PENDING'), // PENDING | APPROVED | REJECTED
  diajukanOlehPegawaiId: uuid('diajukan_oleh_pegawai_id')
    .notNull()
    .references(() => pegawai.id),
  catatanOwner: text('catatan_owner'),
  diputuskanAt: timestamp('diputuskan_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  outletId: uuid('outlet_id'),
  actorType: varchar('actor_type', { length: 20 }).notNull(), // OWNER | PEGAWAI | SYSTEM
  actorId: uuid('actor_id').notNull(),
  deviceId: varchar('device_id', { length: 128 }),
  action: varchar('action', { length: 80 }).notNull(),
  entity: varchar('entity', { length: 60 }).notNull(),
  entityId: varchar('entity_id', { length: 80 }).notNull(),
  beforeJson: jsonb('before_json'),
  afterJson: jsonb('after_json'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    key: uuid('key').notNull(),
    outletId: uuid('outlet_id').notNull(),
    statusCode: integer('status_code').notNull(),
    responseJson: jsonb('response_json').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.key, t.outletId] })],
);
