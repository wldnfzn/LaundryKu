import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { put } from '@vercel/blob';
import { and, eq, lt, ne } from 'drizzle-orm';
import { DomainError } from '@laundryku/domain';
import { createDb } from './lib/db.js';
import { verifyAccessToken, type AuthPayload } from './lib/auth.js';
import { createAuthRoutes } from './routes/auth.js';
import { createOutletRoutes } from './routes/outlet.js';
import { createOwnerRoutes } from './routes/owner.js';
import { orders, outlets, outletSharedAccounts, registeredDevices } from './db/schema.js';

type AppEnv = { Variables: { auth: AuthPayload } };

export function createApp() {
  const app = new Hono<AppEnv>().basePath('/api/v1');
  const getDb = () => createDb();

  app.use('*', cors());

  app.onError((err, c) => {
    if (err instanceof DomainError) {
      return c.json(
        { success: false, error: { code: err.code, message: err.message, details: err.details } },
        err.statusCode as 400 | 403 | 404 | 409,
      );
    }
    console.error(err);
    return c.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server.' } },
      500,
    );
  });

  app.get('/health', (c) => c.json({ success: true, data: { status: 'ok', service: 'laundryku-api' } }));

  app.get('/app/download-apk', (c) => {
    const target =
      process.env.APK_DOWNLOAD_URL ??
      'https://github.com/wldnfzn/LaundryKu/releases/latest/download/laundryku-pegawai.apk';
    return c.redirect(target, 302);
  });

  app.route('/auth', createAuthRoutes(getDb));

  // Protect /outlet/* with JWT + X-Device-Id + tokenVersion check
  app.use('/outlet/*', async (c, next) => {
    const header = c.req.header('Authorization');
    const deviceId = c.req.header('X-Device-Id');
    if (!header?.startsWith('Bearer ') || !deviceId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Token dan X-Device-Id wajib disertakan.' } }, 401);
    }
    try {
      const payload = await verifyAccessToken(header.slice(7));
      if (payload.role !== 'OUTLET_STAFF' || payload.deviceId !== deviceId || !payload.outletId) {
        return c.json({ success: false, error: { code: 'FORBIDDEN', message: 'Akses ditolak.' } }, 403);
      }
      const db = getDb();
      const [account] = await db
        .select()
        .from(outletSharedAccounts)
        .where(eq(outletSharedAccounts.outletId, payload.outletId));
      const [device] = await db
        .select()
        .from(registeredDevices)
        .where(and(eq(registeredDevices.deviceId, deviceId), eq(registeredDevices.isActive, true)));
      if (!account || account.tokenVersion !== payload.tokenVersion || !device) {
        return c.json({ success: false, error: { code: 'TOKEN_REVOKED', message: 'Sesi atau perangkat telah dicabut.' } }, 401);
      }
      c.set('auth', payload);
      await next();
    } catch {
      return c.json({ success: false, error: { code: 'TOKEN_EXPIRED', message: 'Token tidak valid atau kedaluwarsa.' } }, 401);
    }
  });
  app.route('/outlet', createOutletRoutes(getDb));

  // Protect /owner/* with OWNER JWT
  app.use('/owner/*', async (c, next) => {
    const header = c.req.header('Authorization');
    if (!header?.startsWith('Bearer ')) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Token Owner wajib disertakan.' } }, 401);
    }
    try {
      const payload = await verifyAccessToken(header.slice(7));
      if (payload.role !== 'OWNER') {
        return c.json({ success: false, error: { code: 'FORBIDDEN', message: 'Khusus Owner.' } }, 403);
      }
      c.set('auth', payload);
      await next();
    } catch {
      return c.json({ success: false, error: { code: 'TOKEN_EXPIRED', message: 'Token tidak valid.' } }, 401);
    }
  });
  app.route('/owner', createOwnerRoutes(getDb));

  // Media upload via Vercel Blob
  app.post('/media/upload', async (c) => {
    const form = await c.req.formData();
    const file = form.get('file');
    const outletId = String(form.get('outletId') ?? 'general');
    const kategori = String(form.get('kategori') ?? 'kondisi');
    if (!(file instanceof File)) {
      return c.json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'File foto wajib diunggah.' } }, 400);
    }
    const blob = await put(`outlets/${outletId}/${kategori}/${Date.now()}-${file.name}`, file, {
      access: 'public',
    });
    return c.json({ success: true, data: { url: blob.url } }, 201);
  });

  // Vercel Cron endpoint: mark orders unclaimed after outlet's reminder duration (default 24h)
  app.get('/cron/unclaimed-check', async (c) => {
    const db = getDb();
    const allOutlets = await db.select().from(outlets);
    let marked = 0;
    for (const o of allOutlets) {
      const cutoff = new Date(Date.now() - o.durasiPengingatJam * 3600 * 1000);
      const updated = await db
        .update(orders)
        .set({ isBelumDiambil: true })
        .where(
          and(
            eq(orders.outletId, o.id),
            eq(orders.statusPengerjaan, 'SIAP_DIAMBIL'),
            eq(orders.isBelumDiambil, false),
            lt(orders.waktuNotifSiapAmbil, cutoff),
            ne(orders.statusPengerjaan, 'DIAMBIL'),
          ),
        )
        .returning({ id: orders.id });
      marked += updated.length;
    }
    return c.json({ success: true, data: { markedUnclaimed: marked } });
  });

  return app;
}
