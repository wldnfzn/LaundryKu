import { useEffect, useState } from 'react';
import { BRAND_CONFIG } from '@laundryku/domain';
import { apiFetch, clearStoredTokens, formatIDR, getStoredTokens, setStoredTokens } from './lib/api.js';

type NavKey =
  | 'dashboard'
  | 'finance'
  | 'stock'
  | 'operations'
  | 'catalog'
  | 'team'
  | 'approvals'
  | 'devices';

interface OutletInfo {
  id: string;
  kode: string;
  nama: string;
}

interface DashboardData {
  outlets: OutletInfo[];
  metrics: {
    omzetHariIni: number;
    orderMasuk: number;
    terlambat: number;
    belumDiambil: number;
  };
  alerts: {
    shiftVariances: Array<{ id: string; selisihKas: number; tanggalOperasi: string }>;
    opnameVariances: Array<{ id: string; totalNilaiSelisih: number; createdAt: string }>;
    pendingApprovalsCount: number;
  };
  recentOrders: Array<{
    id: string;
    orderCode: string;
    statusPengerjaan: string;
    statusBayar: string;
    totalAkhir: number;
    estimasiSelesai: string;
  }>;
}

const NAV_ITEMS: Array<{ key: NavKey; label: string }> = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'finance', label: 'Keuangan & Laba Rugi' },
  { key: 'stock', label: 'Stok & Opname' },
  { key: 'operations', label: 'Operasional' },
  { key: 'catalog', label: 'Katalog & Diskon' },
  { key: 'team', label: 'Tim & Shift' },
  { key: 'approvals', label: 'Persetujuan & Audit' },
  { key: 'devices', label: 'Perangkat Terdaftar' },
];

export default function App() {
  const [dark, setDark] = useState(false);
  const [authed, setAuthed] = useState(Boolean(getStoredTokens().accessToken));
  const [email, setEmail] = useState('owner@laundryku.id');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeNav, setActiveNav] = useState<NavKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedOutletId, setSelectedOutletId] = useState('');
  const [outlets, setOutlets] = useState<OutletInfo[]>([]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [profitLoss, setProfitLoss] = useState<{
    pendapatan: number;
    hppPemakaianAktual: number;
    pengeluaranOperasional: number;
    labaBersih: number;
    expenses: Array<{ id: string; kategori: string; jumlah: number; keterangan: string; pencatatNama: string }>;
  } | null>(null);
  const [stockData, setStockData] = useState<{
    items: Array<{ bahanId: string; nama: string; satuan: string; hargaBeliTerakhir: number; saldoQty: string; stokMinimum: string }>;
  } | null>(null);
  const [catalogData, setCatalogData] = useState<{
    categories: Array<{ id: string; nama: string }>;
    services: Array<{ id: string; kategoriId: string; nama: string; satuan: string; isActive: boolean }>;
    discounts: Array<{ id: string; nama: string; jenis: string; nilai: string; isCombinable: boolean; isActive: boolean }>;
  } | null>(null);
  const [staffList, setStaffList] = useState<Array<{ id: string; nama: string; noHp: string; isActive: boolean }>>([]);
  const [shiftList, setShiftList] = useState<
    Array<{ id: string; outletId: string; nama: string; jamMulai: string; jamSelesai: string; isActive: boolean }>
  >([]);
  const [approvals, setApprovals] = useState<
    Array<{ id: string; tipe: string; alasan: string; status: string; createdAt: string }>
  >([]);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; action: string; entity: string; actorType: string; createdAt: string }>
  >([]);
  const [devicesData, setDevicesData] = useState<{
    devices: Array<{ id: string; outletId: string; deviceId: string; namaPerangkat: string; tipe: string; isActive: boolean }>;
  } | null>(null);

  // Form states
  const [expKategori, setExpKategori] = useState('Listrik & Air');
  const [expJumlah, setExpJumlah] = useState('');
  const [expKet, setExpKet] = useState('');

  const [matNama, setMatNama] = useState('');
  const [matSatuan, setMatSatuan] = useState('Liter');
  const [matHarga, setMatHarga] = useState('25000');
  const [matStokAwal, setMatStokAwal] = useState('10');

  const [srvKatId, setSrvKatId] = useState('');
  const [srvNama, setSrvNama] = useState('');
  const [srvSatuan, setSrvSatuan] = useState<'KG' | 'PCS' | 'PASANG' | 'M2'>('PCS');
  const [srvHarga, setSrvHarga] = useState('15000');

  const [discNama, setDiscNama] = useState('');
  const [discJenis, setDiscJenis] = useState<'PERCENT' | 'FIXED'>('PERCENT');
  const [discNilai, setDiscNilai] = useState('10');
  const [discCombinable, setDiscCombinable] = useState(true);

  const [staffNama, setStaffNama] = useState('');
  const [staffHp, setStaffHp] = useState('');
  const [editStaffId, setEditStaffId] = useState<string | null>(null);
  const [editStaffNama, setEditStaffNama] = useState('');
  const [editStaffHp, setEditStaffHp] = useState('');

  const [shiftNama, setShiftNama] = useState('');
  const [shiftMulai, setShiftMulai] = useState('08:00');
  const [shiftSelesai, setShiftSelesai] = useState('16:00');

  const [devId, setDevId] = useState('');
  const [devNama, setDevNama] = useState('');
  const [devTipe, setDevTipe] = useState<'TABLET' | 'MOBILE'>('MOBILE');
  const [apkUrl, setApkUrl] = useState(
    () =>
      (import.meta.env.VITE_APK_DOWNLOAD_URL as string | undefined) ??
      localStorage.getItem('lk_apk_url') ??
      '/api/v1/app/download-apk',
  );
  const [apkUrlDraft, setApkUrlDraft] = useState(apkUrl);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  async function loadModuleData(nav: NavKey, outletId: string) {
    setLoading(true);
    setErrorMsg('');
    try {
      const q = outletId ? `?outletId=${outletId}` : '';
      if (outlets.length === 0) {
        const dash = await apiFetch<DashboardData>(`/owner/dashboard${q}`);
        setOutlets(dash.outlets);
        setDashboard(dash);
      }
      if (nav === 'dashboard' || nav === 'operations') {
        const dash = await apiFetch<DashboardData>(`/owner/dashboard${q}`);
        setOutlets(dash.outlets);
        setDashboard(dash);
      } else if (nav === 'finance') {
        setProfitLoss(await apiFetch(`/owner/reports/profit-loss${q}`));
      } else if (nav === 'stock') {
        setStockData(await apiFetch(`/owner/stock${q}`));
      } else if (nav === 'catalog') {
        const cat = await apiFetch<NonNullable<typeof catalogData>>('/owner/catalog/full');
        setCatalogData(cat);
        if (!srvKatId && cat.categories[0]) setSrvKatId(cat.categories[0].id);
      } else if (nav === 'team') {
        const [st, sh] = await Promise.all([
          apiFetch<typeof staffList>('/owner/staff'),
          apiFetch<typeof shiftList>('/owner/shifts'),
        ]);
        setStaffList(st);
        setShiftList(sh);
      } else if (nav === 'approvals') {
        const [ap, au] = await Promise.all([
          apiFetch<typeof approvals>('/owner/approvals'),
          apiFetch<typeof auditLogs>('/owner/audit-logs'),
        ]);
        setApprovals(ap);
        setAuditLogs(au);
      } else if (nav === 'devices') {
        setDevicesData(await apiFetch('/owner/devices'));
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authed) {
      void loadModuleData(activeNav, selectedOutletId);
    }
  }, [authed, activeNav, selectedOutletId]);

  async function runAction(fn: () => Promise<void>, successText: string) {
    setErrorMsg('');
    setActionMsg('');
    try {
      await fn();
      setActionMsg(successText);
      await loadModuleData(activeNav, selectedOutletId);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Aksi gagal diproses.');
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    try {
      const data = await apiFetch<{ accessToken: string; refreshToken: string }>('/auth/owner/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setStoredTokens(data.accessToken, data.refreshToken);
      setAuthed(true);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login gagal.');
    } finally {
      setLoggingIn(false);
    }
  }

  if (!authed) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
          <h1 className="text-2xl font-bold tracking-tight">{BRAND_CONFIG.name}</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Pusat Kontrol Owner (3 Outlet)</p>
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-1">Email Owner</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-1">Kata Sandi</label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              />
            </div>
            {loginError && <p role="alert" className="text-sm text-[var(--status-danger)]">{loginError}</p>}
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white"
            >
              {loggingIn ? 'Memproses...' : 'Masuk ke Panel Owner'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  const targetOutletForCreate = selectedOutletId || outlets[0]?.id || '';

  return (
    <div className="min-h-screen flex">
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-60 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition-transform md:static md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-2 pb-4 border-b border-[var(--border-hairline)]">
          <div className="text-lg font-bold tracking-tight">{BRAND_CONFIG.name}</div>
          <div className="text-xs text-[var(--text-secondary)]">Owner Web Base</div>
        </div>
        <nav aria-label="Menu Owner" className="mt-4 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setActiveNav(item.key);
                setActionMsg('');
                setMobileMenuOpen(false);
              }}
              className={`w-full text-left rounded-lg px-3 py-2 text-sm font-medium ${
                activeNav === item.key
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-sm"
            >
              Menu
            </button>
            <label htmlFor="outlet-filter" className="text-sm font-medium text-[var(--text-secondary)]">Outlet:</label>
            <select
              id="outlet-filter"
              value={selectedOutletId}
              onChange={(e) => setSelectedOutletId(e.target.value)}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm"
            >
              <option value="">Semua Outlet (3 Cabang)</option>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>{o.nama}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-sm font-medium"
            >
              {dark ? 'Mode Terang' : 'Mode Gelap'}
            </button>
            <button
              type="button"
              onClick={() => {
                clearStoredTokens();
                setAuthed(false);
              }}
              className="rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-sm text-[var(--status-danger)]"
            >
              Keluar
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 space-y-6">
          {actionMsg && (
            <div className="rounded-xl border border-[var(--status-success)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--status-success)]">
              {actionMsg}
            </div>
          )}

          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-24 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] animate-pulse" />
              ))}
            </div>
          )}

          {!loading && errorMsg && (
            <div role="alert" className="rounded-xl border border-[var(--status-danger)] bg-[var(--bg-surface)] p-4 flex items-center justify-between">
              <span className="text-sm text-[var(--status-danger)]">{errorMsg}</span>
              <button
                type="button"
                onClick={() => void loadModuleData(activeNav, selectedOutletId)}
                className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-sm text-white"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {/* DASHBOARD & OPERASIONAL */}
          {!loading && (activeNav === 'dashboard' || activeNav === 'operations') && dashboard && (
            <>
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <div className="text-xs text-[var(--text-secondary)]">Omzet Periode Ini</div>
                  <div className="mt-1 text-2xl font-bold font-mono-data">{formatIDR(dashboard.metrics.omzetHariIni)}</div>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <div className="text-xs text-[var(--text-secondary)]">Order Masuk</div>
                  <div className="mt-1 text-2xl font-bold font-mono-data">{dashboard.metrics.orderMasuk}</div>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <div className="text-xs text-[var(--text-secondary)]">Order Terlambat</div>
                  <div className="mt-1 text-2xl font-bold font-mono-data text-[var(--status-danger)]">{dashboard.metrics.terlambat}</div>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <div className="text-xs text-[var(--text-secondary)]">Belum Diambil (1x24 Jam)</div>
                  <div className="mt-1 text-2xl font-bold font-mono-data text-[var(--status-warning)]">{dashboard.metrics.belumDiambil}</div>
                </div>
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                  <h2 className="text-base font-semibold mb-4">Order Aktif Terbaru</h2>
                  {dashboard.recentOrders.length === 0 ? (
                    <p className="text-sm text-[var(--text-secondary)] py-6 text-center">Belum ada order tercatat pada pilihan outlet ini.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                            <th className="py-2 pr-3">Kode Order</th>
                            <th className="py-2 pr-3">Tahap</th>
                            <th className="py-2 pr-3">Bayar</th>
                            <th className="py-2 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dashboard.recentOrders.map((ord) => (
                            <tr key={ord.id} className="border-b border-[var(--border-hairline)] last:border-0">
                              <td className="py-2.5 pr-3 font-mono-data font-medium">{ord.orderCode}</td>
                              <td className="py-2.5 pr-3">{ord.statusPengerjaan}</td>
                              <td className="py-2.5 pr-3">{ord.statusBayar}</td>
                              <td className="py-2.5 text-right font-mono-data">{formatIDR(ord.totalAkhir)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
                  <h2 className="text-base font-semibold">Peringatan Operasional</h2>
                  <div className="text-sm flex justify-between border-b border-[var(--border-hairline)] pb-2">
                    <span>Persetujuan Tertunda</span>
                    <span className="font-mono-data font-semibold">{dashboard.alerts.pendingApprovalsCount}</span>
                  </div>
                  <div className="text-sm flex justify-between border-b border-[var(--border-hairline)] pb-2">
                    <span>Selisih Kas Shift</span>
                    <span className="font-mono-data font-semibold text-[var(--status-warning)]">{dashboard.alerts.shiftVariances.length}</span>
                  </div>
                  <div className="text-sm flex justify-between">
                    <span>Selisih Stock Opname</span>
                    <span className="font-mono-data font-semibold text-[var(--status-warning)]">{dashboard.alerts.opnameVariances.length}</span>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* KEUANGAN & LABA RUGI */}
          {!loading && activeNav === 'finance' && profitLoss && (
            <div className="space-y-6">
              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="text-lg font-semibold">Laporan Laba Rugi Sederhana</h2>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="p-4 rounded-lg border border-[var(--border-hairline)]">
                    <div className="text-xs text-[var(--text-secondary)]">Pendapatan</div>
                    <div className="mt-1 text-lg font-bold font-mono-data">{formatIDR(profitLoss.pendapatan)}</div>
                  </div>
                  <div className="p-4 rounded-lg border border-[var(--border-hairline)]">
                    <div className="text-xs text-[var(--text-secondary)]">HPP Pemakaian Bahan</div>
                    <div className="mt-1 text-lg font-bold font-mono-data">{formatIDR(profitLoss.hppPemakaianAktual)}</div>
                  </div>
                  <div className="p-4 rounded-lg border border-[var(--border-hairline)]">
                    <div className="text-xs text-[var(--text-secondary)]">Pengeluaran Operasional</div>
                    <div className="mt-1 text-lg font-bold font-mono-data">{formatIDR(profitLoss.pengeluaranOperasional)}</div>
                  </div>
                  <div className="p-4 rounded-lg border border-[var(--border-hairline)]">
                    <div className="text-xs text-[var(--text-secondary)]">Laba Bersih</div>
                    <div className="mt-1 text-lg font-bold font-mono-data text-[var(--status-success)]">{formatIDR(profitLoss.labaBersih)}</div>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h3 className="text-base font-semibold">Catat Pengeluaran Operasional</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAction(
                      async () => {
                        await apiFetch('/owner/expenses', {
                          method: 'POST',
                          body: JSON.stringify({
                            outletId: targetOutletForCreate,
                            kategori: expKategori,
                            jumlah: Number(expJumlah),
                            keterangan: expKet,
                          }),
                        });
                        setExpJumlah('');
                        setExpKet('');
                      },
                      'Pengeluaran operasional berhasil dicatat.',
                    );
                  }}
                  className="grid grid-cols-1 md:grid-cols-4 gap-3"
                >
                  <input
                    placeholder="Kategori (Listrik, Air, Sewa)"
                    value={expKategori}
                    onChange={(e) => setExpKategori(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Jumlah (Rp)"
                    value={expJumlah}
                    onChange={(e) => setExpJumlah(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Keterangan"
                    value={expKet}
                    onChange={(e) => setExpKet(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <button type="submit" className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white">
                    + Catat Pengeluaran
                  </button>
                </form>

                {profitLoss.expenses.length > 0 && (
                  <table className="w-full text-sm mt-4">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                        <th className="py-2">Kategori</th>
                        <th className="py-2">Keterangan</th>
                        <th className="py-2 text-right">Jumlah</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profitLoss.expenses.map((ex) => (
                        <tr key={ex.id} className="border-b border-[var(--border-hairline)] last:border-0">
                          <td className="py-2 font-medium">{ex.kategori}</td>
                          <td className="py-2 text-[var(--text-secondary)]">{ex.keterangan}</td>
                          <td className="py-2 text-right font-mono-data">{formatIDR(ex.jumlah)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </div>
          )}

          {/* STOK & OPNAME */}
          {!loading && activeNav === 'stock' && stockData && (
            <div className="space-y-6">
              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="text-lg font-semibold">Tambah Bahan Baku Baru (Berlaku di 3 Outlet)</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAction(
                      async () => {
                        await apiFetch('/owner/stock/materials', {
                          method: 'POST',
                          body: JSON.stringify({
                            nama: matNama,
                            satuan: matSatuan,
                            hargaBeliTerakhir: Number(matHarga),
                            stokAwal: Number(matStokAwal),
                            stokMinimum: 5,
                          }),
                        });
                        setMatNama('');
                      },
                      'Bahan baku baru berhasil ditambahkan ke 3 outlet.',
                    );
                  }}
                  className="grid grid-cols-1 md:grid-cols-5 gap-3"
                >
                  <input
                    placeholder="Nama Bahan (mis. Plastik 40cm)"
                    value={matNama}
                    onChange={(e) => setMatNama(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Satuan (Liter/Pcs/Kg)"
                    value={matSatuan}
                    onChange={(e) => setMatSatuan(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Harga Beli (Rp)"
                    value={matHarga}
                    onChange={(e) => setMatHarga(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Stok Awal"
                    value={matStokAwal}
                    onChange={(e) => setMatStokAwal(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <button type="submit" className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white">
                    + Tambah Bahan
                  </button>
                </form>
              </section>

              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                <h2 className="text-lg font-semibold mb-4">Saldo Stok Bahan Outlet</h2>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                      <th className="py-2">Nama Bahan</th>
                      <th className="py-2">Saldo</th>
                      <th className="py-2">Min</th>
                      <th className="py-2 text-right">Harga Beli</th>
                      <th className="py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockData.items.map((it) => (
                      <tr key={it.bahanId} className="border-b border-[var(--border-hairline)] last:border-0">
                        <td className="py-2.5 font-medium">{it.nama}</td>
                        <td className="py-2.5 font-mono-data">{it.saldoQty} {it.satuan}</td>
                        <td className="py-2.5 font-mono-data">{it.stokMinimum}</td>
                        <td className="py-2.5 text-right font-mono-data">{formatIDR(it.hargaBeliTerakhir)}</td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(
                                () => apiFetch(`/owner/stock/materials/${it.bahanId}`, { method: 'DELETE' }),
                                `Bahan ${it.nama} dinonaktifkan.`,
                              )
                            }
                            className="text-xs text-[var(--status-danger)] hover:underline"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>
          )}

          {/* KATALOG & DISKON */}
          {!loading && activeNav === 'catalog' && catalogData && (
            <div className="space-y-6">
              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="text-lg font-semibold">Tambah Layanan Baru</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAction(
                      async () => {
                        await apiFetch('/owner/catalog/services', {
                          method: 'POST',
                          body: JSON.stringify({
                            kategoriId: srvKatId,
                            nama: srvNama,
                            satuan: srvSatuan,
                            hargaReguler: Number(srvHarga),
                          }),
                        });
                        setSrvNama('');
                      },
                      'Layanan baru berhasil ditambahkan.',
                    );
                  }}
                  className="grid grid-cols-1 md:grid-cols-5 gap-3"
                >
                  <select
                    value={srvKatId}
                    onChange={(e) => setSrvKatId(e.target.value)}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  >
                    {catalogData.categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.nama}</option>
                    ))}
                  </select>
                  <input
                    placeholder="Nama Layanan"
                    value={srvNama}
                    onChange={(e) => setSrvNama(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <select
                    value={srvSatuan}
                    onChange={(e) => setSrvSatuan(e.target.value as 'KG' | 'PCS' | 'PASANG' | 'M2')}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  >
                    <option value="KG">KG</option>
                    <option value="PCS">PCS</option>
                    <option value="PASANG">PASANG</option>
                    <option value="M2">M2</option>
                  </select>
                  <input
                    type="number"
                    placeholder="Harga Reguler (Rp)"
                    value={srvHarga}
                    onChange={(e) => setSrvHarga(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <button type="submit" className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white">
                    + Tambah Layanan
                  </button>
                </form>

                <div className="overflow-x-auto mt-4">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                        <th className="py-2">Nama Layanan</th>
                        <th className="py-2">Satuan</th>
                        <th className="py-2">Status</th>
                        <th className="py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {catalogData.services.map((s) => (
                        <tr key={s.id} className="border-b border-[var(--border-hairline)] last:border-0">
                          <td className="py-2 font-medium">{s.nama}</td>
                          <td className="py-2 font-mono-data">{s.satuan}</td>
                          <td className="py-2">{s.isActive ? 'Aktif' : 'Nonaktif'}</td>
                          <td className="py-2 text-right space-x-3">
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  () =>
                                    apiFetch(`/owner/catalog/services/${s.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ isActive: !s.isActive }),
                                    }),
                                  `Status layanan ${s.nama} diperbarui.`,
                                )
                              }
                              className="text-xs text-[var(--accent-primary)] hover:underline"
                            >
                              {s.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="text-lg font-semibold">Diskon Preset Owner</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAction(
                      async () => {
                        await apiFetch('/owner/discounts', {
                          method: 'POST',
                          body: JSON.stringify({
                            nama: discNama,
                            jenis: discJenis,
                            nilai: Number(discNilai),
                            cakupan: 'ALL',
                            outletIds: [],
                            tanggalMulai: '2026-01-01',
                            tanggalSelesai: '2027-12-31',
                            isCombinable: discCombinable,
                          }),
                        });
                        setDiscNama('');
                      },
                      'Diskon preset berhasil ditambahkan.',
                    );
                  }}
                  className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center"
                >
                  <input
                    placeholder="Nama Diskon"
                    value={discNama}
                    onChange={(e) => setDiscNama(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <select
                    value={discJenis}
                    onChange={(e) => setDiscJenis(e.target.value as 'PERCENT' | 'FIXED')}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  >
                    <option value="PERCENT">Persen (%)</option>
                    <option value="FIXED">Nominal (Rp)</option>
                  </select>
                  <input
                    type="number"
                    placeholder="Nilai"
                    value={discNilai}
                    onChange={(e) => setDiscNilai(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={discCombinable}
                      onChange={(e) => setDiscCombinable(e.target.checked)}
                    />
                    Bisa digabung
                  </label>
                  <button type="submit" className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white">
                    + Tambah Diskon
                  </button>
                </form>

                <div className="space-y-2 mt-4">
                  {catalogData.discounts.map((d) => (
                    <div key={d.id} className="rounded-lg border border-[var(--border-hairline)] p-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-medium">
                          {d.nama} {!d.isActive && <span className="text-xs text-[var(--status-danger)]">(Nonaktif)</span>}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)]">
                          {d.isCombinable ? 'Bisa digabung' : 'Tidak bisa digabung'}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-mono-data font-semibold">
                          {d.jenis === 'PERCENT' ? `${d.nilai}%` : formatIDR(Number(d.nilai))}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(
                              () =>
                                apiFetch(`/owner/discounts/${d.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ isActive: !d.isActive }),
                                }),
                              `Diskon ${d.nama} diperbarui.`,
                            )
                          }
                          className="text-xs text-[var(--accent-primary)] hover:underline"
                        >
                          {d.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TIM & SHIFT */}
          {!loading && activeNav === 'team' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="text-lg font-semibold">Kelola Daftar Nama Pegawai</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAction(
                      async () => {
                        await apiFetch('/owner/staff', {
                          method: 'POST',
                          body: JSON.stringify({ nama: staffNama, noHp: staffHp }),
                        });
                        setStaffNama('');
                        setStaffHp('');
                      },
                      'Pegawai baru berhasil ditambahkan.',
                    );
                  }}
                  className="grid grid-cols-1 md:grid-cols-3 gap-3"
                >
                  <input
                    placeholder="Nama Pegawai"
                    value={staffNama}
                    onChange={(e) => setStaffNama(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="No. HP (mis. 0812...)"
                    value={staffHp}
                    onChange={(e) => setStaffHp(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <button type="submit" className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white">
                    + Tambah Pegawai
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
                  {staffList.map((s) => (
                    <div key={s.id} className="rounded-lg border border-[var(--border-hairline)] p-3 space-y-2">
                      {editStaffId === s.id ? (
                        <div className="space-y-2">
                          <input
                            value={editStaffNama}
                            onChange={(e) => setEditStaffNama(e.target.value)}
                            className="w-full rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-sm"
                          />
                          <input
                            value={editStaffHp}
                            onChange={(e) => setEditStaffHp(e.target.value)}
                            className="w-full rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-sm"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(async () => {
                                  await apiFetch(`/owner/staff/${s.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ nama: editStaffNama, noHp: editStaffHp }),
                                  });
                                  setEditStaffId(null);
                                }, 'Data pegawai diperbarui.')
                              }
                              className="text-xs text-[var(--accent-primary)] font-semibold"
                            >
                              Simpan
                            </button>
                            <button type="button" onClick={() => setEditStaffId(null)} className="text-xs text-[var(--text-secondary)]">
                              Batal
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex justify-between items-start">
                            <div>
                              <div className="font-medium">
                                {s.nama} {!s.isActive && <span className="text-xs text-[var(--status-danger)]">(Nonaktif)</span>}
                              </div>
                              <div className="text-xs font-mono-data text-[var(--text-secondary)]">{s.noHp}</div>
                            </div>
                          </div>
                          <div className="flex gap-3 text-xs pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditStaffId(s.id);
                                setEditStaffNama(s.nama);
                                setEditStaffHp(s.noHp);
                              }}
                              className="text-[var(--accent-primary)] hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  () =>
                                    apiFetch(`/owner/staff/${s.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ isActive: !s.isActive }),
                                    }),
                                  `Status ${s.nama} diubah.`,
                                )
                              }
                              className="text-[var(--status-danger)] hover:underline"
                            >
                              {s.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="text-lg font-semibold">Pengaturan Shift Fleksibel</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAction(
                      async () => {
                        await apiFetch('/owner/shifts', {
                          method: 'POST',
                          body: JSON.stringify({
                            outletId: targetOutletForCreate,
                            nama: shiftNama,
                            jamMulai: shiftMulai,
                            jamSelesai: shiftSelesai,
                            lintasHari: shiftSelesai < shiftMulai,
                          }),
                        });
                        setShiftNama('');
                      },
                      'Shift baru berhasil ditambahkan.',
                    );
                  }}
                  className="grid grid-cols-1 md:grid-cols-4 gap-3"
                >
                  <input
                    placeholder="Nama Shift (mis. Shift 3)"
                    value={shiftNama}
                    onChange={(e) => setShiftNama(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <input
                    type="time"
                    value={shiftMulai}
                    onChange={(e) => setShiftMulai(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <input
                    type="time"
                    value={shiftSelesai}
                    onChange={(e) => setShiftSelesai(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <button type="submit" className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white">
                    + Tambah Shift
                  </button>
                </form>

                <div className="space-y-2 mt-4">
                  {shiftList.map((sh) => (
                    <div key={sh.id} className="rounded-lg border border-[var(--border-hairline)] p-3 flex justify-between items-center text-sm">
                      <div>
                        <span className="font-medium">{sh.nama}</span>{' '}
                        <span className="font-mono-data text-[var(--text-secondary)]">({sh.jamMulai} - {sh.jamSelesai})</span>
                        {!sh.isActive && <span className="ml-2 text-xs text-[var(--status-danger)]">Nonaktif</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            () =>
                              apiFetch(`/owner/shifts/${sh.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ isActive: !sh.isActive }),
                              }),
                            'Status shift diperbarui.',
                          )
                        }
                        className="text-xs text-[var(--accent-primary)] hover:underline"
                      >
                        {sh.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* PERSETUJUAN & AUDIT */}
          {!loading && activeNav === 'approvals' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                <h2 className="text-lg font-semibold mb-4">Pusat Persetujuan Owner</h2>
                {approvals.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)]">Belum ada pengajuan persetujuan.</p>
                ) : (
                  <ul className="space-y-3">
                    {approvals.map((a) => (
                      <li key={a.id} className="rounded-lg border border-[var(--border-hairline)] p-4 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-semibold">{a.tipe}</div>
                          <div className="text-sm text-[var(--text-secondary)]">{a.alasan}</div>
                        </div>
                        {a.status === 'PENDING' ? (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  () =>
                                    apiFetch(`/owner/approvals/${a.id}/decide`, {
                                      method: 'POST',
                                      body: JSON.stringify({ decision: 'APPROVED' }),
                                    }),
                                  'Pengajuan disetujui.',
                                )
                              }
                              className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  () =>
                                    apiFetch(`/owner/approvals/${a.id}/decide`, {
                                      method: 'POST',
                                      body: JSON.stringify({ decision: 'REJECTED' }),
                                    }),
                                  'Pengajuan ditolak.',
                                )
                              }
                              className="rounded-lg bg-[var(--status-danger)] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Tolak
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-mono-data font-medium">{a.status}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                <h2 className="text-lg font-semibold mb-4">Jejak Audit Terbaru</h2>
                {auditLogs.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)]">Belum ada catatan audit.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                          <th className="py-2">Aksi</th>
                          <th className="py-2">Entitas</th>
                          <th className="py-2">Aktor</th>
                          <th className="py-2">Waktu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.map((log) => (
                          <tr key={log.id} className="border-b border-[var(--border-hairline)] last:border-0">
                            <td className="py-2 font-mono-data">{log.action}</td>
                            <td className="py-2">{log.entity}</td>
                            <td className="py-2">{log.actorType}</td>
                            <td className="py-2 font-mono-data text-xs">{new Date(log.createdAt).toLocaleString('id-ID')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* PERANGKAT TERDAFTAR */}
          {!loading && activeNav === 'devices' && devicesData && (
            <div className="space-y-6">
              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold">Unduh Aplikasi Pegawai (Android APK)</h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Pasang APK ini di Tablet Kasir dan HP Produksi (6 perangkat outlet).
                    </p>
                  </div>
                  {apkUrl ? (
                    <a
                      href={apkUrl}
                      download="laundryku-pegawai.apk"
                      className="rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white"
                    >
                      Unduh APK Pegawai (.apk)
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="rounded-lg border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-secondary)] opacity-60"
                    >
                      Link APK Belum Diatur
                    </button>
                  )}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    localStorage.setItem('lk_apk_url', apkUrlDraft.trim());
                    setApkUrl(apkUrlDraft.trim());
                    setActionMsg('Link unduhan APK Pegawai berhasil disimpan.');
                  }}
                  className="flex flex-wrap gap-3"
                >
                  <input
                    type="url"
                    placeholder="Tempel link .apk dari EAS Build (https://expo.dev/artifacts/eas/...)"
                    value={apkUrlDraft}
                    onChange={(e) => setApkUrlDraft(e.target.value)}
                    required
                    className="flex-1 min-w-[260px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-sm font-medium hover:bg-[var(--bg-canvas)]"
                  >
                    Simpan Link APK
                  </button>
                </form>
              </section>

              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="text-lg font-semibold">Daftarkan Perangkat Baru</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAction(
                      async () => {
                        await apiFetch('/owner/devices', {
                          method: 'POST',
                          body: JSON.stringify({
                            outletId: targetOutletForCreate,
                            deviceId: devId,
                            namaPerangkat: devNama,
                            tipe: devTipe,
                          }),
                        });
                        setDevId('');
                        setDevNama('');
                      },
                      'Perangkat baru berhasil didaftarkan.',
                    );
                  }}
                  className="grid grid-cols-1 md:grid-cols-4 gap-3"
                >
                  <input
                    placeholder="Device ID (mis. ANDR-MOB-OUT1-003)"
                    value={devId}
                    onChange={(e) => setDevId(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Nama Perangkat"
                    value={devNama}
                    onChange={(e) => setDevNama(e.target.value)}
                    required
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                  <select
                    value={devTipe}
                    onChange={(e) => setDevTipe(e.target.value as 'TABLET' | 'MOBILE')}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  >
                    <option value="TABLET">TABLET</option>
                    <option value="MOBILE">MOBILE</option>
                  </select>
                  <button type="submit" className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white">
                    + Daftarkan Perangkat
                  </button>
                </form>
              </section>

              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="text-lg font-semibold">Perangkat Terdaftar (3 Outlet)</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                        <th className="py-2">Nama Perangkat</th>
                        <th className="py-2">Device ID</th>
                        <th className="py-2">Tipe</th>
                        <th className="py-2">Status</th>
                        <th className="py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {devicesData.devices.map((d) => (
                        <tr key={d.id} className="border-b border-[var(--border-hairline)] last:border-0">
                          <td className="py-2.5 font-medium">{d.namaPerangkat}</td>
                          <td className="py-2.5 font-mono-data">{d.deviceId}</td>
                          <td className="py-2.5">{d.tipe}</td>
                          <td className="py-2.5">{d.isActive ? 'Aktif' : 'Dicabut'}</td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  () =>
                                    apiFetch(`/owner/devices/${d.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ isActive: !d.isActive }),
                                    }),
                                  `Akses perangkat ${d.namaPerangkat} diperbarui.`,
                                )
                              }
                              className={`text-xs hover:underline ${
                                d.isActive ? 'text-[var(--status-danger)]' : 'text-[var(--accent-primary)]'
                              }`}
                            >
                              {d.isActive ? 'Cabut Akses' : 'Aktifkan'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
