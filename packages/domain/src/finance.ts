/** Calculates expected system cash and shift variance without tolerance thresholds. */
export function calculateShiftCash(params: {
  modalAwal: number;
  totalTunaiMasuk: number;
  totalKasKecil: number;
  kasFisik: number;
}): { kasSistem: number; selisihKas: number } {
  const kasSistem = params.modalAwal + params.totalTunaiMasuk - params.totalKasKecil;
  const selisihKas = params.kasFisik - kasSistem;
  return { kasSistem, selisihKas };
}

/** Calculates actual material COGS (HPP) from opening stock, purchases, and closing opname stock. */
export function calculateActualHpp(params: {
  nilaiStokAwal: number;
  nilaiPembelian: number;
  nilaiStokAkhirOpname: number;
}): number {
  return Math.max(0, params.nilaiStokAwal + params.nilaiPembelian - params.nilaiStokAkhirOpname);
}
