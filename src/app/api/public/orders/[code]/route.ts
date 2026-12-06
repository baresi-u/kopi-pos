import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { AppError, fail } from '@/lib/errors';
import { applyMidtransStatus } from '@/lib/orders';
import { fetchTransactionStatus, midtransEnabled } from '@/lib/midtrans';

const load = (code: string) =>
  db.order.findUnique({
    where: { code },
    include: { items: { orderBy: { name: 'asc' } }, branch: true },
  });

/** Status pesanan untuk halaman pelacakan customer (polling). */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const first = await load(code);
    if (!first) throw new AppError('Pesanan tidak ditemukan', 404);
    let order = first;

    // Cadangan jika webhook Midtrans terlambat: tanya langsung status transaksi.
    if (order.status === 'PENDING_PAYMENT' && midtransEnabled()) {
      try {
        const n = await fetchTransactionStatus(order.code);
        if (n) {
          await applyMidtransStatus(order, n);
          order = (await load(code)) ?? order;
        }
      } catch (e) {
        console.error('cek status Midtrans gagal', e);
      }
    }

    return NextResponse.json({
      code: order.code,
      status: order.status,
      branch: order.branch.name,
      tableLabel: order.tableLabel,
      customerName: order.customerName,
      subtotal: order.subtotal,
      tax: order.tax,
      total: order.total,
      paymentMethod: order.paymentMethod,
      paidAt: order.paidAt?.toISOString() ?? null,
      paymentUrl: order.status === 'PENDING_PAYMENT' ? order.paymentUrl : null,
      items: order.items.map((i) => ({ name: i.name, qty: i.qty, price: i.price, note: i.note })),
    });
  } catch (e) {
    return fail(e);
  }
}
