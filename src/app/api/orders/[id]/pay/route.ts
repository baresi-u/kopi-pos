import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, assertBranchAccess } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { POS_ROLES } from '@/lib/roles';
import { markOrderPaid } from '@/lib/orders';

/** Kasir mengonfirmasi pembayaran tunai / kartu untuk pesanan yang memilih "bayar di kasir". */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await apiSession(POS_ROLES);
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const method = body.method;
    if (method !== 'CASH' && method !== 'CARD') throw new AppError('Metode pembayaran tidak valid');

    const order = await db.order.findUnique({ where: { id } });
    if (!order) throw new AppError('Pesanan tidak ditemukan', 404);
    assertBranchAccess(s, order.branchId);
    if (order.status !== 'AWAITING_CASH') {
      throw new AppError('Hanya pesanan "bayar di kasir" yang bisa dikonfirmasi manual');
    }

    const ok = await markOrderPaid(order.id, method, undefined, s.id);
    if (!ok) throw new AppError('Pesanan sudah diproses');
    await logActivity(s, 'ORDER_PAID', `${order.code} ${method} Rp${order.total}`, order.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
