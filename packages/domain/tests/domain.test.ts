import { describe, expect, it } from 'vitest';
import {
  buildCombinedStages,
  buildOrderCodeAndQr,
  calculateActualHpp,
  calculateOrderTotals,
  calculateShiftCash,
  DomainError,
  resolvePositionAttribution,
  roundWeightKg,
  validateDikemasRecount,
  validateHandover,
} from '../src/index.js';

describe('Pricing & Discount Engine (UT-01 s.d. UT-08)', () => {
  it('UT-01: enforces minimum 3kg on Daily Kiloan with EXACT rounding', () => {
    const res = calculateOrderTotals({
      roundingRule: 'EXACT',
      discountsOrdered: [],
      items: [
        {
          layananId: 'cks',
          namaLayanan: 'Cuci Kering Setrika',
          satuan: 'KG',
          minimumBeratKg: 3,
          hargaDasar: 10000,
          beratAktualKg: 2.4,
          jumlahItemTerima: 12,
        },
      ],
    });
    expect(res.items[0].beratTagihKg).toBe(3);
    expect(res.subtotal).toBe(30000);
  });

  it('UT-02: rounds weight up per CEIL_0_5 and CEIL_1_0', () => {
    expect(roundWeightKg(3.2, 'CEIL_0_5')).toBe(3.5);
    expect(roundWeightKg(3.2, 'CEIL_1_0')).toBe(4);
  });

  it('UT-03: uses outlet-specific price override when present', () => {
    const res = calculateOrderTotals({
      roundingRule: 'EXACT',
      discountsOrdered: [],
      items: [
        {
          layananId: 'cks',
          namaLayanan: 'Cuci Kering Setrika',
          satuan: 'KG',
          minimumBeratKg: 3,
          hargaDasar: 10000,
          hargaKhususOutlet: 12000,
          beratAktualKg: 4,
          jumlahItemTerima: 15,
        },
      ],
    });
    expect(res.subtotal).toBe(48000);
  });

  it('UT-04..UT-06: applies sequential discounts in cashier-selected order', () => {
    const item = {
      layananId: 'suits',
      namaLayanan: 'Suits',
      satuan: 'PCS' as const,
      minimumBeratKg: 0,
      hargaDasar: 50000,
      jumlahItemTerima: 2,
    };

    const twoPercent = calculateOrderTotals({
      roundingRule: 'EXACT',
      items: [item],
      discountsOrdered: [
        { id: 'd1', nama: '10%', jenis: 'PERCENT', nilai: 10, isCombinable: true },
        { id: 'd2', nama: '10%', jenis: 'PERCENT', nilai: 10, isCombinable: true },
      ],
    });
    expect(twoPercent.totalAkhir).toBe(81000);

    const fixedFirst = calculateOrderTotals({
      roundingRule: 'EXACT',
      items: [item],
      discountsOrdered: [
        { id: 'd1', nama: '5rb', jenis: 'FIXED', nilai: 5000, isCombinable: true },
        { id: 'd2', nama: '10%', jenis: 'PERCENT', nilai: 10, isCombinable: true },
      ],
    });
    expect(fixedFirst.totalAkhir).toBe(85500);
  });

  it('UT-07: rejects combining a non-combinable discount', () => {
    expect(() =>
      calculateOrderTotals({
        roundingRule: 'EXACT',
        items: [
          {
            layananId: 'suits',
            namaLayanan: 'Suits',
            satuan: 'PCS',
            minimumBeratKg: 0,
            hargaDasar: 50000,
            jumlahItemTerima: 1,
          },
        ],
        discountsOrdered: [
          { id: 'd1', nama: 'Single', jenis: 'PERCENT', nilai: 20, isCombinable: false },
          { id: 'd2', nama: 'Extra', jenis: 'FIXED', nilai: 5000, isCombinable: true },
        ],
      }),
    ).toThrowError(DomainError);
  });

  it('UT-08: caps total discount at subtotal', () => {
    const res = calculateOrderTotals({
      roundingRule: 'EXACT',
      items: [
        {
          layananId: 'suits',
          namaLayanan: 'Suits',
          satuan: 'PCS',
          minimumBeratKg: 0,
          hargaDasar: 30000,
          jumlahItemTerima: 1,
        },
      ],
      discountsOrdered: [
        { id: 'd1', nama: '50rb', jenis: 'FIXED', nilai: 50000, isCombinable: true },
      ],
    });
    expect(res.totalDiskon).toBe(30000);
    expect(res.totalAkhir).toBe(0);
  });
});

describe('Order State Machine, Cash/HPP & Attribution (UT-09 s.d. UT-13)', () => {
  it('UT-09: combines mixed service stages in canonical order', () => {
    const stages = buildCombinedStages([
      ['DITERIMA', 'DISETRIKA', 'DIKEMAS', 'SIAP_DIAMBIL', 'DIAMBIL'],
      ['DITERIMA', 'DICUCI', 'DIKERINGKAN', 'DIKEMAS', 'SIAP_DIAMBIL', 'DIAMBIL'],
    ]);
    expect(stages).toEqual([
      'DITERIMA',
      'DICUCI',
      'DIKERINGKAN',
      'DISETRIKA',
      'DIKEMAS',
      'SIAP_DIAMBIL',
      'DIAMBIL',
    ]);
  });

  it('UT-10: enforces recount and discrepancy reason at DIKEMAS', () => {
    expect(() =>
      validateDikemasRecount([{ itemId: '1', jumlahItemTerima: 15, jumlahItemKemas: null }]),
    ).toThrowError('wajib diisi');

    expect(() =>
      validateDikemasRecount([
        { itemId: '1', jumlahItemTerima: 15, jumlahItemKemas: 14, alasanSelisih: '' },
      ]),
    ).toThrowError('Alasan selisih');

    expect(
      validateDikemasRecount([
        {
          itemId: '1',
          jumlahItemTerima: 15,
          jumlahItemKemas: 14,
          alasanSelisih: 'Tertinggal di setrika',
        },
      ]),
    ).toEqual({ hasDiscrepancy: true });
  });

  it('validates handover outlet isolation & full payment and generates deterministic QR payload', () => {
    expect(() =>
      validateHandover({ orderOutletId: 'out-1', deviceOutletId: 'out-2', paymentStatus: 'LUNAS' }),
    ).toThrowError('outlet tempat order dibuat');
    expect(() =>
      validateHandover({ orderOutletId: 'out-1', deviceOutletId: 'out-1', paymentStatus: 'DP' }),
    ).toThrowError('belum lunas');

    const { orderCode, qrPayload } = buildOrderCodeAndQr({
      outletCode: 'OUT1',
      dateYmd: '20261203',
      dailySeq: 42,
    });
    expect(orderCode).toBe('OUT1-20261203-0042');
    expect(qrPayload.startsWith('OUT1-20261203-0042-')).toBe(true);
  });

  it('UT-11 & UT-12: computes shift cash variance and actual HPP', () => {
    expect(
      calculateShiftCash({
        modalAwal: 300000,
        totalTunaiMasuk: 1250000,
        totalKasKecil: 50000,
        kasFisik: 1485000,
      }),
    ).toEqual({ kasSistem: 1500000, selisihKas: -15000 });

    expect(
      calculateActualHpp({
        nilaiStokAwal: 2000000,
        nilaiPembelian: 1000000,
        nilaiStokAkhirOpname: 1800000,
      }),
    ).toBe(1200000);
  });

  it('UT-13: resolves position attribution (auto, multi-choice, fallback)', () => {
    const team = [
      { posisiId: 'kasir', pegawaiId: 'p1', nama: 'Rina' },
      { posisiId: 'cuci', pegawaiId: 'p2', nama: 'Budi' },
      { posisiId: 'cuci', pegawaiId: 'p3', nama: 'Andi' },
    ];
    expect(resolvePositionAttribution(team, 'kasir')).toEqual({
      mode: 'AUTO',
      pegawaiId: 'p1',
      nama: 'Rina',
    });
    expect(resolvePositionAttribution(team, 'cuci').mode).toBe('CHOOSE_FROM_POSITION');
    expect(resolvePositionAttribution(team, 'kemas').mode).toBe('FALLBACK_ALL_TEAM');
  });
});
