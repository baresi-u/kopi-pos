import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { AppError, fail } from '@/lib/errors';
import { midtransEnabled } from '@/lib/midtrans';
import { markOrderPaid } from '@/lib/orders';
import type { PaymentMethod } from '@prisma/client';

const ALLOWED: PaymentMethod[] = ['QRIS', 'GOPAY', 'BANK_TRANSFER'];

/** Simulasi pembayaran. HANYA aktif jika MIDTRANS_SERVER_KEY kosong (mode uji tanpa Midtrans). */
export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    if (midtransEnabled()) throw new AppError('Simulasi dinonaktifkan karena Midtrans aktif', 403);
    const { code } = await params;
    const body = await req.json().catch(() => ({}));
    const method = ALLOWED.includes(body.method) ? (body.method as PaymentMethod) : 'QRIS';

    const order = await db.order.findUnique({ where: { code } });
    if (!order) throw new AppError('Pesanan tidak ditemukan', 404);
    const ok = await markOrderPaid(order.id, method, 'simulasi');
    if (!ok) throw new AppError('Pesanan ini tidak sedang menunggu pembayaran');
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
