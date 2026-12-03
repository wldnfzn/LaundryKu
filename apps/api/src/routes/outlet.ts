import { Hono } from 'hono';
import { and, desc, eq, gte, ilike, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  buildCombinedStages,
  buildOrderCodeAndQr,
  calculateOrderTotals,
  calculateShiftCash,
  DomainError,
  getNextStage,
  type OrderStageCode,
  type PaymentStatus,
  type RoundingRule,
  type ServiceUnit,
  validateDikemasRecount,
  validateHandover,
} from '@laundryku/domain';
import {
  approvalRequests,
  auditLogs,
  bahanBaku,
  detailOpname,
  diskonPreset,
  hargaLayanan,
  hargaOutlet,
  idempotencyKeys,
  jadwalTim,
  kategoriLayanan,
  kecepatanLayanan,
  layanan,
  mutasiStok,
  orderDiskon,
  orderItems,
  orders,
  outlets,
  pegawai,
  pembayaran,
  pengeluaran,
  pelanggan,
  posisiKerja,
  riwayatStatus,
  sesiShift,
  sesiShiftTim,
  shifts,
  stockOpname,
  stokOutlet,
  tahapanLayanan,
} from '../db/schema.js';
import type { AppDb } from '../lib/db.js';
import type { AuthPayload } from '../lib/auth.js';

type OutletVars = { auth: AuthPayload };

export function createOutletRoutes(getDb: () => AppDb) {
  const r = new Hono<{ Variables: OutletVars }>();

  r.get('/shift/current', async (c) => {
    const auth = c.get('auth');
    const outletId = auth.outletId!;
    const db = getDb();

    const [openShift] = await db
      .select()
      .from(sesiShift)
      .where(and(eq(sesiShift.outletId, outletId), eq(sesiShift.status, 'OPEN')));

    const activePegawai = await db.select().from(pegawai).where(eq(pegawai.isActive, true));
    const outletShifts = await db
      .select()
      .from(shifts)
      .where(and(eq(shifts.outletId, outletId), eq(shifts.isActive, true)));

    if (openShift) {
      const timRows = await db
        .select({
          posisiId: sesiShiftTim.posisiId,
          posisiNama: posisiKerja.nama,
          pegawaiId: sesiShiftTim.pegawaiId,
          pegawaiNama: pegawai.nama,
          isPengganti: sesiShiftTim.isPengganti,
        })
        .from(sesiShiftTim)
        .innerJoin(posisiKerja, eq(sesiShiftTim.posisiId, posisiKerja.id))
        .innerJoin(pegawai, eq(sesiShiftTim.pegawaiId, pegawai.id))
        .where(eq(sesiShiftTim.sesiShiftId, openShift.id));

      return c.json({
        success: true,
        data: { hasOpenShift: true, sesiShift: openShift, team: timRows, allActivePegawai: activePegawai },
      });
    }

    const positions = await db.select().from(posisiKerja).where(eq(posisiKerja.isActive, true));
    return c.json({
      success: true,
      data: {
        hasOpenShift: false,
        availableShifts: outletShifts,
        positions,
        allActivePegawai: activePegawai,
      },
    });
  });

  r.post('/shift/open', async (c) => {
    const auth = c.get('auth');
    const outletId = auth.outletId!;
    const db = getDb();
    const body = z
      .object({
        shiftId: z.string().uuid(),
        tanggalOperasi: z.string(),
        modalAwal: z.number().int().nonnegative(),
        tim: z.array(
          z.object({
            posisiId: z.string().uuid(),
            pegawaiId: z.string().uuid(),
            pegawaiAwalId: z.string().uuid().nullable().optional(),
          }),
        ),
      })
      .parse(await c.req.json());

    const [existing] = await db
      .select()
      .from(sesiShift)
      .where(and(eq(sesiShift.outletId, outletId), eq(sesiShift.status, 'OPEN')));
    if (existing) {
      return c.json({ success: false, error: { code: 'SHIFT_ALREADY_OPEN', message: 'Masih ada shift aktif di outlet ini.' } }, 409);
    }

    const [created] = await db
      .insert(sesiShift)
      .values({
        outletId,
        shiftId: body.shiftId,
        tanggalOperasi: body.tanggalOperasi,
        modalAwal: body.modalAwal,
        status: 'OPEN',
      })
      .returning();

    let substitutions = 0;
    for (const member of body.tim) {
      const isPengganti = Boolean(member.pegawaiAwalId && member.pegawaiAwalId !== member.pegawaiId);
      if (isPengganti) substitutions++;
      await db.insert(sesiShiftTim).values({
        sesiShiftId: created.id,
        posisiId: member.posisiId,
        pegawaiId: member.pegawaiId,
        isPengganti,
        pegawaiAwalId: member.pegawaiAwalId ?? null,
      });
    }

    return c.json({
      success: true,
      data: {
        sesiShiftId: created.id,
        status: created.status,
        waktuBuka: created.waktuBuka,
        modalAwal: created.modalAwal,
        teamSubstitutionsRecorded: substitutions,
      },
    }, 201);
  });

  r.post('/shift/close', async (c) => {
    const auth = c.get('auth');
    const outletId = auth.outletId!;
    const db = getDb();
    const body = z
      .object({
        kasFisik: z.number().int().nonnegative(),
        ditutupOlehPegawaiId: z.string().uuid(),
      })
      .parse(await c.req.json());

    const [openShift] = await db
      .select()
      .from(sesiShift)
      .where(and(eq(sesiShift.outletId, outletId), eq(sesiShift.status, 'OPEN')));
    if (!openShift) {
      return c.json({ success: false, error: { code: 'SHIFT_NOT_OPEN', message: 'Tidak ada shift aktif.' } }, 403);
    }

    const cashPayments = await db
      .select({ total: sql<number>`COALESCE(SUM(${pembayaran.jumlah}), 0)` })
      .from(pembayaran)
      .where(and(eq(pembayaran.sesiShiftId, openShift.id), eq(pembayaran.metode, 'TUNAI')));

    const pettyCash = await db
      .select({ total: sql<number>`COALESCE(SUM(${pengeluaran.jumlah}), 0)` })
      .from(pengeluaran)
      .where(and(eq(pengeluaran.sesiShiftId, openShift.id), eq(pengeluaran.sumber, 'KAS_LACI')));

    const totalTunaiMasuk = Number(cashPayments[0]?.total ?? 0);
    const totalKasKecil = Number(pettyCash[0]?.total ?? 0);
    const { kasSistem, selisihKas } = calculateShiftCash({
      modalAwal: openShift.modalAwal,
      totalTunaiMasuk,
      totalKasKecil,
      kasFisik: body.kasFisik,
    });

    await db
      .update(sesiShift)
      .set({
        status: 'CLOSED',
        kasSistem,
        kasFisik: body.kasFisik,
        selisihKas,
        waktuTutup: new Date(),
        ditutupOlehPegawaiId: body.ditutupOlehPegawaiId,
      })
      .where(eq(sesiShift.id, openShift.id));

    await db.insert(auditLogs).values({
      outletId,
      actorType: 'PEGAWAI',
      actorId: body.ditutupOlehPegawaiId,
      deviceId: auth.deviceId,
      action: 'CLOSE_SHIFT',
      entity: 'sesi_shift',
      entityId: openShift.id,
      afterJson: { kasSistem, kasFisik: body.kasFisik, selisihKas },
    });

    return c.json({
      success: true,
      data: {
        sesiShiftId: openShift.id,
        status: 'CLOSED',
        modalAwal: openShift.modalAwal,
        totalTunaiMasuk,
        totalKasKecil,
        kasSistem,
        kasFisik: body.kasFisik,
        selisihKas,
      },
    });
  });

  r.get('/customers', async (c) => {
    const q = (c.req.query('q') ?? '').trim();
    const db = getDb();
    const rows = q
      ? await db
          .select()
          .from(pelanggan)
          .where(or(ilike(pelanggan.nama, `%${q}%`), ilike(pelanggan.noHp, `%${q}%`)))
          .limit(25)
      : await db.select().from(pelanggan).orderBy(desc(pelanggan.createdAt)).limit(25);
    return c.json({ success: true, data: rows });
  });

  r.post('/customers', async (c) => {
    const body = z
      .object({ nama: z.string().min(1), noHp: z.string().min(6), alamat: z.string().optional() })
      .parse(await c.req.json());
    const db = getDb();
    const [created] = await db.insert(pelanggan).values(body).returning();
    return c.json({ success: true, data: created }, 201);
  });

  r.get('/catalog', async (c) => {
    const auth = c.get('auth');
    const outletId = auth.outletId!;
    const db = getDb();
    const [outlet] = await db.select().from(outlets).where(eq(outlets.id, outletId));
    const categories = await db.select().from(kategoriLayanan).where(eq(kategoriLayanan.isActive, true));
    const speeds = await db.select().from(kecepatanLayanan).where(eq(kecepatanLayanan.isActive, true));
    const services = await db.select().from(layanan).where(eq(layanan.isActive, true));
    const basePrices = await db.select().from(hargaLayanan);
    const outletPrices = await db.select().from(hargaOutlet).where(eq(hargaOutlet.outletId, outletId));
    const discounts = await db.select().from(diskonPreset).where(eq(diskonPreset.isActive, true));
    return c.json({
      success: true,
      data: {
        aturanPembulatan: outlet.aturanPembulatan,
        categories,
        speeds,
        services,
        basePrices,
        outletPrices,
        discounts,
      },
    });
  });

  r.post('/orders', async (c) => {
    const auth = c.get('auth');
    const outletId = auth.outletId!;
    const idempKey = c.req.header('X-Idempotency-Key');
    const db = getDb();

    if (idempKey) {
      const [cached] = await db
        .select()
        .from(idempotencyKeys)
        .where(and(eq(idempotencyKeys.key, idempKey), eq(idempotencyKeys.outletId, outletId)));
      if (cached) {
        return c.json(cached.responseJson as Record<string, unknown>, cached.statusCode as 201);
      }
    }

    const [openShift] = await db
      .select()
      .from(sesiShift)
      .where(and(eq(sesiShift.outletId, outletId), eq(sesiShift.status, 'OPEN')));
    if (!openShift) {
      return c.json({ success: false, error: { code: 'SHIFT_NOT_OPEN', message: 'Shift belum dibuka.' } }, 403);
    }

    const body = z
      .object({
        pelangganId: z.string().uuid(),
        kasirPegawaiId: z.string().uuid(),
        catatanKhusus: z.string().optional(),
        fotoKondisiUrls: z.array(z.string()).default([]),
        diskonIdsOrdered: z.array(z.string().uuid()).default([]),
        items: z
          .array(
            z.object({
              layananId: z.string().uuid(),
              kecepatanId: z.string().uuid(),
              beratAktualKg: z.number().nullable().optional(),
              jumlahItemTerima: z.number().int().min(1),
            }),
          )
          .min(1),
        pembayaranAwal: z
          .object({
            jumlah: z.number().int().positive(),
            metode: z.enum(['TUNAI', 'TRANSFER', 'QRIS']),
          })
          .optional(),
      })
      .parse(await c.req.json());

    const [outlet] = await db.select().from(outlets).where(eq(outlets.id, outletId));

    const calcInputs = [];
    let maxEstimasiJam = 24;
    for (const item of body.items) {
      const [srv] = await db.select().from(layanan).where(eq(layanan.id, item.layananId));
      const [cat] = await db.select().from(kategoriLayanan).where(eq(kategoriLayanan.id, srv.kategoriId));
      const [spd] = await db.select().from(kecepatanLayanan).where(eq(kecepatanLayanan.id, item.kecepatanId));
      const [base] = await db
        .select()
        .from(hargaLayanan)
        .where(and(eq(hargaLayanan.layananId, item.layananId), eq(hargaLayanan.kecepatanId, item.kecepatanId)));
      const [ovr] = await db
        .select()
        .from(hargaOutlet)
        .where(
          and(
            eq(hargaOutlet.outletId, outletId),
            eq(hargaOutlet.layananId, item.layananId),
            eq(hargaOutlet.kecepatanId, item.kecepatanId),
          ),
        );
      if (spd.estimasiJam > maxEstimasiJam) maxEstimasiJam = spd.estimasiJam;
      calcInputs.push({
        layananId: srv.id,
        namaLayanan: srv.nama,
        satuan: srv.satuan as ServiceUnit,
        minimumBeratKg: Number(cat.minimumBeratKg),
        hargaDasar: base?.hargaDasar ?? 0,
        hargaKhususOutlet: ovr?.hargaKhusus ?? null,
        beratAktualKg: item.beratAktualKg ?? null,
        jumlahItemTerima: item.jumlahItemTerima,
      });
    }

    const discountInputs = [];
    for (const dId of body.diskonIdsOrdered) {
      const [d] = await db.select().from(diskonPreset).where(eq(diskonPreset.id, dId));
      if (d && d.isActive) {
        discountInputs.push({
          id: d.id,
          nama: d.nama,
          jenis: d.jenis as 'PERCENT' | 'FIXED',
          nilai: Number(d.nilai),
          isCombinable: d.isCombinable,
        });
      }
    }

    const totals = calculateOrderTotals({
      items: calcInputs,
      roundingRule: outlet.aturanPembulatan as RoundingRule,
      discountsOrdered: discountInputs,
    });

    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const [{ count }] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(orders)
      .where(eq(orders.outletId, outletId));
    const { orderCode, qrPayload } = buildOrderCodeAndQr({
      outletCode: outlet.kode,
      dateYmd: todayStr,
      dailySeq: Number(count) + 1,
      salt: process.env.QR_CHECKSUM_SALT,
    });

    const paidAmount = body.pembayaranAwal?.jumlah ?? 0;
    const statusBayar: PaymentStatus =
      paidAmount >= totals.totalAkhir ? 'LUNAS' : paidAmount > 0 ? 'DP' : 'BELUM_LUNAS';

    const estimasiSelesai = new Date(Date.now() + maxEstimasiJam * 3600 * 1000);

    const [createdOrder] = await db
      .insert(orders)
      .values({
        outletId,
        sesiShiftId: openShift.id,
        pelangganId: body.pelangganId,
        orderCode,
        qrPayload,
        statusPengerjaan: 'DITERIMA',
        statusBayar,
        estimasiSelesai,
        subtotal: totals.subtotal,
        totalDiskon: totals.totalDiskon,
        totalAkhir: totals.totalAkhir,
        totalTerbayar: paidAmount,
        catatanKhusus: body.catatanKhusus ?? null,
        fotoKondisiUrls: body.fotoKondisiUrls,
      })
      .returning();

    for (let i = 0; i < totals.items.length; i++) {
      const it = totals.items[i];
      await db.insert(orderItems).values({
        orderId: createdOrder.id,
        layananId: it.layananId,
        kecepatanId: body.items[i].kecepatanId,
        namaLayananSnapshot: it.namaLayanan,
        satuanSnapshot: it.satuan,
        beratAktualKg: it.beratAktualKg != null ? String(it.beratAktualKg) : null,
        beratTagihKg: it.beratTagihKg != null ? String(it.beratTagihKg) : null,
        hargaSatuanSnapshot: it.hargaSatuan,
        jumlahItemTerima: it.jumlahItemTerima,
        subtotalItem: it.subtotalItem,
      });
    }

    for (const d of totals.discounts) {
      await db.insert(orderDiskon).values({
        orderId: createdOrder.id,
        diskonId: d.diskonId,
        urutan: d.urutan,
        namaDiskonSnapshot: d.nama,
        jenisSnapshot: d.jenis,
        nilaiSnapshot: String(d.nilai),
        nominalPotongan: d.nominalPotongan,
      });
    }

    if (body.pembayaranAwal) {
      await db.insert(pembayaran).values({
        orderId: createdOrder.id,
        outletId,
        sesiShiftId: openShift.id,
        pegawaiId: body.kasirPegawaiId,
        deviceId: auth.deviceId ?? 'UNKNOWN',
        jumlah: body.pembayaranAwal.jumlah,
        metode: body.pembayaranAwal.metode,
      });
    }

    const responsePayload = { success: true, data: { ...createdOrder, items: totals.items, discounts: totals.discounts } };
    if (idempKey) {
      await db.insert(idempotencyKeys).values({
        key: idempKey,
        outletId,
        statusCode: 201,
        responseJson: responsePayload,
      });
    }
    return c.json(responsePayload, 201);
  });

  r.get('/orders/queue', async (c) => {
    const auth = c.get('auth');
    const outletId = auth.outletId!;
    const unclaimedOnly = c.req.query('unclaimedOnly') === 'true';
    const updatedSince = c.req.query('updatedSince');
    const db = getDb();

    const conditions = [eq(orders.outletId, outletId)];
    if (unclaimedOnly) conditions.push(eq(orders.isBelumDiambil, true));
    if (updatedSince) conditions.push(gte(orders.createdAt, new Date(updatedSince)));

    const rows = await db
      .select()
      .from(orders)
      .where(and(...conditions))
      .orderBy(orders.estimasiSelesai)
      .limit(100);

    return c.json({
      success: true,
      data: rows,
      meta: { serverTime: new Date().toISOString() },
    });
  });

  r.get('/orders/qr/:qrPayload', async (c) => {
    const auth = c.get('auth');
    const db = getDb();
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.qrPayload, c.req.param('qrPayload')));
    if (!order) {
      return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Order tidak ditemukan.' } }, 404);
    }
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const stageLists: OrderStageCode[][] = [];
    for (const item of items) {
      const stages = await db
        .select()
        .from(tahapanLayanan)
        .where(eq(tahapanLayanan.layananId, item.layananId));
      stageLists.push(stages.sort((a, b) => a.urutan - b.urutan).map((s) => s.kodeTahap as OrderStageCode));
    }
    const combined = buildCombinedStages(stageLists);
    const nextStage = getNextStage(combined, order.statusPengerjaan as OrderStageCode);
    return c.json({
      success: true,
      data: {
        ...order,
        sameOutlet: order.outletId === auth.outletId,
        nextStage: nextStage
          ? { kode: nextStage, wajibHitungUlang: nextStage === 'DIKEMAS' }
          : null,
        items,
      },
    });
  });

  r.patch('/orders/:id/status', async (c) => {
    const auth = c.get('auth');
    const outletId = auth.outletId!;
    const db = getDb();
    const orderId = c.req.param('id');
    const body = z
      .object({
        version: z.number().int(),
        keStatus: z.string(),
        pegawaiId: z.string().uuid(),
        catatan: z.string().optional(),
        koreksiMundur: z.boolean().optional(),
        hitungUlangItems: z
          .array(
            z.object({
              itemId: z.string().uuid(),
              jumlahKemas: z.number().int().nonnegative(),
              alasanSelisih: z.string().nullable().optional(),
            }),
          )
          .optional(),
      })
      .parse(await c.req.json());

    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.outletId, outletId)));
    if (!order) {
      return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Order tidak ditemukan.' } }, 404);
    }
    if (order.version !== body.version) {
      return c.json(
        {
          success: false,
          error: {
            code: 'VERSION_CONFLICT',
            message: 'Status order sudah diperbarui oleh perangkat lain.',
            details: { currentVersion: order.version, currentStatus: order.statusPengerjaan },
          },
        },
        409,
      );
    }

    let hasItemDiscrepancy = false;
    if (body.keStatus === 'DIKEMAS') {
      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
      const recountPayload = items.map((it) => {
        const matched = body.hitungUlangItems?.find((h) => h.itemId === it.id);
        return {
          itemId: it.id,
          jumlahItemTerima: it.jumlahItemTerima,
          jumlahItemKemas: matched?.jumlahKemas ?? null,
          alasanSelisih: matched?.alasanSelisih ?? null,
        };
      });
      const res = validateDikemasRecount(recountPayload);
      hasItemDiscrepancy = res.hasDiscrepancy;
      for (const rItem of recountPayload) {
        await db
          .update(orderItems)
          .set({
            jumlahItemKemas: rItem.jumlahItemKemas,
            alasanSelisihItem: rItem.alasanSelisih,
          })
          .where(eq(orderItems.id, rItem.itemId));
      }
    }

    await db
      .update(orders)
      .set({ statusPengerjaan: body.keStatus, version: order.version + 1 })
      .where(eq(orders.id, order.id));

    await db.insert(riwayatStatus).values({
      orderId: order.id,
      dariStatus: order.statusPengerjaan,
      keStatus: body.keStatus,
      pegawaiId: body.pegawaiId,
      deviceId: auth.deviceId ?? 'UNKNOWN',
      catatan: body.catatan ?? null,
      isKoreksiMundur: body.koreksiMundur ?? false,
    });

    if (hasItemDiscrepancy) {
      await db.insert(auditLogs).values({
        outletId,
        actorType: 'PEGAWAI',
        actorId: body.pegawaiId,
        deviceId: auth.deviceId,
        action: 'ITEM_RECOUNT_MISMATCH',
        entity: 'orders',
        entityId: order.id,
        afterJson: { orderCode: order.orderCode, hitungUlangItems: body.hitungUlangItems },
      });
    }

    return c.json({
      success: true,
      data: {
        id: order.id,
        statusPengerjaan: body.keStatus,
        version: order.version + 1,
        hasItemDiscrepancy,
      },
    });
  });

  r.post('/orders/:id/handover', async (c) => {
    const auth = c.get('auth');
    const outletId = auth.outletId!;
    const db = getDb();
    const orderId = c.req.param('id');
    const body = z
      .object({
        kasirPegawaiId: z.string().uuid(),
        pembayaranPelunasan: z
          .object({ jumlah: z.number().int().positive(), metode: z.enum(['TUNAI', 'TRANSFER', 'QRIS']) })
          .optional(),
      })
      .parse(await c.req.json());

    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!order) {
      return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Order tidak ditemukan.' } }, 404);
    }

    let nextPaid = order.totalTerbayar;
    let nextPayStatus = order.statusBayar as PaymentStatus;
    if (body.pembayaranPelunasan) {
      const [openShift] = await db
        .select()
        .from(sesiShift)
        .where(and(eq(sesiShift.outletId, outletId), eq(sesiShift.status, 'OPEN')));
      if (!openShift) {
        return c.json({ success: false, error: { code: 'SHIFT_NOT_OPEN', message: 'Shift belum dibuka.' } }, 403);
      }
      nextPaid += body.pembayaranPelunasan.jumlah;
      nextPayStatus = nextPaid >= order.totalAkhir ? 'LUNAS' : 'DP';
      await db.insert(pembayaran).values({
        orderId: order.id,
        outletId,
        sesiShiftId: openShift.id,
        pegawaiId: body.kasirPegawaiId,
        deviceId: auth.deviceId ?? 'UNKNOWN',
        jumlah: body.pembayaranPelunasan.jumlah,
        metode: body.pembayaranPelunasan.metode,
      });
    }

    validateHandover({
      orderOutletId: order.outletId,
      deviceOutletId: outletId,
      paymentStatus: nextPayStatus,
    });

    await db
      .update(orders)
      .set({
        totalTerbayar: nextPaid,
        statusBayar: nextPayStatus,
        statusPengerjaan: 'DIAMBIL',
        isBelumDiambil: false,
        version: order.version + 1,
      })
      .where(eq(orders.id, order.id));

    return c.json({ success: true, data: { id: order.id, statusPengerjaan: 'DIAMBIL', statusBayar: nextPayStatus } });
  });

  r.post('/stock-opname', async (c) => {
    const auth = c.get('auth');
    const outletId = auth.outletId!;
    const db = getDb();
    const body = z
      .object({
        pegawaiId: z.string().uuid(),
        items: z
          .array(
            z.object({
              bahanId: z.string().uuid(),
              stokFisik: z.number().nonnegative(),
              alasan: z.string().optional(),
            }),
          )
          .min(1),
      })
      .parse(await c.req.json());

    const [openShift] = await db
      .select()
      .from(sesiShift)
      .where(and(eq(sesiShift.outletId, outletId), eq(sesiShift.status, 'OPEN')));
    if (!openShift) {
      return c.json({ success: false, error: { code: 'SHIFT_NOT_OPEN', message: 'Shift belum dibuka.' } }, 403);
    }

    const [opname] = await db
      .insert(stockOpname)
      .values({ outletId, sesiShiftId: openShift.id, pegawaiId: body.pegawaiId, totalNilaiSelisih: 0 })
      .returning();

    let totalNilaiSelisih = 0;
    const details = [];
    for (const item of body.items) {
      const [stok] = await db
        .select()
        .from(stokOutlet)
        .where(and(eq(stokOutlet.outletId, outletId), eq(stokOutlet.bahanId, item.bahanId)));
      const [bahan] = await db.select().from(bahanBaku).where(eq(bahanBaku.id, item.bahanId));
      const sistem = Number(stok?.saldoQty ?? 0);
      const selisihQty = item.stokFisik - sistem;
      const selisihRupiah = Math.round(selisihQty * (bahan?.hargaBeliTerakhir ?? 0));
      totalNilaiSelisih += selisihRupiah;

      await db.insert(detailOpname).values({
        opnameId: opname.id,
        bahanId: item.bahanId,
        stokSistem: String(sistem),
        stokFisik: String(item.stokFisik),
        selisihQty: String(selisihQty),
        selisihRupiah,
        alasan: item.alasan ?? null,
      });

      if (stok) {
        await db.update(stokOutlet).set({ saldoQty: String(item.stokFisik) }).where(eq(stokOutlet.id, stok.id));
      }
      await db.insert(mutasiStok).values({
        outletId,
        bahanId: item.bahanId,
        jenis: 'OPNAME_ADJ',
        qtyPerubahan: String(selisihQty),
        nilaiRupiah: selisihRupiah,
        pegawaiId: body.pegawaiId,
      });
      details.push({ bahanId: item.bahanId, stokSistem: sistem, stokFisik: item.stokFisik, selisihQty, selisihRupiah });
    }

    await db.update(stockOpname).set({ totalNilaiSelisih }).where(eq(stockOpname.id, opname.id));
    return c.json({ success: true, data: { opnameId: opname.id, totalNilaiSelisih, details } }, 201);
  });

  r.get('/stock', async (c) => {
    const auth = c.get('auth');
    const db = getDb();
    const rows = await db
      .select({
        bahanId: bahanBaku.id,
        nama: bahanBaku.nama,
        satuan: bahanBaku.satuan,
        hargaBeliTerakhir: bahanBaku.hargaBeliTerakhir,
        saldoQty: stokOutlet.saldoQty,
        stokMinimum: stokOutlet.stokMinimum,
      })
      .from(stokOutlet)
      .innerJoin(bahanBaku, eq(stokOutlet.bahanId, bahanBaku.id))
      .where(eq(stokOutlet.outletId, auth.outletId!));
    return c.json({ success: true, data: rows });
  });

  r.post('/expenses/petty-cash', async (c) => {
    const auth = c.get('auth');
    const db = getDb();
    const body = z
      .object({
        pegawaiNama: z.string().min(1),
        kategori: z.string().min(1),
        jumlah: z.number().int().positive(),
        keterangan: z.string().min(1),
        fotoBuktiUrl: z.string().optional(),
      })
      .parse(await c.req.json());

    const [openShift] = await db
      .select()
      .from(sesiShift)
      .where(and(eq(sesiShift.outletId, auth.outletId!), eq(sesiShift.status, 'OPEN')));
    if (!openShift) {
      return c.json({ success: false, error: { code: 'SHIFT_NOT_OPEN', message: 'Shift belum dibuka.' } }, 403);
    }

    const [created] = await db
      .insert(pengeluaran)
      .values({
        outletId: auth.outletId!,
        sesiShiftId: openShift.id,
        sumber: 'KAS_LACI',
        kategori: body.kategori,
        jumlah: body.jumlah,
        keterangan: body.keterangan,
        fotoBuktiUrl: body.fotoBuktiUrl ?? null,
        pencatatNama: body.pegawaiNama,
      })
      .returning();
    return c.json({ success: true, data: created }, 201);
  });

  r.post('/orders/:id/approval-requests', async (c) => {
    const auth = c.get('auth');
    const db = getDb();
    const body = z
      .object({
        tipe: z.enum(['BATAL_ORDER', 'REFUND', 'UBAH_ITEM_TERIMA']),
        pegawaiId: z.string().uuid(),
        alasan: z.string().min(1),
        payload: z.record(z.unknown()),
      })
      .parse(await c.req.json());

    const [created] = await db
      .insert(approvalRequests)
      .values({
        outletId: auth.outletId!,
        orderId: c.req.param('id'),
        tipe: body.tipe,
        payloadJson: body.payload,
        alasan: body.alasan,
        diajukanOlehPegawaiId: body.pegawaiId,
      })
      .returning();
    return c.json({ success: true, data: created }, 201);
  });

  return r;
}
