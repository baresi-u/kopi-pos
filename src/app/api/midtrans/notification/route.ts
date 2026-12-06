import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { MidtransNotification, midtransEnabled, verifySignature } from '@/lib/midtrans';
import { applyMidtransStatus } from '@/lib/orders';

/**
 * Webhook Midtrans (HTTP Notification URL). Daftarkan di dashboard Midtrans:
 *   https://DOMAIN-ANDA/api/midtrans/notification
 * Pesanan baru dikirim ke bar & kitchen HANYA setelah status settlement/capture(accept) terverifikasi di sini.
 */
export async function POST(req: Request) {
  if (!midtransEnabled()) return NextResponse.json({ error: 'Midtrans tidak aktif' }, { status: 503 });

  const n = (await req.json().catch(() => null)) as MidtransNotification | null;
  if (!n || !verifySignature(n)) {
    return NextResponse.json({ error: 'Signature tidak valid' }, { status: 403 });
  }

  const order = await db.order.findUnique({ where: { code: n.order_id } });
  if (!order) return NextResponse.json({ ok: true }); // order tidak dikenal: abaikan agar Midtrans tidak mengulang terus

  const result = await applyMidtransStatus(order, n);
  return NextResponse.json({ ok: true, result });
}
