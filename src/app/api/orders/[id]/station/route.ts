import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, assertBranchAccess } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';

/** Bar / kitchen menandai tiket sudah dicetak ("printed") atau selesai dibuat ("done"). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await apiSession();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const station = body.station;
    const action = body.action;
    if (station !== 'BAR' && station !== 'KITCHEN') throw new AppError('Station tidak valid');
    if (action !== 'printed' && action !== 'done') throw new AppError('Aksi tidak valid');

    const order = await db.order.findUnique({ where: { id }, include: { items: { select: { station: true } } } });
    if (!order) throw new AppError('Pesanan tidak ditemukan', 404);
    assertBranchAccess(s, order.branchId);
    if (order.status !== 'PAID') throw new AppError('Pesanan belum dibayar atau sudah selesai');

    const now = new Date();
    const data =
      station === 'BAR'
        ? action === 'printed'
          ? { barPrintedAt: order.barPrintedAt ?? now }
          : { barDoneAt: now, barPrintedAt: order.barPrintedAt ?? now }
        : action === 'printed'
          ? { kitchenPrintedAt: order.kitchenPrintedAt ?? now }
          : { kitchenDoneAt: now, kitchenPrintedAt: order.kitchenPrintedAt ?? now };
    await db.order.update({ where: { id }, data });

    if (action === 'done') {
      const fresh = await db.order.findUnique({ where: { id } });
      const hasBar = order.items.some((i) => i.station === 'BAR');
      const hasKitchen = order.items.some((i) => i.station === 'KITCHEN');
      if (fresh && (!hasBar || fresh.barDoneAt) && (!hasKitchen || fresh.kitchenDoneAt)) {
        await db.order.update({ where: { id }, data: { status: 'COMPLETED' } });
      }
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
