import { hash } from 'bcryptjs';
import { createDb } from '../lib/db.js';
import {
  bahanBaku,
  diskonPreset,
  hargaLayanan,
  kategoriKecepatan,
  kategoriLayanan,
  kecepatanLayanan,
  layanan,
  outlets,
  outletSharedAccounts,
  owners,
  pegawai,
  posisiKerja,
  registeredDevices,
  shifts,
  stokOutlet,
  tahapanLayanan,
} from './schema.js';

async function main() {
  const db = createDb();

  const ownerPass = await hash('OwnerLaundryKu2026!', 10);
  await db
    .insert(owners)
    .values({ email: 'owner@laundryku.id', passwordHash: ownerPass, nama: 'Owner LaundryKu' })
    .onConflictDoNothing();

  const outletDefs = [
    { kode: 'OUT1', nama: 'Outlet 1 - Pusat', alamat: 'Jl. Merdeka No. 10', noWa: '628111000001' },
    { kode: 'OUT2', nama: 'Outlet 2 - Timur', alamat: 'Jl. Ahmad Yani No. 25', noWa: '628111000002' },
    { kode: 'OUT3', nama: 'Outlet 3 - Barat', alamat: 'Jl. Sudirman No. 88', noWa: '628111000003' },
  ];

  const insertedOutlets = [];
  for (const o of outletDefs) {
    const [row] = await db.insert(outlets).values(o).onConflictDoNothing().returning();
    if (row) insertedOutlets.push(row);
  }

  for (const o of insertedOutlets) {
    const pass = await hash(`${o.kode.toLowerCase()}staff`, 10);
    await db
      .insert(outletSharedAccounts)
      .values({ outletId: o.id, username: `${o.kode.toLowerCase()}_staff`, passwordHash: pass })
      .onConflictDoNothing();

    await db
      .insert(registeredDevices)
      .values([
        { outletId: o.id, deviceId: `ANDR-TAB-${o.kode}-001`, namaPerangkat: `Tablet Kasir ${o.kode}`, tipe: 'TABLET' },
        { outletId: o.id, deviceId: `ANDR-MOB-${o.kode}-002`, namaPerangkat: `HP Produksi ${o.kode}`, tipe: 'MOBILE' },
      ])
      .onConflictDoNothing();

    await db.insert(shifts).values([
      { outletId: o.id, nama: 'Shift 1', jamMulai: '08:00', jamSelesai: '16:00', lintasHari: false },
      { outletId: o.id, nama: 'Shift 2', jamMulai: '16:00', jamSelesai: '23:00', lintasHari: false },
    ]);
  }

  const posNames = ['Kasir', 'Pencuci', 'Penyetrika', 'Pengemas', 'Petugas Stok'];
  const posRows = [];
  for (let i = 0; i < posNames.length; i++) {
    const [p] = await db.insert(posisiKerja).values({ nama: posNames[i], urutan: i + 1 }).returning();
    posRows.push(p);
  }

  await db.insert(pegawai).values([
    { nama: 'Rina', noHp: '08120000001' },
    { nama: 'Budi', noHp: '08120000002' },
    { nama: 'Sari', noHp: '08120000003' },
    { nama: 'Dewi', noHp: '08120000004' },
    { nama: 'Andi', noHp: '08120000005' },
  ]);

  const [spdReg] = await db.insert(kecepatanLayanan).values({ nama: 'Reguler', estimasiJam: 72 }).returning();
  const [spdOne] = await db.insert(kecepatanLayanan).values({ nama: 'One Day', estimasiJam: 24 }).returning();
  const [spdExp] = await db.insert(kecepatanLayanan).values({ nama: 'Express', estimasiJam: 6 }).returning();
  const [spdQck] = await db.insert(kecepatanLayanan).values({ nama: 'Quick', estimasiJam: 3 }).returning();

  const [catKiloan] = await db.insert(kategoriLayanan).values({ nama: 'Daily Kiloan', minimumBeratKg: '3.00' }).returning();
  const [catPrem] = await db.insert(kategoriLayanan).values({ nama: 'Premium Satuan', minimumBeratKg: '0' }).returning();
  const [catShoes] = await db.insert(kategoriLayanan).values({ nama: 'Shoes & Bags', minimumBeratKg: '0' }).returning();
  const [catHouse] = await db.insert(kategoriLayanan).values({ nama: 'Households', minimumBeratKg: '0' }).returning();

  await db.insert(kategoriKecepatan).values([
    { kategoriId: catKiloan.id, kecepatanId: spdReg.id },
    { kategoriId: catKiloan.id, kecepatanId: spdOne.id },
    { kategoriId: catKiloan.id, kecepatanId: spdExp.id },
    { kategoriId: catKiloan.id, kecepatanId: spdQck.id },
    { kategoriId: catPrem.id, kecepatanId: spdReg.id },
    { kategoriId: catPrem.id, kecepatanId: spdOne.id },
    { kategoriId: catPrem.id, kecepatanId: spdExp.id },
    { kategoriId: catShoes.id, kecepatanId: spdReg.id },
    { kategoriId: catShoes.id, kecepatanId: spdOne.id },
    { kategoriId: catShoes.id, kecepatanId: spdExp.id },
    { kategoriId: catHouse.id, kecepatanId: spdReg.id },
    { kategoriId: catHouse.id, kecepatanId: spdOne.id },
    { kategoriId: catHouse.id, kecepatanId: spdExp.id },
  ]);

  const posMap = Object.fromEntries(posRows.map((p) => [p.nama, p.id]));
  const addService = async (kategoriId: string, nama: string, satuan: string, basePrice: number, hasIroning: boolean) => {
    const [srv] = await db.insert(layanan).values({ kategoriId, nama, satuan, wajibHitungItem: true }).returning();
    await db.insert(hargaLayanan).values([
      { layananId: srv.id, kecepatanId: spdReg.id, hargaDasar: basePrice },
      { layananId: srv.id, kecepatanId: spdOne.id, hargaDasar: Math.round(basePrice * 1.4) },
      { layananId: srv.id, kecepatanId: spdExp.id, hargaDasar: Math.round(basePrice * 1.8) },
    ]);
    const stages = [
      { kodeTahap: 'DITERIMA', namaTahap: 'Diterima', urutan: 1, posisiId: posMap['Kasir'] },
      { kodeTahap: 'DICUCI', namaTahap: 'Dicuci', urutan: 2, posisiId: posMap['Pencuci'] },
      { kodeTahap: 'DIKERINGKAN', namaTahap: 'Dikeringkan', urutan: 3, posisiId: posMap['Pencuci'] },
      ...(hasIroning ? [{ kodeTahap: 'DISETRIKA', namaTahap: 'Disetrika', urutan: 4, posisiId: posMap['Penyetrika'] }] : []),
      { kodeTahap: 'DIKEMAS', namaTahap: 'Dikemas', urutan: 5, posisiId: posMap['Pengemas'] },
      { kodeTahap: 'SIAP_DIAMBIL', namaTahap: 'Siap Diambil', urutan: 6, posisiId: posMap['Kasir'] },
      { kodeTahap: 'DIAMBIL', namaTahap: 'Diambil', urutan: 7, posisiId: posMap['Kasir'] },
    ];
    await db.insert(tahapanLayanan).values(stages.map((s) => ({ ...s, layananId: srv.id })));
  };

  await addService(catKiloan.id, 'Cuci Kering Lipat', 'KG', 6000, false);
  await addService(catKiloan.id, 'Cuci Kering Setrika', 'KG', 7500, true);
  await addService(catKiloan.id, 'Setrika Saja', 'KG', 5000, true);

  for (const name of ['Tops', 'Bottoms', 'Suits', 'Jacket', 'Dress', 'Gaun', 'Coat']) {
    await addService(catPrem.id, name, 'PCS', 20000, true);
  }
  for (const name of ['Nylon, Canvas & Rubber', 'Suede & Leather', 'Tas Non Leather Kecil', 'Tas Non Leather Besar', 'Tas Leather Kecil', 'Tas Leather Besar']) {
    await addService(catShoes.id, name, 'PCS', 35000, false);
  }
  for (const name of ['Bed Cover Single', 'Bed Cover Double', 'Pillow Case', 'Blanket', 'Bed Sheet Single', 'Bed Sheet Double', 'Doormats', 'Tablecloth', 'Towel']) {
    await addService(catHouse.id, name, 'PCS', 25000, true);
  }

  await db.insert(diskonPreset).values([
    { nama: 'Promo Akhir Pekan 10%', jenis: 'PERCENT', nilai: '10', cakupan: 'ALL', outletIds: [], tanggalMulai: '2026-01-01', tanggalSelesai: '2027-12-31', isCombinable: true },
    { nama: 'Potongan Rp5.000', jenis: 'FIXED', nilai: '5000', cakupan: 'ALL', outletIds: [], tanggalMulai: '2026-01-01', tanggalSelesai: '2027-12-31', isCombinable: true },
    { nama: 'Diskon Pembukaan 20% (Tunggal)', jenis: 'PERCENT', nilai: '20', cakupan: 'ALL', outletIds: [], tanggalMulai: '2026-01-01', tanggalSelesai: '2027-12-31', isCombinable: false },
  ]);

  const [det] = await db.insert(bahanBaku).values({ nama: 'Deterjen Cair', satuan: 'Liter', hargaBeliTerakhir: 25000 }).returning();
  const [pew] = await db.insert(bahanBaku).values({ nama: 'Pewangi Linen', satuan: 'Liter', hargaBeliTerakhir: 35000 }).returning();
  for (const o of insertedOutlets) {
    await db.insert(stokOutlet).values([
      { outletId: o.id, bahanId: det.id, saldoQty: '20', stokMinimum: '5' },
      { outletId: o.id, bahanId: pew.id, saldoQty: '15', stokMinimum: '5' },
    ]);
  }

  console.log('Seed LaundryKu selesai.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
