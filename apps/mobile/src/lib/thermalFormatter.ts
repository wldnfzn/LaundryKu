import { BRAND_CONFIG } from '@laundryku/domain';

export interface PrintableOrder {
  outletName: string;
  orderCode: string;
  qrPayload: string;
  customerName: string;
  cashierName: string;
  shiftName: string;
  speedTag: string;
  totalWeightKg: number | null;
  totalPieces: number;
  estimatedDoneText: string;
  subtotal: number;
  totalDiskon: number;
  totalAkhir: number;
  totalTerbayar: number;
}

export function formatReceiptText(order: PrintableOrder): string {
  const sisa = Math.max(0, order.totalAkhir - order.totalTerbayar);
  return [
    '================================',
    `  ${BRAND_CONFIG.name.toUpperCase()} - ${order.outletName}`,
    '================================',
    `Order : ${order.orderCode}`,
    `Kasir : ${order.cashierName} (${order.shiftName})`,
    `Plg   : ${order.customerName}`,
    '--------------------------------',
    `Berat : ${order.totalWeightKg ?? '-'} kg | ${order.totalPieces} pcs`,
    `Subtotal     : Rp ${order.subtotal.toLocaleString('id-ID')}`,
    `Diskon       : -Rp ${order.totalDiskon.toLocaleString('id-ID')}`,
    `TOTAL AKHIR  : Rp ${order.totalAkhir.toLocaleString('id-ID')}`,
    `Dibayar      : Rp ${order.totalTerbayar.toLocaleString('id-ID')}`,
    `SISA TAGIHAN : Rp ${sisa.toLocaleString('id-ID')}`,
    '--------------------------------',
    `Est. Selesai : ${order.estimatedDoneText}`,
    '================================',
  ].join('\n');
}

export function formatQrLabelText(order: PrintableOrder, bagIndex = 1, bagTotal = 1): string {
  const urgent = order.speedTag === 'Express' || order.speedTag === 'Quick';
  const banner = urgent ? `[ ** ${order.speedTag.toUpperCase()} ** ]` : `[ ${order.speedTag} ]`;
  return [
    '================================',
    `       ${banner}`,
    '================================',
    `[QR:${order.qrPayload}]`,
    `    ${order.qrPayload}`,
    '--------------------------------',
    `Pelanggan : ${order.customerName}`,
    `Berat/Pcs : ${order.totalWeightKg ?? '-'} kg / ${order.totalPieces} pcs`,
    `Est. Sls  : ${order.estimatedDoneText}`,
    `Kantong   : ${bagIndex} dari ${bagTotal}`,
    '================================',
  ].join('\n');
}
