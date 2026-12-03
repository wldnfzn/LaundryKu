import { Hono } from 'hono';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { calculateActualHpp } from '@laundryku/domain';
import { hash } from 'bcryptjs';
import {
  approvalRequests,
  auditLogs,
  bahanBaku,
  diskonPreset,
  hargaLayanan,
  hargaOutlet,
  kategoriLayanan,
  kecepatanLayanan,
  layanan,
  orderItems,
  orders,
  outlets,
  outletSharedAccounts,
  pegawai,
  pengeluaran,
  posisiKerja,
  registeredDevices,
  sesiShift,
  shifts,
  stockOpname,
  stokOutlet,
  tahapanLayanan,
} from '../db/schema.js';
import type { AppDb } from '../lib/db.js';
import type { AuthPayload } from '../lib/auth.js';

export function createOwnerRoutes(getDb: () => AppDb) {
  const r = new Hono<{ Variables: { auth: AuthPayload } }>();

  r.get('/dashboard', async (c) => {
    const outletId = c.req.query('outletId');
    const db = getDb();

    const allOutlets = await db.select().from(outlets);
    const orderRows = outletId
      ? await db.select().from(orders).where(eq(orders.outletId, outletId)).orderBy(desc(orders.createdAt)).limit(25)
      : await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(25);

    const omzetHariIni = orderRows.reduce((s, o) => s + o.totalAkhir, 0);
    const terlambat = orderRows.filter((o) => o.estimasiSelesai < new Date() && o.statusPengerjaan !== 'DIAMBIL').length;
    const belumDiambil = orderRows.filter((o) => o.isBelumDiambil).length;

    const shiftVariances = await db
      .select()
      .from(sesiShift)
      .where(sql`${sesiShift.selisihKas} IS NOT NULL AND ${sesiShift.selisihKas} != 0`)
      .orderBy(desc(sesiShift.waktuTutup))
      .limit(10);

    const opnameVariances = await db
      .select()
      .from(stockOpname)
      .where(sql`${stockOpname.totalNilaiSelisih} != 0`)
      .orderBy(desc(stockOpname.createdAt))
      .limit(10);

    const pendingApprovals = await db
      .select()
      .from(approvalRequests)
      .where(eq(approvalRequests.status, 'PENDING'));

    return c.json({
      success: true,
      data: {
        outlets: allOutlets,
        metrics: { omzetHariIni, orderMasuk: orderRows.length, terlambat, belumDiambil },
        alerts: {
          shiftVariances,
          opnameVariances,
          pendingApprovalsCount: pendingApprovals.length,
        },
        recentOrders: orderRows,
      },
    });
  });

  r.get('/reports/profit-loss', async (c) => {
    const outletId = c.req.query('outletId');
    const db = getDb();

    const orderRows = outletId
      ? await db.select().from(orders).where(eq(orders.outletId, outletId))
      : await db.select().from(orders);
    const expenseRows = outletId
      ? await db.select().from(pengeluaran).where(eq(pengeluaran.outletId, outletId)).orderBy(desc(pengeluaran.createdAt))
      : await db.select().from(pengeluaran).orderBy(desc(pengeluaran.createdAt));

    const pendapatan = orderRows.reduce((s, o) => s + o.totalAkhir, 0);
    const pengeluaranOperasional = expenseRows.reduce((s, e) => s + e.jumlah, 0);
    const hppPemakaianAktual = calculateActualHpp({
      nilaiStokAwal: 0,
      nilaiPembelian: 0,
      nilaiStokAkhirOpname: 0,
    });

    return c.json({
      success: true,
      data: {
        pendapatan,
        hppPemakaianAktual,
        pengeluaranOperasional,
        labaBersih: pendapatan - hppPemakaianAktual - pengeluaranOperasional,
        expenses: expenseRows.slice(0, 30),
      },
    });
  });

  r.post('/expenses', async (c) => {
    const body = z
      .object({
        outletId: z.string().uuid(),
        kategori: z.string().min(1),
        jumlah: z.number().int().positive(),
        keterangan: z.string().min(1),
      })
      .parse(await c.req.json());
    const db = getDb();
    const [created] = await db
      .insert(pengeluaran)
      .values({
        outletId: body.outletId,
        sumber: 'OPERASIONAL_OWNER',
        kategori: body.kategori,
        jumlah: body.jumlah,
        keterangan: body.keterangan,
        pencatatNama: 'Owner',
      })
      .returning();
    return c.json({ success: true, data: created }, 201);
  });

  // --- STOCK & MATERIALS ---
  r.get('/stock', async (c) => {
    const outletId = c.req.query('outletId');
    const db = getDb();
    const allOutlets = await db.select().from(outlets);
    const targetOutletId = outletId || allOutlets[0]?.id;
    const items = targetOutletId
      ? await db
          .select({
            stokId: stokOutlet.id,
            bahanId: bahanBaku.id,
            nama: bahanBaku.nama,
            satuan: bahanBaku.satuan,
            hargaBeliTerakhir: bahanBaku.hargaBeliTerakhir,
            saldoQty: stokOutlet.saldoQty,
            stokMinimum: stokOutlet.stokMinimum,
          })
          .from(stokOutlet)
          .innerJoin(bahanBaku, eq(stokOutlet.bahanId, bahanBaku.id))
          .where(and(eq(stokOutlet.outletId, targetOutletId), eq(bahanBaku.isActive, true)))
      : [];
    const opnames = targetOutletId
      ? await db.select().from(stockOpname).where(eq(stockOpname.outletId, targetOutletId)).orderBy(desc(stockOpname.createdAt)).limit(20)
      : await db.select().from(stockOpname).orderBy(desc(stockOpname.createdAt)).limit(20);
    return c.json({ success: true, data: { outletId: targetOutletId, items, opnames } });
  });

  r.post('/stock/materials', async (c) => {
    const body = z
      .object({
        nama: z.string().min(1),
        satuan: z.string().min(1),
        hargaBeliTerakhir: z.number().int().nonnegative(),
        stokAwal: z.number().nonnegative().default(0),
        stokMinimum: z.number().nonnegative().default(5),
      })
      .parse(await c.req.json());
    const db = getDb();
    const [created] = await db
      .insert(bahanBaku)
      .values({ nama: body.nama, satuan: body.satuan, hargaBeliTerakhir: body.hargaBeliTerakhir })
      .returning();
    const allOutlets = await db.select().from(outlets);
    for (const o of allOutlets) {
      await db.insert(stokOutlet).values({
        outletId: o.id,
        bahanId: created.id,
        saldoQty: String(body.stokAwal),
        stokMinimum: String(body.stokMinimum),
      });
    }
    return c.json({ success: true, data: created }, 201);
  });

  r.delete('/stock/materials/:id', async (c) => {
    const db = getDb();
    await db.update(bahanBaku).set({ isActive: false }).where(eq(bahanBaku.id, c.req.param('id')));
    return c.json({ success: true, data: { deactivated: true } });
  });

  // --- CATALOG & DISCOUNTS ---
  r.get('/catalog/full', async (c) => {
    const db = getDb();
    const categories = await db.select().from(kategoriLayanan);
    const speeds = await db.select().from(kecepatanLayanan);
    const services = await db.select().from(layanan);
    const basePrices = await db.select().from(hargaLayanan);
    const outletPrices = await db.select().from(hargaOutlet);
    const discounts = await db.select().from(diskonPreset);
    return c.json({
      success: true,
      data: { categories, speeds, services, basePrices, outletPrices, discounts },
    });
  });

  r.post('/catalog/services', async (c) => {
    const body = z
      .object({
        kategoriId: z.string().uuid(),
        nama: z.string().min(1),
        satuan: z.enum(['KG', 'PCS', 'PASANG', 'M2']),
        hargaReguler: z.number().int().positive(),
      })
      .parse(await c.req.json());
    const db = getDb();
    const [srv] = await db
      .insert(layanan)
      .values({ kategoriId: body.kategoriId, nama: body.nama, satuan: body.satuan, wajibHitungItem: true })
      .returning();

    const speeds = await db.select().from(kecepatanLayanan);
    const regSpeed = speeds.find((s) => s.nama === 'Reguler') ?? speeds[0];
    if (regSpeed) {
      await db.insert(hargaLayanan).values({
        layananId: srv.id,
        kecepatanId: regSpeed.id,
        hargaDasar: body.hargaReguler,
      });
    }
    const positions = await db.select().from(posisiKerja);
    const kasir = positions.find((p) => p.nama === 'Kasir') ?? positions[0];
    if (kasir) {
      await db.insert(tahapanLayanan).values([
        { layananId: srv.id, kodeTahap: 'DITERIMA', namaTahap: 'Diterima', urutan: 1, posisiId: kasir.id },
        { layananId: srv.id, kodeTahap: 'DIKEMAS', namaTahap: 'Dikemas', urutan: 2, posisiId: kasir.id },
        { layananId: srv.id, kodeTahap: 'SIAP_DIAMBIL', namaTahap: 'Siap Diambil', urutan: 3, posisiId: kasir.id },
        { layananId: srv.id, kodeTahap: 'DIAMBIL', namaTahap: 'Diambil', urutan: 4, posisiId: kasir.id },
      ]);
    }
    return c.json({ success: true, data: srv }, 201);
  });

  r.patch('/catalog/services/:id', async (c) => {
    const body = z
      .object({
        nama: z.string().min(1).optional(),
        isActive: z.boolean().optional(),
        hargaDasar: z.number().int().positive().optional(),
        kecepatanId: z.string().uuid().optional(),
      })
      .parse(await c.req.json());
    const db = getDb();
    const id = c.req.param('id');
    if (body.nama !== undefined || body.isActive !== undefined) {
      await db
        .update(layanan)
        .set({
          ...(body.nama !== undefined ? { nama: body.nama } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        })
        .where(eq(layanan.id, id));
    }
    if (body.hargaDasar !== undefined && body.kecepatanId) {
      await db
        .insert(hargaLayanan)
        .values({ layananId: id, kecepatanId: body.kecepatanId, hargaDasar: body.hargaDasar })
        .onConflictDoUpdate({
          target: [hargaLayanan.layananId, hargaLayanan.kecepatanId],
          set: { hargaDasar: body.hargaDasar },
        });
    }
    return c.json({ success: true, data: { updated: true } });
  });

  r.delete('/catalog/services/:id', async (c) => {
    const db = getDb();
    const id = c.req.param('id');
    const used = await db.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.layananId, id)).limit(1);
    if (used.length > 0) {
      await db.update(layanan).set({ isActive: false }).where(eq(layanan.id, id));
      return c.json({ success: true, data: { softDisabled: true } });
    }
    await db.update(layanan).set({ isActive: false }).where(eq(layanan.id, id));
    return c.json({ success: true, data: { softDisabled: true } });
  });

  r.get('/discounts', async (c) => {
    const db = getDb();
    return c.json({ success: true, data: await db.select().from(diskonPreset) });
  });

  r.post('/discounts', async (c) => {
    const body = z
      .object({
        nama: z.string().min(1),
        jenis: z.enum(['PERCENT', 'FIXED']),
        nilai: z.number().positive(),
        cakupan: z.enum(['ALL', 'CATEGORY', 'SERVICE']).default('ALL'),
        outletIds: z.array(z.string().uuid()).default([]),
        tanggalMulai: z.string(),
        tanggalSelesai: z.string(),
        isCombinable: z.boolean().default(true),
      })
      .parse(await c.req.json());
    const db = getDb();
    const [created] = await db
      .insert(diskonPreset)
      .values({ ...body, nilai: String(body.nilai) })
      .returning();
    return c.json({ success: true, data: created }, 201);
  });

  r.patch('/discounts/:id', async (c) => {
    const body = z
      .object({
        isActive: z.boolean().optional(),
        isCombinable: z.boolean().optional(),
        nama: z.string().min(1).optional(),
      })
      .parse(await c.req.json());
    const db = getDb();
    const [updated] = await db.update(diskonPreset).set(body).where(eq(diskonPreset.id, c.req.param('id'))).returning();
    return c.json({ success: true, data: updated });
  });

  r.delete('/discounts/:id', async (c) => {
    const db = getDb();
    await db.update(diskonPreset).set({ isActive: false }).where(eq(diskonPreset.id, c.req.param('id')));
    return c.json({ success: true, data: { deactivated: true } });
  });

  // --- STAFF & SHIFTS ---
  r.get('/staff', async (c) => {
    const db = getDb();
    return c.json({ success: true, data: await db.select().from(pegawai) });
  });

  r.post('/staff', async (c) => {
    const body = z.object({ nama: z.string().min(1), noHp: z.string().min(6) }).parse(await c.req.json());
    const db = getDb();
    const [created] = await db.insert(pegawai).values(body).returning();
    return c.json({ success: true, data: created }, 201);
  });

  r.patch('/staff/:id', async (c) => {
    const body = z
      .object({ nama: z.string().min(1).optional(), noHp: z.string().min(6).optional(), isActive: z.boolean().optional() })
      .parse(await c.req.json());
    const db = getDb();
    const [updated] = await db.update(pegawai).set(body).where(eq(pegawai.id, c.req.param('id'))).returning();
    return c.json({ success: true, data: updated });
  });

  r.get('/shifts', async (c) => {
    const db = getDb();
    return c.json({ success: true, data: await db.select().from(shifts) });
  });

  r.post('/shifts', async (c) => {
    const body = z
      .object({
        outletId: z.string().uuid(),
        nama: z.string().min(1),
        jamMulai: z.string(),
        jamSelesai: z.string(),
        lintasHari: z.boolean().default(false),
      })
      .parse(await c.req.json());
    const db = getDb();
    const [created] = await db.insert(shifts).values(body).returning();
    return c.json({ success: true, data: created }, 201);
  });

  r.patch('/shifts/:id', async (c) => {
    const body = z.object({ isActive: z.boolean().optional(), nama: z.string().optional() }).parse(await c.req.json());
    const db = getDb();
    const [updated] = await db.update(shifts).set(body).where(eq(shifts.id, c.req.param('id'))).returning();
    return c.json({ success: true, data: updated });
  });

  // --- DEVICES & SHARED ACCOUNTS ---
  r.get('/devices', async (c) => {
    const db = getDb();
    const devices = await db.select().from(registeredDevices);
    const accounts = await db
      .select({
        id: outletSharedAccounts.id,
        outletId: outletSharedAccounts.outletId,
        username: outletSharedAccounts.username,
        tokenVersion: outletSharedAccounts.tokenVersion,
      })
      .from(outletSharedAccounts);
    return c.json({ success: true, data: { devices, accounts } });
  });

  r.post('/devices', async (c) => {
    const body = z
      .object({
        outletId: z.string().uuid(),
        deviceId: z.string().min(3),
        namaPerangkat: z.string().min(2),
        tipe: z.enum(['TABLET', 'MOBILE']),
      })
      .parse(await c.req.json());
    const db = getDb();
    const [created] = await db.insert(registeredDevices).values(body).returning();
    return c.json({ success: true, data: created }, 201);
  });

  r.patch('/devices/:id', async (c) => {
    const body = z.object({ isActive: z.boolean() }).parse(await c.req.json());
    const db = getDb();
    const [updated] = await db.update(registeredDevices).set({ isActive: body.isActive }).where(eq(registeredDevices.id, c.req.param('id'))).returning();
    return c.json({ success: true, data: updated });
  });

  r.delete('/devices/:id', async (c) => {
    const db = getDb();
    await db.update(registeredDevices).set({ isActive: false }).where(eq(registeredDevices.id, c.req.param('id')));
    return c.json({ success: true, data: { revoked: true } });
  });

  r.patch('/outlets/:id/shared-account', async (c) => {
    const body = z.object({ newPassword: z.string().min(6) }).parse(await c.req.json());
    const db = getDb();
    const passwordHash = await hash(body.newPassword, 10);
    await db
      .update(outletSharedAccounts)
      .set({ passwordHash, tokenVersion: sql`${outletSharedAccounts.tokenVersion} + 1` })
      .where(eq(outletSharedAccounts.outletId, c.req.param('id')));
    return c.json({ success: true, data: { updated: true } });
  });

  // --- APPROVALS & AUDIT ---
  r.get('/approvals', async (c) => {
    const db = getDb();
    return c.json({ success: true, data: await db.select().from(approvalRequests).orderBy(desc(approvalRequests.createdAt)) });
  });

  r.post('/approvals/:id/decide', async (c) => {
    const auth = c.get('auth');
    const body = z
      .object({ decision: z.enum(['APPROVED', 'REJECTED']), catatanOwner: z.string().optional() })
      .parse(await c.req.json());
    const db = getDb();
    const [updated] = await db
      .update(approvalRequests)
      .set({ status: body.decision, catatanOwner: body.catatanOwner ?? null, diputuskanAt: new Date() })
      .where(eq(approvalRequests.id, c.req.param('id')))
      .returning();

    await db.insert(auditLogs).values({
      outletId: updated.outletId,
      actorType: 'OWNER',
      actorId: auth.sub,
      action: `APPROVAL_${body.decision}`,
      entity: 'approval_requests',
      entityId: updated.id,
      afterJson: { decision: body.decision, catatanOwner: body.catatanOwner },
    });

    return c.json({ success: true, data: updated });
  });

  r.get('/audit-logs', async (c) => {
    const db = getDb();
    return c.json({ success: true, data: await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100) });
  });

  return r;
}
