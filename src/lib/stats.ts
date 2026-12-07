import type { Prisma } from '@prisma/client';
import { db } from './db';
import {
  addDaysKey,
  addMonthsKey,
  fmtDayLabel,
  fmtMonthLabel,
  startOfWibDay,
  startOfWibMonth,
  todayKey,
  wibKey,
  wibMonthKey,
} from './format';

export type BranchLite = { id: string; code: string; name: string };
export type UnitLite = BranchLite & { type: 'COFFEE_SHOP' | 'HQ' | 'WORKSHOP'; city: string };

/**
 * Cabang coffee shop (yang punya penjualan). Dengan onlyId hanya unit itu.
 * Pusat dan Bengkel tidak ikut laporan penjualan coffee shop.
 */
export async function getBranches(onlyId?: string | null): Promise<BranchLite[]> {
  return db.branch.findMany({
    where: onlyId ? { id: onlyId, type: 'COFFEE_SHOP' } : { type: 'COFFEE_SHOP' },
    orderBy: { name: 'asc' },
    select: { id: true, code: true, name: true },
  });
}

/** Semua unit (coffee shop, Pusat, Bengkel) untuk pilihan penempatan akun. */
export async function getUnits(): Promise<UnitLite[]> {
  const rows = await db.branch.findMany({
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
    select: { id: true, code: true, name: true, type: true, city: true },
  });
  return rows as UnitLite[];
}

type PaidRow = { branchId: string; total: number; paymentMethod: string | null; paidAt: Date | null };

async function paidRows(from: Date, to: Date, branchId?: string | null): Promise<PaidRow[]> {
  const where: Prisma.OrderWhereInput = {
    paidAt: { gte: from, lt: to },
    status: { not: 'CANCELLED' },
    ...(branchId ? { branchId } : {}),
  };
  return db.order.findMany({
    where,
    select: { branchId: true, total: true, paymentMethod: true, paidAt: true },
  });
}

export type SeriesPoint = { key: string; label: string } & Record<string, number | string>;

/** Penjualan harian 30 hari terakhir, satu kolom per cabang (kunci = kode cabang). */
export async function dailySeries(branches: BranchLite[], days = 30): Promise<SeriesPoint[]> {
  const today = todayKey();
  const first = addDaysKey(today, -(days - 1));
  const rows = await paidRows(startOfWibDay(first), startOfWibDay(addDaysKey(today, 1)), branches.length === 1 ? branches[0].id : undefined);
  const codeOf = new Map(branches.map((b) => [b.id, b.code]));
  const points: SeriesPoint[] = [];
  const idx = new Map<string, SeriesPoint>();
  for (let i = 0; i < days; i++) {
    const key = addDaysKey(first, i);
    const p: SeriesPoint = { key, label: fmtDayLabel(key) };
    for (const b of branches) p[b.code] = 0;
    points.push(p);
    idx.set(key, p);
  }
  for (const r of rows) {
    const code = codeOf.get(r.branchId);
    if (!code || !r.paidAt) continue;
    const p = idx.get(wibKey(r.paidAt));
    if (p) p[code] = (p[code] as number) + r.total;
  }
  return points;
}

/** Penjualan bulanan 12 bulan terakhir, satu kolom per cabang. */
export async function monthlySeries(branches: BranchLite[], months = 12): Promise<SeriesPoint[]> {
  const thisMonth = wibMonthKey(new Date());
  const first = addMonthsKey(thisMonth, -(months - 1));
  const rows = await paidRows(
    startOfWibMonth(first),
    startOfWibMonth(addMonthsKey(thisMonth, 1)),
    branches.length === 1 ? branches[0].id : undefined,
  );
  const codeOf = new Map(branches.map((b) => [b.id, b.code]));
  const points: SeriesPoint[] = [];
  const idx = new Map<string, SeriesPoint>();
  for (let i = 0; i < months; i++) {
    const key = addMonthsKey(first, i);
    const p: SeriesPoint = { key, label: fmtMonthLabel(key) };
    for (const b of branches) p[b.code] = 0;
    points.push(p);
    idx.set(key, p);
  }
  for (const r of rows) {
    const code = codeOf.get(r.branchId);
    if (!code || !r.paidAt) continue;
    const p = idx.get(wibMonthKey(r.paidAt));
    if (p) p[code] = (p[code] as number) + r.total;
  }
  return points;
}

export type CashRow = {
  branchId: string;
  cash: number;
  nonCash: number;
  orders: number;
};

/** Kas tunai vs non-tunai per cabang untuk rentang waktu (null = sejak awal). */
export async function cashSummary(
  branches: BranchLite[],
  range: { from?: Date; to?: Date } = {},
): Promise<Map<string, CashRow>> {
  const grouped = await db.order.groupBy({
    by: ['branchId', 'paymentMethod'],
    where: {
      paidAt: { not: null, ...(range.from ? { gte: range.from } : {}), ...(range.to ? { lt: range.to } : {}) },
      status: { not: 'CANCELLED' },
      branchId: { in: branches.map((b) => b.id) },
    },
    _sum: { total: true },
    _count: { _all: true },
  });
  const out = new Map<string, CashRow>();
  for (const b of branches) out.set(b.id, { branchId: b.id, cash: 0, nonCash: 0, orders: 0 });
  for (const g of grouped) {
    const row = out.get(g.branchId);
    if (!row) continue;
    const sum = g._sum.total ?? 0;
    if (g.paymentMethod === 'CASH') row.cash += sum;
    else row.nonCash += sum;
    row.orders += g._count._all;
  }
  return out;
}

export function periodBounds() {
  const today = todayKey();
  return {
    today,
    todayFrom: startOfWibDay(today),
    todayTo: startOfWibDay(addDaysKey(today, 1)),
    monthFrom: startOfWibMonth(today.slice(0, 7)),
    monthTo: startOfWibMonth(addMonthsKey(today.slice(0, 7), 1)),
  };
}

export const sumTotals = (rows: Map<string, CashRow>) => {
  let cash = 0;
  let nonCash = 0;
  let orders = 0;
  rows.forEach((r) => {
    cash += r.cash;
    nonCash += r.nonCash;
    orders += r.orders;
  });
  return { cash, nonCash, orders, total: cash + nonCash };
};

/** Pembayaran per metode untuk rentang waktu & cabang. */
export async function byMethod(branchIds: string[], from: Date, to: Date) {
  const grouped = await db.order.groupBy({
    by: ['paymentMethod'],
    where: { paidAt: { gte: from, lt: to }, status: { not: 'CANCELLED' }, branchId: { in: branchIds } },
    _sum: { total: true },
    _count: { _all: true },
    orderBy: { _sum: { total: 'desc' } },
  });
  return grouped.map((g) => ({
    method: g.paymentMethod ?? 'OTHER',
    total: g._sum.total ?? 0,
    orders: g._count._all,
  }));
}

export async function topMenu(branchIds: string[], from: Date, to: Date, take = 5) {
  const grouped = await db.orderItem.groupBy({
    by: ['name'],
    where: {
      order: { paidAt: { gte: from, lt: to }, status: { not: 'CANCELLED' }, branchId: { in: branchIds } },
    },
    _sum: { qty: true },
    orderBy: { _sum: { qty: 'desc' } },
    take,
  });
  return grouped.map((g) => ({ name: g.name, qty: g._sum.qty ?? 0 }));
}

export type DayLogRow = { branchId: string; orders: number; total: number; cash: number; nonCash: number };

/** Rekap per hari (WIB) untuk satu tanggal. */
export async function dayLog(branches: BranchLite[], dateKey: string): Promise<DayLogRow[]> {
  const map = await cashSummary(branches, {
    from: startOfWibDay(dateKey),
    to: startOfWibDay(addDaysKey(dateKey, 1)),
  });
  return branches.map((b) => {
    const r = map.get(b.id)!;
    return { branchId: b.id, orders: r.orders, total: r.cash + r.nonCash, cash: r.cash, nonCash: r.nonCash };
  });
}

/** Rekap per bulan untuk N bulan terakhir (terbaru dulu). */
export async function monthLog(branches: BranchLite[], months = 12) {
  const thisMonth = wibMonthKey(new Date());
  const result: { month: string; rows: DayLogRow[] }[] = [];
  for (let i = 0; i < months; i++) {
    const key = addMonthsKey(thisMonth, -i);
    const map = await cashSummary(branches, {
      from: startOfWibMonth(key),
      to: startOfWibMonth(addMonthsKey(key, 1)),
    });
    result.push({
      month: key,
      rows: branches.map((b) => {
        const r = map.get(b.id)!;
        return { branchId: b.id, orders: r.orders, total: r.cash + r.nonCash, cash: r.cash, nonCash: r.nonCash };
      }),
    });
  }
  return result;
}

export async function activityOnDay(dateKey: string, branchIds?: string[]) {
  return db.activityLog.findMany({
    where: {
      createdAt: { gte: startOfWibDay(dateKey), lt: startOfWibDay(addDaysKey(dateKey, 1)) },
      ...(branchIds ? { OR: [{ branchId: { in: branchIds } }, { branchId: null }] } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
}
