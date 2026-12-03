import { Hono } from 'hono';
import { desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { calculateActualHpp } from '@laundryku/domain';
import {
  approvalRequests,
  auditLogs,
  diskonPreset,
  orders,
  outlets,
  outletSharedAccounts,
  pegawai,
  pengeluaran,
  registeredDevices,
  sesiShift,
  shifts,
  stockOpname,
} from '../db/schema.js';
import type { AppDb } from '../lib/db.js';
import type { AuthPayload } from '../lib/auth.js';
import { hash } from 'bcryptjs';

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
        metrics: {
          omzetHariIni,
          orderMasuk: orderRows.length,
          terlambat,
          belumDiambil,
        },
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
      ? await db.select().from(pengeluaran).where(eq(pengeluaran.outletId, outletId))
      : await db.select().from(pengeluaran);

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
      },
    });
  });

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
