import crypto from 'crypto';
import type { OrderSource, OrderStatus, PaymentMethod, Prisma, Station } from '@prisma/client';
import { db } from './db';
import { AppError } from './errors';
import {
  MidtransNotification,
  createSnap,
  mapPaymentType,
  midtransEnabled,
  paymentDetailOf,
} from './midtrans';
import { wibKey } from './format';
import { isOpenNow } from './hours';

export type CartLine = { menuItemId: string; qty: number; note?: string };

export const appUrl = () => (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');

export function calcTotals(subtotal: number) {
  const rate = Number(process.env.TAX_RATE || 0);
  const tax = rate > 0 ? Math.round(subtotal * rate) : 0;
  return { tax, total: subtotal + tax };
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randomChars(n: number) {
  const bytes = crypto.randomBytes(n);
  let out = '';
  for (let i = 0; i < n; i++) out += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  return out;
}

/** Contoh: JKT-261206-K7M3QX2P (kode acak cukup panjang agar tidak bisa ditebak). */
export function generateOrderCode(branchCode: string) {
  const d = wibKey(new Date()).replace(/-/g, '').slice(2);
  return `${branchCode}-${d}-${randomChars(8)}`;
}

export function cleanText(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '';
}

export function parseLines(raw: unknown): CartLine[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new AppError('Keranjang masih kosong');
  if (raw.length > 40) throw new AppError('Terlalu banyak item dalam satu pesanan');
  const merged = new Map<string, CartLine>();
  for (const r of raw) {
    const id = typeof r?.menuItemId === 'string' ? r.menuItemId : '';
    const qty = Number(r?.qty);
    if (!id || !Number.isInteger(qty) || qty < 1 || qty > 50) throw new AppError('Jumlah item tidak valid');
    const note = cleanText(r?.note, 100) || undefined;
    const key = `${id}|${note ?? ''}`;
    const ex = merged.get(key);
    if (ex) ex.qty = Math.min(50, ex.qty + qty);
    else merged.set(key, { menuItemId: id, qty, note });
  }
  return [...merged.values()];
}

export async function createOrder(opts: {
  branchId: string;
  tableId?: string | null;
  customerName: string;
  source: OrderSource;
  lines: CartLine[];
  createdById?: string;
  /** Jika diisi, pesanan langsung berstatus PAID dengan metode ini (kasir menerima tunai/kartu). */
  paidNow?: { method: PaymentMethod; confirmedById?: string };
  status: OrderStatus;
}) {
  const branch = await db.branch.findUnique({ where: { id: opts.branchId } });
  if (!branch) throw new AppError('Cabang tidak ditemukan', 404);
  if (branch.type !== 'COFFEE_SHOP') throw new AppError('Pesanan hanya untuk cabang coffee shop');
  if (opts.source === 'CUSTOMER_QR' && branch.enforceHours && !isOpenNow(branch.openTime, branch.closeTime)) {
    throw new AppError(`Maaf, kami sedang tutup. Jam buka ${branch.openTime}–${branch.closeTime} WIB.`);
  }

  let tableLabel: string | null = null;
  let tableId: string | null = null;
  if (opts.tableId) {
    const t = await db.table.findUnique({ where: { id: opts.tableId } });
    if (!t || t.branchId !== branch.id) throw new AppError('Meja tidak valid');
    tableId = t.id;
    tableLabel = t.number;
  }

  const menus = await db.menuItem.findMany({
    where: { id: { in: opts.lines.map((l) => l.menuItemId) }, branchId: branch.id },
  });
  const byId = new Map(menus.map((m) => [m.id, m]));

  let subtotal = 0;
  const items: Prisma.OrderItemCreateWithoutOrderInput[] = [];
  for (const l of opts.lines) {
    const m = byId.get(l.menuItemId);
    if (!m) throw new AppError('Ada menu yang tidak ditemukan di cabang ini');
    if (m.stockStatus === 'SOLD_OUT') throw new AppError(`Maaf, "${m.name}" sedang habis`);
    subtotal += m.price * l.qty;
    items.push({
      menuItem: { connect: { id: m.id } },
      name: m.name,
      price: m.price,
      qty: l.qty,
      note: l.note,
      station: m.station,
    });
  }
  const { tax, total } = calcTotals(subtotal);
  const now = new Date();

  return db.order.create({
    data: {
      code: generateOrderCode(branch.code),
      branch: { connect: { id: branch.id } },
      ...(tableId ? { table: { connect: { id: tableId } } } : {}),
      tableLabel,
      customerName: opts.customerName,
      source: opts.source,
      status: opts.paidNow ? 'PAID' : opts.status,
      subtotal,
      tax,
      total,
      createdById: opts.createdById,
      ...(opts.paidNow
        ? {
            paymentMethod: opts.paidNow.method,
            paidAt: now,
            confirmedById: opts.paidNow.confirmedById,
          }
        : {}),
      items: { create: items },
    },
    include: { items: true },
  });
}

/** Membuat link pembayaran online. Tanpa MIDTRANS_SERVER_KEY dipakai halaman simulasi. */
export async function startOnlinePayment(order: {
  id: string;
  code: string;
  total: number;
  tax: number;
  customerName: string;
  items: { id: string; name: string; price: number; qty: number }[];
}) {
  if (!midtransEnabled()) {
    const paymentUrl = `${appUrl()}/pay-sim/${order.code}`;
    await db.order.update({ where: { id: order.id }, data: { paymentUrl } });
    return paymentUrl;
  }
  const lines = order.items.map((i) => ({ id: i.id, name: i.name, price: i.price, qty: i.qty }));
  if (order.tax > 0) lines.push({ id: 'tax', name: 'Pajak', price: order.tax, qty: 1 });
  const snap = await createSnap({
    orderId: order.code,
    amount: order.total,
    customerName: order.customerName,
    items: lines,
    finishUrl: `${appUrl()}/track/${order.code}`,
  });
  await db.order.update({
    where: { id: order.id },
    data: { snapToken: snap.token, paymentUrl: snap.redirectUrl },
  });
  return snap.redirectUrl;
}

/** Idempotent: hanya berhasil jika pesanan masih menunggu pembayaran. */
export async function markOrderPaid(
  orderId: string,
  method: PaymentMethod,
  detail?: string,
  confirmedById?: string,
) {
  const res = await db.order.updateMany({
    where: { id: orderId, status: { in: ['PENDING_PAYMENT', 'AWAITING_CASH'] } },
    data: {
      status: 'PAID',
      paymentMethod: method,
      paymentDetail: detail,
      paidAt: new Date(),
      confirmedById,
    },
  });
  return res.count > 0;
}

/** Terapkan status transaksi Midtrans (dari webhook atau pengecekan status) ke pesanan. */
export async function applyMidtransStatus(
  order: { id: string; total: number; status: OrderStatus },
  n: MidtransNotification,
) {
  // Pastikan nominal sama dengan total pesanan di database (cegah manipulasi).
  if (Math.round(parseFloat(n.gross_amount)) !== order.total) {
    console.error('Midtrans gross_amount tidak cocok', n.order_id, n.gross_amount, order.total);
    return 'mismatch' as const;
  }
  const ts = n.transaction_status;
  const paid = ts === 'settlement' || (ts === 'capture' && (n.fraud_status ?? 'accept') === 'accept');
  if (paid) {
    await markOrderPaid(order.id, mapPaymentType(n.payment_type), paymentDetailOf(n));
    return 'paid' as const;
  }
  if (ts === 'deny' || ts === 'cancel' || ts === 'expire' || ts === 'failure') {
    await db.order.updateMany({
      where: { id: order.id, status: 'PENDING_PAYMENT' },
      data: { status: 'CANCELLED' },
    });
    return 'cancelled' as const;
  }
  return 'pending' as const;
}

/** Order yang sudah dibayar dan sedang diproses untuk station tertentu. */
export async function stationOrders(branchId: string, station: Station) {
  const doneField = station === 'BAR' ? 'barDoneAt' : 'kitchenDoneAt';
  const orders = await db.order.findMany({
    where: {
      branchId,
      status: 'PAID',
      [doneField]: null,
      items: { some: { station } },
    },
    orderBy: { paidAt: 'asc' },
    include: { items: { where: { station }, orderBy: { name: 'asc' } } },
    take: 60,
  });
  return orders.map((o) => ({
    id: o.id,
    code: o.code,
    tableLabel: o.tableLabel,
    customerName: o.customerName,
    paymentMethod: o.paymentMethod,
    paidAt: o.paidAt?.toISOString() ?? null,
    printed: station === 'BAR' ? !!o.barPrintedAt : !!o.kitchenPrintedAt,
    items: o.items.map((i) => ({ id: i.id, name: i.name, qty: i.qty, note: i.note })),
  }));
}
