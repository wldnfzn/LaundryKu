import {
  type AppliedDiscount,
  type DiscountCalcInput,
  DomainError,
  type OrderItemCalcInput,
  type OrderItemCalculated,
  type RoundingRule,
} from './types.js';

/** Rounds weight in kg according to the outlet's configured rounding rule. */
export function roundWeightKg(weightKg: number, rule: RoundingRule): number {
  if (weightKg <= 0) {
    throw new DomainError('VALIDATION_ERROR', 'Berat timbangan harus lebih dari 0 kg.');
  }
  if (rule === 'CEIL_0_5') return Math.ceil(weightKg * 2) / 2;
  if (rule === 'CEIL_1_0') return Math.ceil(weightKg);
  return Math.round(weightKg * 100) / 100;
}

/** Calculates order line subtotals, validates discount combinability, and applies sequential discounts. */
export function calculateOrderTotals(params: {
  items: OrderItemCalcInput[];
  roundingRule: RoundingRule;
  discountsOrdered: DiscountCalcInput[];
}): {
  items: OrderItemCalculated[];
  subtotal: number;
  discounts: AppliedDiscount[];
  totalDiskon: number;
  totalAkhir: number;
} {
  if (params.items.length === 0) {
    throw new DomainError('VALIDATION_ERROR', 'Order harus memiliki minimal satu layanan.');
  }

  const calculatedItems: OrderItemCalculated[] = params.items.map((item) => {
    if (!Number.isInteger(item.jumlahItemTerima) || item.jumlahItemTerima < 1) {
      throw new DomainError(
        'VALIDATION_ERROR',
        `Jumlah potong untuk ${item.namaLayanan} minimal 1 potong.`,
      );
    }

    const hargaSatuan = item.hargaKhususOutlet ?? item.hargaDasar;

    if (item.satuan === 'KG') {
      if (item.beratAktualKg == null || item.beratAktualKg <= 0) {
        throw new DomainError(
          'VALIDATION_ERROR',
          `Layanan kiloan (${item.namaLayanan}) wajib diisi berat timbangan.`,
        );
      }
      const rounded = roundWeightKg(item.beratAktualKg, params.roundingRule);
      const beratTagihKg = Math.max(rounded, item.minimumBeratKg);
      const subtotalItem = Math.round(beratTagihKg * hargaSatuan);
      return {
        layananId: item.layananId,
        namaLayanan: item.namaLayanan,
        satuan: item.satuan,
        beratAktualKg: item.beratAktualKg,
        beratTagihKg,
        hargaSatuan,
        jumlahItemTerima: item.jumlahItemTerima,
        subtotalItem,
      };
    }

    return {
      layananId: item.layananId,
      namaLayanan: item.namaLayanan,
      satuan: item.satuan,
      beratAktualKg: null,
      beratTagihKg: null,
      hargaSatuan,
      jumlahItemTerima: item.jumlahItemTerima,
      subtotalItem: item.jumlahItemTerima * hargaSatuan,
    };
  });

  const subtotal = calculatedItems.reduce((sum, i) => sum + i.subtotalItem, 0);

  if (
    params.discountsOrdered.length > 1 &&
    params.discountsOrdered.some((d) => !d.isCombinable)
  ) {
    throw new DomainError(
      'DISCOUNT_NOT_COMBINABLE',
      'Diskon yang ditandai tidak bisa digabung tidak boleh dikombinasikan dengan diskon lain.',
    );
  }

  let remaining = subtotal;
  const discounts: AppliedDiscount[] = params.discountsOrdered.map((d, index) => {
    const rawCut =
      d.jenis === 'PERCENT' ? Math.round((remaining * d.nilai) / 100) : Math.round(d.nilai);
    const nominalPotongan = Math.max(0, Math.min(remaining, rawCut));
    remaining = Math.max(0, remaining - nominalPotongan);
    return {
      diskonId: d.id,
      urutan: index + 1,
      nama: d.nama,
      jenis: d.jenis,
      nilai: d.nilai,
      nominalPotongan,
    };
  });

  const totalDiskon = discounts.reduce((sum, d) => sum + d.nominalPotongan, 0);
  return {
    items: calculatedItems,
    subtotal,
    discounts,
    totalDiskon,
    totalAkhir: remaining,
  };
}
