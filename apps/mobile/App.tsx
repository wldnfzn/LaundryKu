import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { BRAND_CONFIG, calculateOrderTotals } from '@laundryku/domain';
import { OnScreenNumpad } from './src/components/OnScreenNumpad';
import {
  enqueueMutation,
  flushRetryQueue,
  getRetryQueue,
  loadLocalDraft,
  saveLocalDraft,
} from './src/lib/draftQueue';
import { formatQrLabelText, formatReceiptText } from './src/lib/thermalFormatter';

type TabKey = 'kasir' | 'scan' | 'antrean' | 'stok';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'https://laundryku-pearl.vercel.app/api/v1';
const TOP_SAFE_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 28) + 10 : 12;

interface ShiftInfo {
  id: string;
  nama: string;
  jamMulai: string;
  jamSelesai: string;
}

interface PegawaiInfo {
  id: string;
  nama: string;
}

interface PosisiInfo {
  id: string;
  nama: string;
}

interface CatalogData {
  categories: Array<{ id: string; nama: string; minimumBeratKg: string }>;
  speeds: Array<{ id: string; nama: string; estimasiJam: number }>;
  services: Array<{ id: string; kategoriId: string; nama: string; satuan: string }>;
  basePrices: Array<{ layananId: string; kecepatanId: string; hargaDasar: number }>;
  outletPrices: Array<{ layananId: string; kecepatanId: string; hargaKhusus: number }>;
  discounts: Array<{ id: string; nama: string; jenis: 'PERCENT' | 'FIXED'; nilai: string; isCombinable: boolean }>;
}

interface QueueOrder {
  id: string;
  orderCode: string;
  qrPayload: string;
  statusPengerjaan: string;
  statusBayar: string;
  isBelumDiambil: boolean;
  totalAkhir: number;
  totalTerbayar: number;
  version: number;
}

export default function App() {
  const [deviceId] = useState('ANDR-TAB-OUT1-001');
  const [token, setToken] = useState<string | null>(null);
  const [outletName, setOutletName] = useState('Outlet 1 - Pusat');
  const [username, setUsername] = useState('out1_staff');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  // Shift & Team state from DB
  const [shiftOpen, setShiftOpen] = useState(false);
  const [shiftName, setShiftName] = useState('Belum Ada Shift');
  const [availableShifts, setAvailableShifts] = useState<ShiftInfo[]>([]);
  const [selectedShiftId, setSelectedShiftId] = useState('');
  const [positions, setPositions] = useState<PosisiInfo[]>([]);
  const [allPegawai, setAllPegawai] = useState<PegawaiInfo[]>([]);
  const [teamAssignments, setTeamAssignments] = useState<Record<string, string>>({});
  const [activeTeamNames, setActiveTeamNames] = useState<string>('-');
  const [primaryPegawaiId, setPrimaryPegawaiId] = useState<string>('');
  const [modalAwal, setModalAwal] = useState('300000');

  const [activeTab, setActiveTab] = useState<TabKey>('kasir');
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  // Catalog & Customer from DB
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [customers, setCustomers] = useState<Array<{ id: string; nama: string; noHp: string }>>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');

  // POS Draft State
  const [selectedCatId, setSelectedCatId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedSpeedId, setSelectedSpeedId] = useState('');
  const [weightKg, setWeightKg] = useState('3.0');
  const [totalPieces, setTotalPieces] = useState('12');
  const [activeNumpad, setActiveNumpad] = useState<'weight' | 'pieces'>('weight');
  const [selectedDiscounts, setSelectedDiscounts] = useState<string[]>([]);
  const [payMode, setPayMode] = useState<'LUNAS' | 'DP' | 'NANTI'>('LUNAS');
  const [payMethod, setPayMethod] = useState<'TUNAI' | 'TRANSFER' | 'QRIS'>('TUNAI');
  const [posMessage, setPosMessage] = useState('');
  const [lastPrintPreview, setLastPrintPreview] = useState('');

  // QR Scan & Dikemas Recount
  const [permission, requestPermission] = useCameraPermissions();
  const [qrInput, setQrInput] = useState('');
  const [scannedOrder, setScannedOrder] = useState<{
    id: string;
    orderCode: string;
    statusPengerjaan: string;
    version: number;
    nextStage: { kode: string; wajibHitungUlang: boolean } | null;
    items: Array<{ id: string; namaLayananSnapshot: string; jumlahItemTerima: number }>;
  } | null>(null);
  const [recountQty, setRecountQty] = useState('12');
  const [recountReason, setRecountReason] = useState('');
  const [scanStatusMsg, setScanStatusMsg] = useState('');

  // Queue & Stock from DB
  const [queueOrders, setQueueOrders] = useState<QueueOrder[]>([]);
  const [stockItems, setStockItems] = useState<
    Array<{ bahanId: string; nama: string; satuan: string; saldoQty: string; stokMinimum: string }>
  >([]);
  const [opnameInputs, setOpnameInputs] = useState<Record<string, string>>({});
  const [kasFisik, setKasFisik] = useState('300000');
  const [stokMsg, setStokMsg] = useState('');

  useEffect(() => {
    void (async () => {
      const draft = await loadLocalDraft<{ weightKg: string; totalPieces: string }>();
      if (draft) {
        setWeightKg(draft.weightKg);
        setTotalPieces(draft.totalPieces);
      }
      const q = await getRetryQueue();
      setPendingSyncCount(q.length);
    })();
  }, []);

  useEffect(() => {
    void saveLocalDraft({ weightKg, totalPieces });
  }, [weightKg, totalPieces]);

  async function apiCall<T>(
    path: string,
    method: 'GET' | 'POST' | 'PATCH',
    body?: unknown,
    idempotencyKey?: string,
    overrideToken?: string,
  ): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Device-Id': deviceId,
    };
    const authToken = overrideToken ?? token;
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (idempotencyKey) headers['X-Idempotency-Key'] = idempotencyKey;

    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = (await res.json()) as { success: boolean; data: T; error?: { message: string } };
    if (!res.ok || !json.success) {
      throw new Error(json.error?.message ?? 'Permintaan ke server gagal');
    }
    return json.data;
  }

  async function loadShiftAndInitialData(authToken?: string) {
    const shiftRes = await apiCall<{
      hasOpenShift: boolean;
      sesiShift?: { id: string; modalAwal: number };
      team?: Array<{ posisiId: string; posisiNama: string; pegawaiId: string; pegawaiNama: string }>;
      availableShifts?: ShiftInfo[];
      positions?: PosisiInfo[];
      allActivePegawai: PegawaiInfo[];
    }>('/outlet/shift/current', 'GET', undefined, undefined, authToken);

    setAllPegawai(shiftRes.allActivePegawai);
    if (shiftRes.hasOpenShift && shiftRes.team) {
      setShiftOpen(true);
      setShiftName('Shift Aktif');
      setActiveTeamNames(shiftRes.team.map((t) => `${t.posisiNama}: ${t.pegawaiNama}`).join(', '));
      setPrimaryPegawaiId(shiftRes.team[0]?.pegawaiId ?? shiftRes.allActivePegawai[0]?.id ?? '');
      await loadOperationalData(authToken);
    } else {
      setShiftOpen(false);
      setAvailableShifts(shiftRes.availableShifts ?? []);
      setSelectedShiftId(shiftRes.availableShifts?.[0]?.id ?? '');
      setPositions(shiftRes.positions ?? []);
      const defaultMap: Record<string, string> = {};
      (shiftRes.positions ?? []).forEach((pos, idx) => {
        const peg = shiftRes.allActivePegawai[idx % Math.max(1, shiftRes.allActivePegawai.length)];
        if (peg) defaultMap[pos.id] = peg.id;
      });
      setTeamAssignments(defaultMap);
    }
  }

  async function loadOperationalData(authToken?: string) {
    const [catData, custData, qData, sData] = await Promise.all([
      apiCall<CatalogData>('/outlet/catalog', 'GET', undefined, undefined, authToken),
      apiCall<Array<{ id: string; nama: string; noHp: string }>>('/outlet/customers', 'GET', undefined, undefined, authToken),
      apiCall<QueueOrder[]>('/outlet/orders/queue', 'GET', undefined, undefined, authToken),
      apiCall<Array<{ bahanId: string; nama: string; satuan: string; saldoQty: string; stokMinimum: string }>>(
        '/outlet/stock',
        'GET',
        undefined,
        undefined,
        authToken,
      ),
    ]);
    setCatalog(catData);
    if (catData.categories[0]) {
      setSelectedCatId(catData.categories[0].id);
      const firstSrv = catData.services.find((s) => s.kategoriId === catData.categories[0].id);
      if (firstSrv) setSelectedServiceId(firstSrv.id);
    }
    if (catData.speeds[0]) setSelectedSpeedId(catData.speeds[0].id);
    setCustomers(custData);
    if (custData[0]) setSelectedCustomerId(custData[0].id);
    setQueueOrders(qData);
    setStockItems(sData);
    const opInit: Record<string, string> = {};
    sData.forEach((s) => {
      opInit[s.bahanId] = s.saldoQty;
    });
    setOpnameInputs(opInit);
  }

  async function handleOutletLogin() {
    setLoading(true);
    setAuthError('');
    try {
      const data = await apiCall<{ accessToken: string; outlet: { nama: string } }>('/auth/outlet/login', 'POST', {
        username,
        password,
        deviceId,
      });
      setToken(data.accessToken);
      setOutletName(data.outlet.nama);
      await loadShiftAndInitialData(data.accessToken);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Login gagal');
    } finally {
      setLoading(false);
    }
  }

  async function handleOpenShift() {
    if (!selectedShiftId) return;
    setLoading(true);
    setAuthError('');
    try {
      const tim = Object.entries(teamAssignments).map(([posisiId, pegawaiId]) => ({
        posisiId,
        pegawaiId,
      }));
      await apiCall('/outlet/shift/open', 'POST', {
        shiftId: selectedShiftId,
        tanggalOperasi: new Date().toISOString().slice(0, 10),
        modalAwal: Number(modalAwal) || 0,
        tim,
      });
      const chosen = availableShifts.find((s) => s.id === selectedShiftId);
      setShiftName(chosen ? `${chosen.nama} (${chosen.jamMulai.slice(0, 5)}-${chosen.jamSelesai.slice(0, 5)})` : 'Shift Aktif');
      await loadShiftAndInitialData();
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Gagal membuka shift');
    } finally {
      setLoading(false);
    }
  }

  async function handleAddCustomer() {
    if (!newCustName.trim() || !newCustPhone.trim()) return;
    try {
      const created = await apiCall<{ id: string; nama: string; noHp: string }>('/outlet/customers', 'POST', {
        nama: newCustName.trim(),
        noHp: newCustPhone.trim(),
      });
      setCustomers((prev) => [created, ...prev]);
      setSelectedCustomerId(created.id);
      setNewCustName('');
      setNewCustPhone('');
      setPosMessage(`Pelanggan ${created.nama} berhasil didaftarkan.`);
    } catch (e) {
      setPosMessage(e instanceof Error ? e.message : 'Gagal daftar pelanggan');
    }
  }

  async function handleCreateOrder() {
    if (!catalog || !selectedCustomerId || !selectedServiceId || !selectedSpeedId) {
      setPosMessage('Pilih pelanggan, layanan, dan kecepatan terlebih dahulu.');
      return;
    }
    setLoading(true);
    setPosMessage('');
    try {
      const srv = catalog.services.find((s) => s.id === selectedServiceId)!;
      const cat = catalog.categories.find((c) => c.id === srv.kategoriId)!;
      const spd = catalog.speeds.find((s) => s.id === selectedSpeedId)!;
      const base = catalog.basePrices.find((p) => p.layananId === srv.id && p.kecepatanId === spd.id);
      const ovr = catalog.outletPrices.find((p) => p.layananId === srv.id && p.kecepatanId === spd.id);

      const discInputs = selectedDiscounts
        .map((id) => catalog.discounts.find((d) => d.id === id))
        .filter((d): d is NonNullable<typeof d> => Boolean(d))
        .map((d) => ({
          id: d.id,
          nama: d.nama,
          jenis: d.jenis,
          nilai: Number(d.nilai),
          isCombinable: d.isCombinable,
        }));

      const totals = calculateOrderTotals({
        roundingRule: 'EXACT',
        discountsOrdered: discInputs,
        items: [
          {
            layananId: srv.id,
            namaLayanan: srv.nama,
            satuan: srv.satuan as 'KG' | 'PCS',
            minimumBeratKg: Number(cat.minimumBeratKg),
            hargaDasar: base?.hargaDasar ?? 10000,
            hargaKhususOutlet: ovr?.hargaKhusus ?? null,
            beratAktualKg: srv.satuan === 'KG' ? Number(weightKg) : null,
            jumlahItemTerima: Number(totalPieces) || 1,
          },
        ],
      });

      const paidAmount =
        payMode === 'LUNAS' ? totals.totalAkhir : payMode === 'DP' ? Math.round(totals.totalAkhir / 2) : 0;

      const orderPayload = {
        pelangganId: selectedCustomerId,
        kasirPegawaiId: primaryPegawaiId,
        diskonIdsOrdered: selectedDiscounts,
        items: [
          {
            layananId: srv.id,
            kecepatanId: spd.id,
            beratAktualKg: srv.satuan === 'KG' ? Number(weightKg) : null,
            jumlahItemTerima: Number(totalPieces) || 1,
          },
        ],
        ...(paidAmount > 0 ? { pembayaranAwal: { jumlah: paidAmount, metode: payMethod } } : {}),
      };

      const idempKey = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

      const queue = await enqueueMutation({
        idempotencyKey: idempKey,
        path: '/outlet/orders',
        method: 'POST',
        body: orderPayload,
        createdAt: new Date().toISOString(),
      });
      setPendingSyncCount(queue.length);

      let savedOrderCode = 'DRAFT-LOCAL';
      let savedQr = 'DRAFT-LOCAL';
      const flushRes = await flushRetryQueue(async (item) => {
        try {
          const res = await apiCall<{ orderCode: string; qrPayload: string }>(
            item.path,
            item.method,
            item.body,
            item.idempotencyKey,
          );
          savedOrderCode = res.orderCode;
          savedQr = res.qrPayload;
          return true;
        } catch {
          return false;
        }
      });
      setPendingSyncCount(flushRes.remaining);

      const cust = customers.find((c) => c.id === selectedCustomerId);
      const printable = {
        outletName,
        orderCode: savedOrderCode,
        qrPayload: savedQr,
        customerName: cust?.nama ?? 'Pelanggan',
        cashierName: activeTeamNames.split(',')[0] ?? 'Kasir',
        shiftName,
        speedTag: spd.nama,
        totalWeightKg: srv.satuan === 'KG' ? Number(weightKg) : null,
        totalPieces: Number(totalPieces) || 1,
        estimatedDoneText: `${spd.estimasiJam} jam`,
        subtotal: totals.subtotal,
        totalDiskon: totals.totalDiskon,
        totalAkhir: totals.totalAkhir,
        totalTerbayar: paidAmount,
      };
      setLastPrintPreview(`${formatReceiptText(printable)}\n\n${formatQrLabelText(printable)}`);
      setPosMessage(`Order ${savedOrderCode} tersimpan ke database!`);
      await loadOperationalData();
    } catch (e) {
      setPosMessage(e instanceof Error ? e.message : 'Gagal membuat order');
    } finally {
      setLoading(false);
    }
  }

  async function handleLookupQr(code: string) {
    if (!code.trim()) return;
    setScanStatusMsg('');
    try {
      const data = await apiCall<NonNullable<typeof scannedOrder>>(`/outlet/orders/qr/${code.trim()}`, 'GET');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setScannedOrder(data);
      setRecountQty(String(data.items[0]?.jumlahItemTerima ?? 1));
      setScanStatusMsg(`Order ${data.orderCode} ditemukan (${data.statusPengerjaan}).`);
    } catch (e) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setScanStatusMsg(e instanceof Error ? e.message : 'QR tidak ditemukan');
    }
  }

  async function handleAdvanceStage() {
    if (!scannedOrder || !scannedOrder.nextStage) return;
    try {
      const res = await apiCall<{ statusPengerjaan: string; hasItemDiscrepancy: boolean }>(
        `/outlet/orders/${scannedOrder.id}/status`,
        'PATCH',
        {
          version: scannedOrder.version,
          keStatus: scannedOrder.nextStage.kode,
          pegawaiId: primaryPegawaiId,
          ...(scannedOrder.nextStage.wajibHitungUlang
            ? {
                hitungUlangItems: scannedOrder.items.map((it) => ({
                  itemId: it.id,
                  jumlahKemas: Number(recountQty),
                  alasanSelisih: recountReason.trim() || null,
                })),
              }
            : {}),
        },
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setScanStatusMsg(
        `Status pindah ke ${res.statusPengerjaan}${res.hasItemDiscrepancy ? ' (Peringatan selisih terkirim ke Owner)' : ''}.`,
      );
      setScannedOrder(null);
      await loadOperationalData();
    } catch (e) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setScanStatusMsg(e instanceof Error ? e.message : 'Gagal memperbarui status');
    }
  }

  async function handleSubmitOpname() {
    setStokMsg('');
    try {
      const items = stockItems.map((s) => ({
        bahanId: s.bahanId,
        stokFisik: Number(opnameInputs[s.bahanId] ?? s.saldoQty),
        alasan: 'Stock opname rutin',
      }));
      const res = await apiCall<{ totalNilaiSelisih: number }>('/outlet/stock-opname', 'POST', {
        pegawaiId: primaryPegawaiId,
        items,
      });
      setStokMsg(`Stock opname tersimpan ke DB. Selisih nilai: Rp ${res.totalNilaiSelisih.toLocaleString('id-ID')}`);
      await loadOperationalData();
    } catch (e) {
      setStokMsg(e instanceof Error ? e.message : 'Gagal simpan opname');
    }
  }

  async function handleCloseShift() {
    setStokMsg('');
    try {
      const res = await apiCall<{ kasSistem: number; kasFisik: number; selisihKas: number }>('/outlet/shift/close', 'POST', {
        kasFisik: Number(kasFisik) || 0,
        ditutupOlehPegawaiId: primaryPegawaiId,
      });
      setStokMsg(
        `Shift ditutup! Kas Sistem Rp ${res.kasSistem.toLocaleString('id-ID')}, Selisih Rp ${res.selisihKas.toLocaleString('id-ID')}.`,
      );
      setShiftOpen(false);
      await loadShiftAndInitialData();
    } catch (e) {
      setStokMsg(e instanceof Error ? e.message : 'Gagal tutup shift');
    }
  }

  if (!token) {
    return (
      <SafeAreaView style={[styles.screen, { paddingTop: TOP_SAFE_PADDING }]}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
            <View style={styles.neuCard}>
              <Text style={styles.title}>{BRAND_CONFIG.name} Pegawai</Text>
              <Text style={styles.subtitle}>Device ID: {deviceId}</Text>
              <Text style={styles.label}>Username Akun Bersama</Text>
              <TextInput style={styles.neuInput} value={username} onChangeText={setUsername} autoCapitalize="none" />
              <Text style={styles.label}>Kata Sandi</Text>
              <TextInput style={styles.neuInput} value={password} onChangeText={setPassword} secureTextEntry />
              {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
              <Pressable style={styles.primaryBtn} onPress={() => void handleOutletLogin()} disabled={loading}>
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Masuk Perangkat Outlet</Text>}
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  if (!shiftOpen) {
    return (
      <SafeAreaView style={[styles.screen, { paddingTop: TOP_SAFE_PADDING }]}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
            <View style={styles.neuCard}>
              <Text style={styles.title}>Buka Shift & Konfirmasi Tim</Text>
              <Text style={styles.subtitle}>{outletName}</Text>
              <Text style={styles.label}>Pilih Shift</Text>
              <View style={styles.wrapRow}>
                {availableShifts.map((s) => (
                  <Pressable
                    key={s.id}
                    style={[styles.neuChip, selectedShiftId === s.id && styles.neuChipActive]}
                    onPress={() => setSelectedShiftId(s.id)}
                  >
                    <Text style={selectedShiftId === s.id ? styles.chipActiveText : styles.chipText}>
                      {s.nama} ({s.jamMulai.slice(0, 5)}-{s.jamSelesai.slice(0, 5)})
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.label}>Susunan Tim Shift (Ketuk untuk ganti)</Text>
              {positions.map((pos) => {
                const currentPegId = teamAssignments[pos.id];
                const currentPeg = allPegawai.find((p) => p.id === currentPegId);
                return (
                  <View key={pos.id} style={styles.teamRow}>
                    <Text style={styles.bodyText}>{pos.nama}</Text>
                    <Pressable
                      style={styles.neuChipSmall}
                      onPress={() => {
                        const idx = allPegawai.findIndex((p) => p.id === currentPegId);
                        const next = allPegawai[(idx + 1) % Math.max(1, allPegawai.length)];
                        if (next) setTeamAssignments((prev) => ({ ...prev, [pos.id]: next.id }));
                      }}
                    >
                      <Text style={styles.chipText}>{currentPeg?.nama ?? 'Pilih'}</Text>
                    </Pressable>
                  </View>
                );
              })}
              <Text style={styles.label}>Modal Awal Kas (Rp)</Text>
              <TextInput style={styles.neuInput} value={modalAwal} onChangeText={setModalAwal} keyboardType="numeric" />
              {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
              <Pressable style={styles.primaryBtn} onPress={() => void handleOpenShift()} disabled={loading}>
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Konfirmasi Tim & Buka Shift</Text>}
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  const filteredServices = catalog?.services.filter((s) => s.kategoriId === selectedCatId) ?? [];

  return (
    <SafeAreaView style={[styles.screen, { paddingTop: TOP_SAFE_PADDING }]}>
      {/* Neumorphic Permanent Header (2 Clean Rows, Never Overlaps Status Bar) */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerTitle}>{outletName}</Text>
          <View style={styles.syncPill}>
            <Text style={styles.syncBadge}>
              {pendingSyncCount > 0 ? `Antrean Sync (${pendingSyncCount})` : 'Tersinkron DB'}
            </Text>
          </View>
        </View>
        <Text style={styles.headerSub} numberOfLines={1}>
          {shiftName} | {activeTeamNames}
        </Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          {activeTab === 'kasir' && catalog && (
            <View style={styles.sectionGap}>
              {/* Pelanggan */}
              <View style={styles.neuCard}>
                <Text style={styles.label}>Pelanggan</Text>
                <TextInput
                  style={styles.neuInput}
                  placeholder="Cari nama atau no HP..."
                  value={customerSearch}
                  onChangeText={setCustomerSearch}
                />
                <View style={styles.wrapRow}>
                  {customers
                    .filter(
                      (c) =>
                        !customerSearch ||
                        c.nama.toLowerCase().includes(customerSearch.toLowerCase()) ||
                        c.noHp.includes(customerSearch),
                    )
                    .slice(0, 5)
                    .map((c) => (
                      <Pressable
                        key={c.id}
                        style={[styles.neuChip, selectedCustomerId === c.id && styles.neuChipActive]}
                        onPress={() => setSelectedCustomerId(c.id)}
                      >
                        <Text style={selectedCustomerId === c.id ? styles.chipActiveText : styles.chipText}>
                          {c.nama}
                        </Text>
                      </Pressable>
                    ))}
                </View>
                <View style={styles.rowGap}>
                  <TextInput
                    style={[styles.neuInput, { flex: 1 }]}
                    placeholder="Pelanggan baru (Nama)"
                    value={newCustName}
                    onChangeText={setNewCustName}
                  />
                  <TextInput
                    style={[styles.neuInput, { flex: 1 }]}
                    placeholder="No. HP"
                    value={newCustPhone}
                    onChangeText={setNewCustPhone}
                    keyboardType="phone-pad"
                  />
                </View>
                <Pressable style={styles.neuSecondaryBtn} onPress={() => void handleAddCustomer()}>
                  <Text style={styles.secondaryBtnText}>+ Daftarkan Pelanggan Baru</Text>
                </Pressable>
              </View>

              {/* Kategori, Layanan, Kecepatan */}
              <View style={styles.neuCard}>
                <Text style={styles.label}>Kategori & Layanan</Text>
                <View style={styles.wrapRow}>
                  {catalog.categories.map((cat) => (
                    <Pressable
                      key={cat.id}
                      style={[styles.neuChip, selectedCatId === cat.id && styles.neuChipActive]}
                      onPress={() => {
                        setSelectedCatId(cat.id);
                        const first = catalog.services.find((s) => s.kategoriId === cat.id);
                        if (first) setSelectedServiceId(first.id);
                      }}
                    >
                      <Text style={selectedCatId === cat.id ? styles.chipActiveText : styles.chipText}>{cat.nama}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.wrapRow}>
                  {filteredServices.map((srv) => (
                    <Pressable
                      key={srv.id}
                      style={[styles.neuChip, selectedServiceId === srv.id && styles.neuChipActive]}
                      onPress={() => setSelectedServiceId(srv.id)}
                    >
                      <Text style={selectedServiceId === srv.id ? styles.chipActiveText : styles.chipText}>{srv.nama}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.label}>Kecepatan</Text>
                <View style={styles.wrapRow}>
                  {catalog.speeds.map((spd) => (
                    <Pressable
                      key={spd.id}
                      style={[styles.neuChip, selectedSpeedId === spd.id && styles.neuChipActive]}
                      onPress={() => setSelectedSpeedId(spd.id)}
                    >
                      <Text style={selectedSpeedId === spd.id ? styles.chipActiveText : styles.chipText}>{spd.nama}</Text>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.rowGap}>
                  <Pressable
                    style={[styles.neuChip, activeNumpad === 'weight' && styles.neuChipActive]}
                    onPress={() => setActiveNumpad('weight')}
                  >
                    <Text style={activeNumpad === 'weight' ? styles.chipActiveText : styles.chipText}>
                      Berat: {weightKg} kg
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.neuChip, activeNumpad === 'pieces' && styles.neuChipActive]}
                    onPress={() => setActiveNumpad('pieces')}
                  >
                    <Text style={activeNumpad === 'pieces' ? styles.chipActiveText : styles.chipText}>
                      Total Potong: {totalPieces} pcs
                    </Text>
                  </Pressable>
                </View>
              </View>

              <OnScreenNumpad
                label={activeNumpad === 'weight' ? 'Input Berat Timbangan (kg)' : 'Input Total Jumlah Potong (pcs)'}
                value={activeNumpad === 'weight' ? weightKg : totalPieces}
                unit={activeNumpad === 'weight' ? 'kg' : 'pcs'}
                allowDecimal={activeNumpad === 'weight'}
                onChange={(v) => (activeNumpad === 'weight' ? setWeightKg(v) : setTotalPieces(v))}
              />

              {/* Diskon & Pembayaran */}
              <View style={styles.neuCard}>
                <Text style={styles.label}>Diskon Preset Owner</Text>
                <View style={styles.wrapRow}>
                  {catalog.discounts.map((d) => {
                    const active = selectedDiscounts.includes(d.id);
                    return (
                      <Pressable
                        key={d.id}
                        style={[styles.neuChip, active && styles.neuChipActive]}
                        onPress={() =>
                          setSelectedDiscounts((prev) =>
                            prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id],
                          )
                        }
                      >
                        <Text style={active ? styles.chipActiveText : styles.chipText}>{d.nama}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.label}>Pembayaran</Text>
                <View style={styles.rowGap}>
                  {(['LUNAS', 'DP', 'NANTI'] as const).map((m) => (
                    <Pressable
                      key={m}
                      style={[styles.neuChip, payMode === m && styles.neuChipActive]}
                      onPress={() => setPayMode(m)}
                    >
                      <Text style={payMode === m ? styles.chipActiveText : styles.chipText}>{m}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.rowGap}>
                  {(['TUNAI', 'TRANSFER', 'QRIS'] as const).map((m) => (
                    <Pressable
                      key={m}
                      style={[styles.neuChip, payMethod === m && styles.neuChipActive]}
                      onPress={() => setPayMethod(m)}
                    >
                      <Text style={payMethod === m ? styles.chipActiveText : styles.chipText}>{m}</Text>
                    </Pressable>
                  ))}
                </View>

                {posMessage ? <Text style={styles.bodyText}>{posMessage}</Text> : null}
                <Pressable style={styles.primaryBtn} onPress={() => void handleCreateOrder()} disabled={loading}>
                  {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Simpan Order & Cetak Nota QR</Text>}
                </Pressable>
                {lastPrintPreview ? <Text style={styles.monoBox}>{lastPrintPreview}</Text> : null}
              </View>
            </View>
          )}

          {activeTab === 'scan' && (
            <View style={styles.sectionGap}>
              <View style={styles.neuCard}>
                <Text style={styles.title}>Scan QR & Hitung Ulang Dikemas</Text>
                {permission?.granted ? (
                  <View style={styles.cameraBox}>
                    <CameraView
                      style={StyleSheet.absoluteFill}
                      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                      onBarcodeScanned={({ data }) => {
                        if (!scannedOrder || scannedOrder.orderCode !== data) {
                          void handleLookupQr(data);
                        }
                      }}
                    />
                  </View>
                ) : (
                  <Pressable style={styles.neuSecondaryBtn} onPress={() => void requestPermission()}>
                    <Text style={styles.secondaryBtnText}>Aktifkan Kamera QR</Text>
                  </Pressable>
                )}
                <Text style={styles.label}>Cari QR / Kode Order Manual</Text>
                <View style={styles.rowGap}>
                  <TextInput
                    style={[styles.neuInput, { flex: 1 }]}
                    placeholder="OUT1-20261203-0001-XX"
                    value={qrInput}
                    onChangeText={setQrInput}
                  />
                  <Pressable style={styles.neuChipActive} onPress={() => void handleLookupQr(qrInput)}>
                    <Text style={styles.chipActiveText}>Cari</Text>
                  </Pressable>
                </View>
                {scanStatusMsg ? <Text style={styles.bodyText}>{scanStatusMsg}</Text> : null}
              </View>

              {scannedOrder && (
                <>
                  {scannedOrder.nextStage?.wajibHitungUlang && (
                    <OnScreenNumpad
                      label={`Hitung Ulang Item (Terima: ${scannedOrder.items[0]?.jumlahItemTerima ?? 0} pcs)`}
                      value={recountQty}
                      unit="pcs"
                      onChange={setRecountQty}
                    />
                  )}
                  <View style={styles.neuCard}>
                    <Text style={styles.title}>{scannedOrder.orderCode}</Text>
                    <Text style={styles.bodyText}>Status Saat Ini: {scannedOrder.statusPengerjaan}</Text>
                    {scannedOrder.nextStage?.wajibHitungUlang && (
                      <>
                        <Text style={styles.label}>Alasan Selisih (Wajib jika berbeda)</Text>
                        <TextInput
                          style={styles.neuInput}
                          placeholder="Contoh: Tertinggal di setrika"
                          value={recountReason}
                          onChangeText={setRecountReason}
                        />
                      </>
                    )}
                    {scannedOrder.nextStage ? (
                      <Pressable style={styles.primaryBtn} onPress={() => void handleAdvanceStage()}>
                        <Text style={styles.primaryBtnText}>
                          Konfirmasi & Pindah ke {scannedOrder.nextStage.kode}
                        </Text>
                      </Pressable>
                    ) : (
                      <Text style={styles.bodyText}>Order sudah mencapai tahap akhir.</Text>
                    )}
                  </View>
                </>
              )}
            </View>
          )}

          {activeTab === 'antrean' && (
            <View style={styles.sectionGap}>
              <View style={styles.neuCard}>
                <View style={styles.headerTopRow}>
                  <Text style={styles.title}>Antrean Produksi ({queueOrders.length})</Text>
                  <Pressable style={styles.neuChipSmall} onPress={() => void loadOperationalData()}>
                    <Text style={styles.chipText}>Muat Ulang</Text>
                  </Pressable>
                </View>
                {queueOrders.length === 0 ? (
                  <Text style={styles.subtitle}>Belum ada order aktif di outlet ini.</Text>
                ) : (
                  queueOrders.map((ord) => (
                    <View key={ord.id} style={styles.queueItem}>
                      <View style={styles.headerTopRow}>
                        <Text style={styles.bodyText}>{ord.orderCode}</Text>
                        <Text style={styles.syncBadge}>{ord.statusPengerjaan}</Text>
                      </View>
                      <Text style={styles.subtitle}>
                        {ord.statusBayar} | Total Rp {ord.totalAkhir.toLocaleString('id-ID')}
                      </Text>
                      <View style={styles.rowGap}>
                        <Pressable
                          style={styles.neuChip}
                          onPress={() =>
                            void Linking.openURL(
                              `https://wa.me/?text=${encodeURIComponent(`Halo, cucian ${ord.orderCode} sudah siap diambil di ${outletName}.`)}`,
                            )
                          }
                        >
                          <Text style={styles.chipText}>WhatsApp</Text>
                        </Pressable>
                        <Pressable
                          style={styles.neuChipActive}
                          onPress={() => {
                            setQrInput(ord.qrPayload);
                            setActiveTab('scan');
                            void handleLookupQr(ord.qrPayload);
                          }}
                        >
                          <Text style={styles.chipActiveText}>Proses</Text>
                        </Pressable>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>
          )}

          {activeTab === 'stok' && (
            <View style={styles.sectionGap}>
              <View style={styles.neuCard}>
                <Text style={styles.title}>Stock Opname (Tanpa Toleransi)</Text>
                {stockItems.map((it) => (
                  <View key={it.bahanId} style={styles.sectionGap}>
                    <Text style={styles.label}>
                      {it.nama} (Sistem: {it.saldoQty} {it.satuan})
                    </Text>
                    <TextInput
                      style={styles.neuInput}
                      value={opnameInputs[it.bahanId] ?? ''}
                      onChangeText={(v) => setOpnameInputs((prev) => ({ ...prev, [it.bahanId]: v }))}
                      keyboardType="decimal-pad"
                    />
                  </View>
                ))}
                <Pressable style={styles.primaryBtn} onPress={() => void handleSubmitOpname()}>
                  <Text style={styles.primaryBtnText}>Simpan Hasil Stock Opname</Text>
                </Pressable>
              </View>

              <View style={styles.neuCard}>
                <Text style={styles.title}>Tutup Shift (Tanpa Toleransi)</Text>
                <Text style={styles.label}>Kas Fisik di Laci (Rp)</Text>
                <TextInput style={styles.neuInput} value={kasFisik} onChangeText={setKasFisik} keyboardType="numeric" />
                {stokMsg ? <Text style={styles.bodyText}>{stokMsg}</Text> : null}
                <Pressable style={styles.primaryBtn} onPress={() => void handleCloseShift()}>
                  <Text style={styles.primaryBtnText}>Tutup Shift Sekarang</Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Neumorphic Bottom Tab Bar with safe bottom padding */}
      <View style={styles.tabBar}>
        {(
          [
            ['kasir', 'Kasir'],
            ['scan', 'Scan QR'],
            ['antrean', 'Antrean'],
            ['stok', 'Stok & Shift'],
          ] as Array<[TabKey, string]>
        ).map(([key, label]) => {
          const active = activeTab === key;
          return (
            <Pressable
              key={key}
              style={[styles.tabItem, active && styles.tabItemActive]}
              onPress={() => setActiveTab(key)}
            >
              <Text style={active ? styles.tabTextActive : styles.tabText}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E8EEF5' },
  header: {
    backgroundColor: '#E8EEF5',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
    gap: 4,
  },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 15, fontWeight: '700', color: '#1E293B', flexShrink: 1 },
  headerSub: { fontSize: 12, color: '#475569' },
  syncPill: {
    backgroundColor: '#DDE5EE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  syncBadge: { fontSize: 11, fontWeight: '700', color: '#0F766E' },
  container: { padding: 18, paddingBottom: 160, gap: 16 },
  sectionGap: { gap: 14 },
  neuCard: {
    backgroundColor: '#E8EEF5',
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    shadowColor: '#94A3B8',
    shadowOffset: { width: 6, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 6,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  subtitle: { fontSize: 13, color: '#475569' },
  bodyText: { fontSize: 14, fontWeight: '600', color: '#1E293B' },
  label: { fontSize: 13, fontWeight: '700', color: '#334155' },
  neuInput: {
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#1E293B',
    backgroundColor: '#DDE5EE',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  rowGap: { flexDirection: 'row', gap: 10 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  teamRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  neuChip: {
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: '#E8EEF5',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    shadowColor: '#94A3B8',
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  neuChipSmall: {
    minHeight: 38,
    borderRadius: 12,
    backgroundColor: '#E8EEF5',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    elevation: 3,
  },
  neuChipActive: {
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: '#0F766E',
    borderWidth: 1,
    borderColor: '#14B8A6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    elevation: 4,
  },
  chipText: { fontSize: 13, fontWeight: '600', color: '#1E293B' },
  chipActiveText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  primaryBtn: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    shadowColor: '#0F766E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  neuSecondaryBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#E8EEF5',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700', color: '#0F766E' },
  errorText: { fontSize: 13, fontWeight: '600', color: '#B91C1C' },
  cameraBox: { height: 200, borderRadius: 16, overflow: 'hidden', backgroundColor: '#1E293B' },
  queueItem: {
    backgroundColor: '#DDE5EE',
    borderRadius: 14,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  monoBox: {
    fontFamily: 'monospace',
    fontSize: 12,
    backgroundColor: '#DDE5EE',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    padding: 12,
    color: '#1E293B',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#E8EEF5',
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 22,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#FFFFFF',
    elevation: 10,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8EEF5',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    elevation: 2,
  },
  tabItemActive: {
    backgroundColor: '#0F766E',
    borderColor: '#14B8A6',
  },
  tabText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  tabTextActive: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
});
