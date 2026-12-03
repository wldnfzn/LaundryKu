import { Hono } from 'hono';
import { compare } from 'bcryptjs';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';
import { owners, outletSharedAccounts, outlets, registeredDevices } from '../db/schema.js';
import type { AppDb } from '../lib/db.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/auth.js';

const ownerLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const outletLoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  deviceId: z.string().min(1),
});

export function createAuthRoutes(getDb: () => AppDb) {
  const auth = new Hono();

  auth.post('/owner/login', async (c) => {
    const parsed = ownerLoginSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return c.json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Email dan kata sandi wajib diisi.' } }, 400);
    }
    const db = getDb();
    const [owner] = await db.select().from(owners).where(eq(owners.email, parsed.data.email));
    if (!owner || !(await compare(parsed.data.password, owner.passwordHash))) {
      return c.json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Email atau kata sandi salah.' } }, 401);
    }
    const payload = { sub: owner.id, role: 'OWNER' as const };
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(payload),
      signRefreshToken(payload),
    ]);
    return c.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        expiresIn: 900,
        user: { id: owner.id, role: 'OWNER', nama: owner.nama },
      },
    });
  });

  auth.post('/outlet/login', async (c) => {
    const parsed = outletLoginSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return c.json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Username, kata sandi, dan ID perangkat wajib diisi.' } }, 400);
    }
    const db = getDb();
    const [account] = await db
      .select()
      .from(outletSharedAccounts)
      .where(eq(outletSharedAccounts.username, parsed.data.username));
    if (!account || !(await compare(parsed.data.password, account.passwordHash))) {
      return c.json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Username atau kata sandi outlet salah.' } }, 401);
    }

    const [device] = await db
      .select()
      .from(registeredDevices)
      .where(
        and(
          eq(registeredDevices.deviceId, parsed.data.deviceId),
          eq(registeredDevices.outletId, account.outletId),
          eq(registeredDevices.isActive, true),
        ),
      );
    if (!device) {
      return c.json(
        {
          success: false,
          error: {
            code: 'DEVICE_NOT_REGISTERED',
            message: 'Perangkat ini belum didaftarkan oleh Owner untuk outlet tersebut.',
          },
        },
        403,
      );
    }

    const [outlet] = await db.select().from(outlets).where(eq(outlets.id, account.outletId));
    await db
      .update(registeredDevices)
      .set({ lastSeenAt: new Date() })
      .where(eq(registeredDevices.id, device.id));

    const payload = {
      sub: account.id,
      role: 'OUTLET_STAFF' as const,
      outletId: account.outletId,
      deviceId: device.deviceId,
      tokenVersion: account.tokenVersion,
    };
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(payload),
      signRefreshToken(payload),
    ]);

    return c.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        expiresIn: 900,
        outlet: { id: outlet.id, kode: outlet.kode, nama: outlet.nama },
        device: { deviceId: device.deviceId, namaPerangkat: device.namaPerangkat, tipe: device.tipe },
      },
    });
  });

  auth.post('/refresh', async (c) => {
    const body = (await c.req.json()) as { refreshToken?: string };
    if (!body.refreshToken) {
      return c.json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Refresh token wajib diisi.' } }, 400);
    }
    try {
      const payload = await verifyRefreshToken(body.refreshToken);
      if (payload.role === 'OUTLET_STAFF' && payload.outletId && payload.deviceId) {
        const db = getDb();
        const [account] = await db
          .select()
          .from(outletSharedAccounts)
          .where(eq(outletSharedAccounts.outletId, payload.outletId));
        const [device] = await db
          .select()
          .from(registeredDevices)
          .where(and(eq(registeredDevices.deviceId, payload.deviceId), eq(registeredDevices.isActive, true)));
        if (!account || account.tokenVersion !== payload.tokenVersion || !device) {
          return c.json({ success: false, error: { code: 'TOKEN_REVOKED', message: 'Sesi atau perangkat telah dicabut oleh Owner.' } }, 401);
        }
      }
      const next = {
        sub: payload.sub,
        role: payload.role,
        outletId: payload.outletId,
        deviceId: payload.deviceId,
        tokenVersion: payload.tokenVersion,
      };
      const [accessToken, refreshToken] = await Promise.all([
        signAccessToken(next),
        signRefreshToken(next),
      ]);
      return c.json({ success: true, data: { accessToken, refreshToken, expiresIn: 900 } });
    } catch {
      return c.json({ success: false, error: { code: 'TOKEN_EXPIRED', message: 'Refresh token tidak valid.' } }, 401);
    }
  });

  return auth;
}
