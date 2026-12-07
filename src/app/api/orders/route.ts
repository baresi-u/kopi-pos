import { NextResponse } from 'next/server';
import { apiSession, assertCoffeeShop } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { POS_ROLES } from '@/lib/roles';
import { cleanText, createOrder, parseLines, startOnlinePayment } from '@/lib/orders';
import { db } from '@/lib/db';

/** Kasir membuat pesanan. pay: CASH | CARD (langsung lunas) atau ONLINE (QRIS/GoPay/Bank via Midtrans). */
export async function POST(req: Request) {
  try {
    const s = await apiSession(POS_ROLES);
    assertCoffeeShop(s);
    if (!s.branchId) throw new AppError('Akun belum terhubung ke cabang', 403);
    const body = await req.json().catch(() => ({}));

    const lines = parseLines(body.lines);
    const customerName = cleanText(body.customerName, 40) || 'Customer';
    const tableId = typeof body.tableId === 'string' && body.tableId ? body.tableId : null;
    const pay = body.pay;
    if (pay !== 'CASH' && pay !== 'CARD' && pay !== 'ONLINE') throw new AppError('Metode pembayaran tidak valid');

    const order = await createOrder({
      branchId: s.branchId,
      tableId,
      customerName,
      source: 'CASHIER',
      lines,
      createdById: s.id,
      status: 'PENDING_PAYMENT',
      paidNow: pay === 'ONLINE' ? undefined : { method: pay, confirmedById: s.id },
    });

    let paymentUrl: string | null = null;
    if (pay === 'ONLINE') {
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
    } else {
      await logActivity(s, 'ORDER_PAID', `${order.code} ${pay} Rp${order.total}`);
    }

    return NextResponse.json({
      ok: true,
      order: { id: order.id, code: order.code, total: order.total, status: order.status },
      paymentUrl,
    });
  } catch (e) {
    return fail(e);
  }
}
