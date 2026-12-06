import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { POS_ROLES } from '@/lib/roles';
import { startOfWibDay, todayKey } from '@/lib/format';

/** Daftar untuk layar kasir: pesanan customer yang menunggu bayar di kasir + pesanan terbaru hari ini. */
export async function GET() {
  try {
    const s = await apiSession(POS_ROLES);
    if (!s.branchId) throw new AppError('Akun belum terhubung ke cabang', 403);

    const [awaiting, recent] = await Promise.all([
      db.order.findMany({
        where: { branchId: s.branchId, status: 'AWAITING_CASH' },
        orderBy: { createdAt: 'asc' },
        include: { items: true },
        take: 50,
      }),
      db.order.findMany({
        where: {
          branchId: s.branchId,
          status: { in: ['PAID', 'COMPLETED'] },
          paidAt: { gte: startOfWibDay(todayKey()) },
        },
        orderBy: { paidAt: 'desc' },
        take: 10,
      }),
    ]);

    return NextResponse.json({
      awaiting: awaiting.map((o) => ({
        id: o.id,
        code: o.code,
        tableLabel: o.tableLabel,
        customerName: o.customerName,
        total: o.total,
        createdAt: o.createdAt.toISOString(),
        summary: o.items.map((i) => `${i.qty}x ${i.name}`).join(', '),
      })),
      recent: recent.map((o) => ({
        id: o.id,
        code: o.code,
        tableLabel: o.tableLabel,
        customerName: o.customerName,
        total: o.total,
        paymentMethod: o.paymentMethod,
        paidAt: o.paidAt?.toISOString() ?? null,
      })),
    });
  } catch (e) {
    return fail(e);
  }
}
