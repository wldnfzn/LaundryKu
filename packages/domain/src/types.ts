export const BRAND_CONFIG = {
  name: 'LaundryKu',
  reminderDefaultHours: 24,
} as const;

export type RoundingRule = 'EXACT' | 'CEIL_0_5' | 'CEIL_1_0';
export type ServiceUnit = 'KG' | 'PCS' | 'PASANG' | 'M2';
export type DiscountType = 'PERCENT' | 'FIXED';
export type PaymentStatus = 'BELUM_LUNAS' | 'DP' | 'LUNAS';
export type PaymentMethod = 'TUNAI' | 'TRANSFER' | 'QRIS';

export type OrderStageCode =
  | 'DITERIMA'
  | 'DICUCI'
  | 'DIKERINGKAN'
  | 'DISETRIKA'
  | 'DIKEMAS'
  | 'SIAP_DIAMBIL'
  | 'DIAMBIL'
  | 'DIBATALKAN';

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode = 400,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export interface OrderItemCalcInput {
  layananId: string;
  namaLayanan: string;
  satuan: ServiceUnit;
  minimumBeratKg: number;
  hargaDasar: number;
  hargaKhususOutlet?: number | null;
  beratAktualKg?: number | null;
  jumlahItemTerima: number;
}

export interface DiscountCalcInput {
  id: string;
  nama: string;
  jenis: DiscountType;
  nilai: number;
  isCombinable: boolean;
}

export interface OrderItemCalculated {
  layananId: string;
  namaLayanan: string;
  satuan: ServiceUnit;
  beratAktualKg: number | null;
  beratTagihKg: number | null;
  hargaSatuan: number;
  jumlahItemTerima: number;
  subtotalItem: number;
}

export interface AppliedDiscount {
  diskonId: string;
  urutan: number;
  nama: string;
  jenis: DiscountType;
  nilai: number;
  nominalPotongan: number;
}
