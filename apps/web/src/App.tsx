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

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [profitLoss, setProfitLoss] = useState<{
    pendapatan: number;
    hppPemakaianAktual: number;
    pengeluaranOperasional: number;
    labaBersih: number;
  } | null>(null);
  const [devicesData, setDevicesData] = useState<{
    devices: Array<{ id: string; outletId: string; deviceId: string; namaPerangkat: string; tipe: string; isActive: boolean }>;
    accounts: Array<{ id: string; outletId: string; username: string; tokenVersion: number }>;
  } | null>(null);
  const [approvals, setApprovals] = useState<
    Array<{ id: string; tipe: string; alasan: string; status: string; createdAt: string }>
  >([]);
  const [staffList, setStaffList] = useState<Array<{ id: string; nama: string; noHp: string; isActive: boolean }>>([]);
  const [discounts, setDiscounts] = useState<
    Array<{ id: string; nama: string; jenis: string; nilai: string; isCombinable: boolean; isActive: boolean }>
  >([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  async function loadModuleData(nav: NavKey, outletId: string) {
    setLoading(true);
    setErrorMsg('');
    try {
      const q = outletId ? `?outletId=${outletId}` : '';
      if (nav === 'dashboard' || nav === 'operations') {
        setDashboard(await apiFetch<DashboardData>(`/owner/dashboard${q}`));
      } else if (nav === 'finance') {
        setProfitLoss(await apiFetch(`/owner/reports/profit-loss${q}`));
      } else if (nav === 'devices') {
        setDevicesData(await apiFetch('/owner/devices'));
      } else if (nav === 'approvals') {
        setApprovals(await apiFetch('/owner/approvals'));
      } else if (nav === 'team') {
        setStaffList(await apiFetch('/owner/staff'));
      } else if (nav === 'catalog') {
        setDiscounts(await apiFetch('/owner/discounts'));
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
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Pusat Kontrol Owner (3 Outlet)
          </p>
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-1">
                Email Owner
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-1">
                Kata Sandi
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
              />
            </div>
            {loginError && (
              <p role="alert" className="text-sm text-[var(--status-danger)]">
                {loginError}
              </p>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              {loggingIn ? 'Memproses...' : 'Masuk ke Panel Owner'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* Sidebar Desktop */}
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
          {NAV_ITEMS.map((item) => {
            const active = activeNav === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveNav(item.key);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left rounded-lg px-3 py-2 text-sm font-medium ${
                  active
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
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
            <label htmlFor="outlet-filter" className="text-sm font-medium text-[var(--text-secondary)]">
              Outlet:
            </label>
            <select
              id="outlet-filter"
              value={selectedOutletId}
              onChange={(e) => setSelectedOutletId(e.target.value)}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm"
            >
              <option value="">Semua Outlet (3 Cabang)</option>
              {dashboard?.outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nama}
                </option>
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
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4" aria-label="Memuat data">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-24 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] animate-pulse"
                />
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

          {!loading && !errorMsg && (activeNav === 'dashboard' || activeNav === 'operations') && dashboard && (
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
                  <div className="mt-1 text-2xl font-bold font-mono-data text-[var(--status-danger)]">
                    {dashboard.metrics.terlambat}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <div className="text-xs text-[var(--text-secondary)]">Belum Diambil (1x24 Jam)</div>
                  <div className="mt-1 text-2xl font-bold font-mono-data text-[var(--status-warning)]">
                    {dashboard.metrics.belumDiambil}
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                  <h2 className="text-base font-semibold mb-4">Order Aktif Terbaru</h2>
                  {dashboard.recentOrders.length === 0 ? (
                    <p className="text-sm text-[var(--text-secondary)] py-6 text-center">
                      Belum ada order tercatat pada pilihan outlet ini.
                    </p>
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
                    <span className="font-mono-data font-semibold text-[var(--status-warning)]">
                      {dashboard.alerts.shiftVariances.length}
                    </span>
                  </div>
                  <div className="text-sm flex justify-between">
                    <span>Selisih Stock Opname</span>
                    <span className="font-mono-data font-semibold text-[var(--status-warning)]">
                      {dashboard.alerts.opnameVariances.length}
                    </span>
                  </div>
                </div>
              </section>
            </>
          )}

          {!loading && !errorMsg && activeNav === 'finance' && profitLoss && (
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
                  <div className="mt-1 text-lg font-bold font-mono-data text-[var(--status-success)]">
                    {formatIDR(profitLoss.labaBersih)}
                  </div>
                </div>
              </div>
            </section>
          )}

          {!loading && !errorMsg && activeNav === 'devices' && devicesData && (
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
                    </tr>
                  </thead>
                  <tbody>
                    {devicesData.devices.map((d) => (
                      <tr key={d.id} className="border-b border-[var(--border-hairline)] last:border-0">
                        <td className="py-2.5 font-medium">{d.namaPerangkat}</td>
                        <td className="py-2.5 font-mono-data">{d.deviceId}</td>
                        <td className="py-2.5">{d.tipe}</td>
                        <td className="py-2.5">{d.isActive ? 'Aktif' : 'Dicabut'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {!loading && !errorMsg && activeNav === 'approvals' && (
            <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h2 className="text-lg font-semibold mb-4">Pusat Persetujuan Owner</h2>
              {approvals.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">Belum ada pengajuan persetujuan.</p>
              ) : (
                <ul className="space-y-3">
                  {approvals.map((a) => (
                    <li key={a.id} className="rounded-lg border border-[var(--border-hairline)] p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold">{a.tipe}</div>
                        <div className="text-sm text-[var(--text-secondary)]">{a.alasan}</div>
                      </div>
                      <span className="text-xs font-mono-data font-medium">{a.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {!loading && !errorMsg && activeNav === 'team' && (
            <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h2 className="text-lg font-semibold mb-4">Daftar Nama Pegawai</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {staffList.map((s) => (
                  <div key={s.id} className="rounded-lg border border-[var(--border-hairline)] p-3">
                    <div className="font-medium">{s.nama}</div>
                    <div className="text-xs font-mono-data text-[var(--text-secondary)]">{s.noHp}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {!loading && !errorMsg && activeNav === 'catalog' && (
            <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h2 className="text-lg font-semibold mb-4">Diskon Preset Owner</h2>
              <div className="space-y-2">
                {discounts.map((d) => (
                  <div key={d.id} className="rounded-lg border border-[var(--border-hairline)] p-3 flex items-center justify-between">
                    <div>
                      <div className="font-medium">{d.nama}</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {d.isCombinable ? 'Bisa digabung' : 'Tidak bisa digabung'}
                      </div>
                    </div>
                    <div className="font-mono-data font-semibold">
                      {d.jenis === 'PERCENT' ? `${d.nilai}%` : formatIDR(Number(d.nilai))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {!loading && !errorMsg && activeNav === 'stock' && (
            <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h2 className="text-lg font-semibold">Stok Bahan & Stock Opname</h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Pilih outlet pada pemilih outlet di atas untuk memantau saldo bahan dan hasil stock opname tanpa toleransi.
              </p>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
