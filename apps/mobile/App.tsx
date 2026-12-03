import React, { useEffect, useState } from 'react';
import {
  Linking,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { BRAND_CONFIG, calculateOrderTotals } from '@laundryku/domain';
import { OnScreenNumpad } from './src/components/OnScreenNumpad.js';
import {
  enqueueMutation,
  flushRetryQueue,
  getRetryQueue,
  loadLocalDraft,
  saveLocalDraft,
} from './src/lib/draftQueue.js';
import { formatQrLabelText, formatReceiptText } from './src/lib/thermalFormatter.js';

type TabKey = 'kasir' | 'scan' | 'antrean' | 'stok';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'https://laundryku-pearl.vercel.app/api/v1';

export default function App() {
  const [deviceId] = useState('ANDR-TAB-OUT1-001');
  const [token, setToken] = useState<string | null>(null);
  const [outletName, setOutletName] = useState('Outlet 1');
  const [username, setUsername] = useState('out1_staff');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [shiftOpen, setShiftOpen] = useState(false);
  const [shiftName, setShiftName] = useState('Shift 2 (16.00-23.00)');
  const [modalAwal, setModalAwal] = useState('300000');
  const [activeTab, setActiveTab] = useState<TabKey>('kasir');
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  // POS Draft State (Layer 1)
  const [customerName, setCustomerName] = useState('Pelanggan Umum');
  const [weightKg, setWeightKg] = useState('3.0');
  const [totalPieces, setTotalPieces] = useState('12');
  const [activeNumpad, setActiveNumpad] = useState<'weight' | 'pieces'>('weight');
  const [selectedDiscounts, setSelectedDiscounts] = useState<string[]>([]);
  const [lastPrintPreview, setLastPrintPreview] = useState('');

  // QR Scan & Dikemas Recount State
  const [permission, requestPermission] = useCameraPermissions();
  const [scannedOrderCode, setScannedOrderCode] = useState('OUT1-20261203-0142');
  const [recountQty, setRecountQty] = useState('14');
  const [recountReason, setRecountReason] = useState('');
  const [scanStatusMsg, setScanStatusMsg] = useState('');

  // Stock Opname & Tutup Shift
  const [opnameDetergen, setOpnameDetergen] = useState('18.5');
  const [kasFisik, setKasFisik] = useState('1500000');
  const [shiftResultMsg, setShiftResultMsg] = useState('');

  useEffect(() => {
    void (async () => {
      const draft = await loadLocalDraft<{ customerName: string; weightKg: string; totalPieces: string }>();
      if (draft) {
        setCustomerName(draft.customerName);
        setWeightKg(draft.weightKg);
        setTotalPieces(draft.totalPieces);
      }
      const q = await getRetryQueue();
      setPendingSyncCount(q.length);
    })();
  }, []);

  useEffect(() => {
    void saveLocalDraft({ customerName, weightKg, totalPieces });
  }, [customerName, weightKg, totalPieces]);

  async function apiCall(path: string, method: 'GET' | 'POST' | 'PATCH', body?: unknown, idempotencyKey?: string) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Device-Id': deviceId,
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (idempotencyKey) headers['X-Idempotency-Key'] = idempotencyKey;

    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = (await res.json()) as { success: boolean; data: Record<string, unknown>; error?: { message: string } };
    if (!res.ok || !json.success) {
      throw new Error(json.error?.message ?? 'Permintaan gagal');
    }
    return json.data;
  }

  async function handleOutletLogin() {
    setAuthError('');
    try {
      const data = await apiCall('/auth/outlet/login', 'POST', { username, password, deviceId });
      setToken(String(data.accessToken));
      const outlet = data.outlet as { nama: string };
      setOutletName(outlet.nama);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Login gagal');
    }
  }

  async function handleCreateOrder() {
    const totals = calculateOrderTotals({
      roundingRule: 'EXACT',
      discountsOrdered: selectedDiscounts.includes('10pct')
        ? [{ id: 'd1', nama: 'Promo 10%', jenis: 'PERCENT', nilai: 10, isCombinable: true }]
        : [],
      items: [
        {
          layananId: 'cks',
          namaLayanan: 'Cuci Kering Setrika',
          satuan: 'KG',
          minimumBeratKg: 3,
          hargaDasar: 7500,
          beratAktualKg: Number(weightKg) || 3,
          jumlahItemTerima: Number(totalPieces) || 1,
        },
      ],
    });

    const printable = {
      outletName,
      orderCode: 'OUT1-20261203-0142',
      qrPayload: 'OUT1-20261203-0142-K9',
      customerName,
      cashierName: 'Rina',
      shiftName,
      speedTag: 'Express',
      totalWeightKg: Number(weightKg),
      totalPieces: Number(totalPieces),
      estimatedDoneText: '04/12 16:20',
      subtotal: totals.subtotal,
      totalDiskon: totals.totalDiskon,
      totalAkhir: totals.totalAkhir,
      totalTerbayar: totals.totalAkhir,
    };
    setLastPrintPreview(`${formatReceiptText(printable)}\n\n${formatQrLabelText(printable)}`);

    const idempotencyKey = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const queue = await enqueueMutation({
      idempotencyKey,
      path: '/outlet/orders',
      method: 'POST',
      body: { customerName, weightKg, totalPieces },
      createdAt: new Date().toISOString(),
    });
    setPendingSyncCount(queue.length);

    if (token) {
      const res = await flushRetryQueue(async (item) => {
        try {
          await apiCall(item.path, item.method, item.body, item.idempotencyKey);
          return true;
        } catch {
          return false;
        }
      });
      setPendingSyncCount(res.remaining);
    }
  }

  async function handleQrScanned(code: string) {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setScannedOrderCode(code);
    setScanStatusMsg(`Order ${code} terbaca. Siap hitung ulang Dikemas.`);
  }

  async function handleConfirmDikemas() {
    const terima = Number(totalPieces) || 15;
    const kemas = Number(recountQty);
    if (kemas !== terima && !recountReason.trim()) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setScanStatusMsg('Alasan selisih wajib diisi karena jumlah berbeda dari saat diterima.');
      return;
    }
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setScanStatusMsg(`Order ${scannedOrderCode} dipindahkan ke DIKEMAS.`);
  }

  if (!token) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.card}>
            <Text style={styles.title}>{BRAND_CONFIG.name} Pegawai</Text>
            <Text style={styles.subtitle}>Device ID: {deviceId}</Text>
            <Text style={styles.label}>Username Akun Bersama</Text>
            <TextInput style={styles.input} value={username} onChangeText={setUsername} autoCapitalize="none" />
            <Text style={styles.label}>Kata Sandi</Text>
            <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry />
            {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
            <Pressable style={styles.primaryBtn} onPress={() => void handleOutletLogin()}>
              <Text style={styles.primaryBtnText}>Masuk Perangkat Outlet</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!shiftOpen) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.card}>
            <Text style={styles.title}>Buka Shift & Konfirmasi Tim</Text>
            <Text style={styles.subtitle}>{outletName} | {shiftName}</Text>
            <Text style={styles.bodyText}>Tim Terjadwal: Kasir (Rina), Pencuci (Budi), Penyetrika (Sari), Pengemas (Sari)</Text>
            <Text style={styles.label}>Modal Awal Kas (Rp)</Text>
            <TextInput style={styles.input} value={modalAwal} onChangeText={setModalAwal} keyboardType="numeric" />
            <Pressable style={styles.primaryBtn} onPress={() => setShiftOpen(true)}>
              <Text style={styles.primaryBtnText}>Konfirmasi Tim & Buka Shift</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      {/* Permanent Status Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>{outletName} | {shiftName}</Text>
          <Text style={styles.headerSub}>Tim: Rina, Budi, Sari</Text>
        </View>
        <Text style={styles.syncBadge}>
          {pendingSyncCount > 0 ? `Antrean Sync (${pendingSyncCount})` : 'Draf Tersinkron'}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {activeTab === 'kasir' && (
          <View style={styles.sectionGap}>
            <View style={styles.card}>
              <Text style={styles.label}>Pelanggan</Text>
              <TextInput style={styles.input} value={customerName} onChangeText={setCustomerName} />
              <View style={styles.rowGap}>
                <Pressable
                  style={[styles.chip, activeNumpad === 'weight' && styles.chipActive]}
                  onPress={() => setActiveNumpad('weight')}
                >
                  <Text style={activeNumpad === 'weight' ? styles.chipActiveText : styles.chipText}>
                    Berat: {weightKg} kg
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.chip, activeNumpad === 'pieces' && styles.chipActive]}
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

            <View style={styles.card}>
              <Pressable
                style={[styles.chip, selectedDiscounts.includes('10pct') && styles.chipActive]}
                onPress={() =>
                  setSelectedDiscounts((prev) =>
                    prev.includes('10pct') ? prev.filter((x) => x !== '10pct') : [...prev, '10pct'],
                  )
                }
              >
                <Text style={selectedDiscounts.includes('10pct') ? styles.chipActiveText : styles.chipText}>
                  Diskon Preset: Promo 10%
                </Text>
              </Pressable>
              <Pressable style={styles.primaryBtn} onPress={() => void handleCreateOrder()}>
                <Text style={styles.primaryBtnText}>Simpan & Cetak Nota + Label QR</Text>
              </Pressable>
              {lastPrintPreview ? <Text style={styles.monoBox}>{lastPrintPreview}</Text> : null}
            </View>
          </View>
        )}

        {activeTab === 'scan' && (
          <View style={styles.sectionGap}>
            <View style={styles.card}>
              <Text style={styles.title}>Scan QR & Hitung Ulang Dikemas</Text>
              {permission?.granted ? (
                <View style={styles.cameraBox}>
                  <CameraView
                    style={StyleSheet.absoluteFill}
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={({ data }) => void handleQrScanned(data)}
                  />
                </View>
              ) : (
                <Pressable style={styles.secondaryBtn} onPress={() => void requestPermission()}>
                  <Text style={styles.secondaryBtnText}>Aktifkan Kamera QR</Text>
                </Pressable>
              )}
              <Text style={styles.label}>Cari Nomor Order Manual (Cadangan)</Text>
              <TextInput style={styles.input} value={scannedOrderCode} onChangeText={setScannedOrderCode} />
            </View>

            <OnScreenNumpad
              label={`Hitung Ulang Item (Terima: ${totalPieces} pcs)`}
              value={recountQty}
              unit="pcs"
              onChange={setRecountQty}
            />

            <View style={styles.card}>
              <Text style={styles.label}>Alasan Selisih (Wajib jika beda dari {totalPieces} pcs)</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: Tertinggal di rak setrika"
                value={recountReason}
                onChangeText={setRecountReason}
              />
              {scanStatusMsg ? <Text style={styles.bodyText}>{scanStatusMsg}</Text> : null}
              <Pressable style={styles.primaryBtn} onPress={() => void handleConfirmDikemas()}>
                <Text style={styles.primaryBtnText}>Konfirmasi & Pindah ke Dikemas</Text>
              </Pressable>
            </View>
          </View>
        )}

        {activeTab === 'antrean' && (
          <View style={styles.card}>
            <Text style={styles.title}>Antrean & Belum Diambil (1x24 Jam)</Text>
            <Text style={styles.bodyText}>Order {scannedOrderCode} - Siap Diambil (Express)</Text>
            <Pressable
              style={styles.primaryBtn}
              onPress={() =>
                void Linking.openURL(
                  `https://wa.me/628123456789?text=${encodeURIComponent('Halo, cucian Anda di LaundryKu sudah siap diambil.')}`,
                )
              }
            >
              <Text style={styles.primaryBtnText}>Kirim Pengingat WhatsApp</Text>
            </Pressable>
          </View>
        )}

        {activeTab === 'stok' && (
          <View style={styles.sectionGap}>
            <View style={styles.card}>
              <Text style={styles.title}>Stock Opname (Tanpa Toleransi)</Text>
              <Text style={styles.label}>Deterjen Cair (Stok Sistem: 20 L)</Text>
              <TextInput style={styles.input} value={opnameDetergen} onChangeText={setOpnameDetergen} keyboardType="decimal-pad" />
              <Text style={styles.bodyText}>
                Selisih: {(Number(opnameDetergen || 0) - 20).toFixed(1)} L
              </Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.title}>Tutup Shift (Tanpa Toleransi)</Text>
              <Text style={styles.label}>Kas Fisik di Laci (Rp)</Text>
              <TextInput style={styles.input} value={kasFisik} onChangeText={setKasFisik} keyboardType="numeric" />
              {shiftResultMsg ? <Text style={styles.bodyText}>{shiftResultMsg}</Text> : null}
              <Pressable
                style={styles.primaryBtn}
                onPress={() => {
                  setShiftResultMsg('Shift ditutup. Selisih kas dilaporkan ke Owner.');
                  setShiftOpen(false);
                }}
              >
                <Text style={styles.primaryBtnText}>Tutup Shift Sekarang</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Bottom Tab Navigation (4 Tabs, >=48dp touch target) */}
      <View style={styles.tabBar}>
        {(
          [
            ['kasir', 'Kasir'],
            ['scan', 'Scan QR'],
            ['antrean', 'Antrean'],
            ['stok', 'Stok & Shift'],
          ] as Array<[TabKey, string]>
        ).map(([key, label]) => (
          <Pressable
            key={key}
            style={[styles.tabItem, activeTab === key && styles.tabItemActive]}
            onPress={() => setActiveTab(key)}
          >
            <Text style={activeTab === key ? styles.tabTextActive : styles.tabText}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 14, fontWeight: '700', color: '#18181B' },
  headerSub: { fontSize: 12, color: '#64748B' },
  syncBadge: { fontSize: 12, fontWeight: '600', color: '#0F766E' },
  container: { padding: 16, gap: 12 },
  sectionGap: { gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 16,
    gap: 10,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#18181B' },
  subtitle: { fontSize: 13, color: '#64748B' },
  bodyText: { fontSize: 14, color: '#18181B' },
  label: { fontSize: 13, fontWeight: '600', color: '#18181B' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 15,
    color: '#18181B',
    backgroundColor: '#F8FAFC',
  },
  rowGap: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  chipActive: { borderColor: '#0F766E', backgroundColor: '#0F766E' },
  chipText: { fontSize: 14, fontWeight: '600', color: '#18181B' },
  chipActiveText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  primaryBtn: {
    minHeight: 52,
    borderRadius: 8,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '600', color: '#0F766E' },
  errorText: { fontSize: 13, color: '#B91C1C' },
  cameraBox: { height: 180, borderRadius: 8, overflow: 'hidden', backgroundColor: '#18181B' },
  monoBox: {
    fontFamily: 'monospace',
    fontSize: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 10,
    color: '#18181B',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  tabItem: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center' },
  tabItemActive: { borderTopWidth: 2, borderTopColor: '#0F766E' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  tabTextActive: { fontSize: 12, fontWeight: '700', color: '#0F766E' },
});
