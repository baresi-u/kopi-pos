import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, assertBranchAccess } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { POS_ROLES } from '@/lib/roles';

/** Hanya pesanan yang belum dibayar yang boleh dibatalkan. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await apiSession(POS_ROLES);
    const { id } = await params;
    const order = await db.order.findUnique({ where: { id } });
    if (!order) throw new AppError('Pesanan tidak ditemukan', 404);
    assertBranchAccess(s, order.branchId);

    const res = await db.order.updateMany({
      where: { id, status: { in: ['AWAITING_CASH', 'PENDING_PAYMENT'] } },
      data: { status: 'CANCELLED' },
    });
    if (res.count === 0) throw new AppError('Pesanan yang sudah dibayar tidak bisa dibatalkan di sini');
    await logActivity(s, 'ORDER_CANCEL', order.code, order.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
