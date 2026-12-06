import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { AppError, clientIp, fail, rateLimit } from '@/lib/errors';
import { cleanText, createOrder, parseLines, startOnlinePayment } from '@/lib/orders';

/**
 * Customer memesan dari QR meja.
 * payMode ONLINE  -> status PENDING_PAYMENT, baru diproses bar/kitchen setelah pembayaran berhasil (webhook).
 * payMode CASHIER -> status AWAITING_CASH, diproses setelah kasir mengonfirmasi pembayaran.
 */
export async function POST(req: Request) {
  try {
    if (!rateLimit(`order:${clientIp(req)}`, 10, 60 * 1000)) {
      throw new AppError('Terlalu banyak pesanan, tunggu sebentar', 429);
    }
    const body = await req.json().catch(() => ({}));
    const token = typeof body.token === 'string' ? body.token : '';
    const table = token ? await db.table.findUnique({ where: { qrToken: token } }) : null;
    if (!table) throw new AppError('QR meja tidak valid', 404);

    const customerName = cleanText(body.customerName, 40);
    if (customerName.length < 2) throw new AppError('Isi nama Anda terlebih dahulu');
    const lines = parseLines(body.lines);
    const payMode = body.payMode === 'CASHIER' ? 'CASHIER' : body.payMode === 'ONLINE' ? 'ONLINE' : null;
    if (!payMode) throw new AppError('Pilih cara pembayaran');

    const order = await createOrder({
      branchId: table.branchId,
      tableId: table.id,
      customerName,
      source: 'CUSTOMER_QR',
      lines,
      status: payMode === 'ONLINE' ? 'PENDING_PAYMENT' : 'AWAITING_CASH',
    });

    let paymentUrl: string | null = null;
    if (payMode === 'ONLINE') {
      try {
        paymentUrl = await startOnlinePayment({
          id: order.id,
          code: order.code,
          total: order.total,
          tax: order.tax,
          customerName: order.customerName,
          items: order.items.map((i) => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
        });
      } catch (e) {
        await db.order.update({ where: { id: order.id }, data: { status: 'CANCELLED' } });
        throw e;
      }
    }
    return NextResponse.json({ ok: true, code: order.code, paymentUrl });
  } catch (e) {
    return fail(e);
  }
}
