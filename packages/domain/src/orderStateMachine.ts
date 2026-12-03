import { DomainError, type OrderStageCode, type PaymentStatus } from './types.js';

const CANONICAL_STAGE_ORDER: OrderStageCode[] = [
  'DITERIMA',
  'DICUCI',
  'DIKERINGKAN',
  'DISETRIKA',
  'DIKEMAS',
  'SIAP_DIAMBIL',
  'DIAMBIL',
];

/** Builds the ordered list of stages for a mixed-service order, skipping unused production stages. */
export function buildCombinedStages(serviceStageLists: OrderStageCode[][]): OrderStageCode[] {
  const present = new Set<OrderStageCode>(['DITERIMA', 'DIKEMAS', 'SIAP_DIAMBIL', 'DIAMBIL']);
  for (const list of serviceStageLists) {
    for (const stage of list) {
      if (stage !== 'DIBATALKAN') present.add(stage);
    }
  }
  return CANONICAL_STAGE_ORDER.filter((stage) => present.has(stage));
}

export function getNextStage(
  combinedStages: OrderStageCode[],
  currentStage: OrderStageCode,
): OrderStageCode | null {
  const idx = combinedStages.indexOf(currentStage);
  if (idx < 0 || idx + 1 >= combinedStages.length) return null;
  return combinedStages[idx + 1];
}

export interface RecountItemInput {
  itemId: string;
  jumlahItemTerima: number;
  jumlahItemKemas: number | null | undefined;
  alasanSelisih?: string | null;
}

/** Validates transition into DIKEMAS and detects any item count discrepancy. */
export function validateDikemasRecount(items: RecountItemInput[]): {
  hasDiscrepancy: boolean;
} {
  let hasDiscrepancy = false;
  for (const item of items) {
    if (item.jumlahItemKemas == null || !Number.isInteger(item.jumlahItemKemas) || item.jumlahItemKemas < 0) {
      throw new DomainError(
        'RECOUNT_REQUIRED',
        'Jumlah item hasil hitung ulang wajib diisi saat masuk tahap Dikemas.',
      );
    }
    if (item.jumlahItemKemas !== item.jumlahItemTerima) {
      hasDiscrepancy = true;
      if (!item.alasanSelisih || item.alasanSelisih.trim().length === 0) {
        throw new DomainError(
          'RECOUNT_REASON_REQUIRED',
          'Alasan selisih wajib dipilih jika jumlah potong berbeda dari saat diterima.',
        );
      }
    }
  }
  return { hasDiscrepancy };
}

/** Validates handover (DIAMBIL) rules: same outlet and fully paid. */
export function validateHandover(params: {
  orderOutletId: string;
  deviceOutletId: string;
  paymentStatus: PaymentStatus;
}): void {
  if (params.orderOutletId !== params.deviceOutletId) {
    throw new DomainError(
      'WRONG_OUTLET_HANDOVER',
      'Cucian hanya dapat diambil di outlet tempat order dibuat.',
      403,
    );
  }
  if (params.paymentStatus !== 'LUNAS') {
    throw new DomainError(
      'ORDER_UNPAID',
      'Order belum lunas. Harap selesaikan pembayaran sebelum serah terima.',
      400,
    );
  }
}

/** Formats orderCode (OUT1-YYYYMMDD-0001) and appends a 2-char alphanumeric checksum for QR scanning. */
export function buildOrderCodeAndQr(params: {
  outletCode: string;
  dateYmd: string;
  dailySeq: number;
  salt?: string;
}): { orderCode: string; qrPayload: string } {
  const seqStr = String(params.dailySeq).padStart(4, '0');
  const orderCode = `${params.outletCode}-${params.dateYmd}-${seqStr}`;
  const input = `${orderCode}:${params.salt ?? 'laundryku'}`;
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  const alphabet = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const c1 = alphabet[hash % alphabet.length];
  const c2 = alphabet[Math.floor(hash / alphabet.length) % alphabet.length];
  return {
    orderCode,
    qrPayload: `${orderCode}-${c1}${c2}`,
  };
}
