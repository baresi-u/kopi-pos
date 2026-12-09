import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { WORKSHOP_WORK_ROLES } from '@/lib/roles';
import { isLocked, jobTotals, loadJob } from '@/lib/workshop';

type Ctx = { params: Promise<{ id: string; itemId: string }> };

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const s = await apiSession(WORKSHOP_WORK_ROLES);
    const { id, itemId } = await params;
    const job = await loadJob(s, id);
    if (isLocked(job.status)) throw new AppError('Order ini sudah ditutup');
    const item = job.items.find((i) => i.id === itemId);
    if (!item) throw new AppError('Item tidak ditemukan', 404);

    // Jangan sampai total turun di bawah uang yang sudah dibayar.
    const t = jobTotals(job);
    if (t.total - item.price * item.qty < t.paid) {
      throw new AppError('Item tidak bisa dihapus karena total akan lebih kecil dari pembayaran yang sudah masuk');
    }
    await db.$transaction(async (tx) => {
      await tx.workshopJobItem.delete({ where: { id: itemId } });
      if (item.partId) await tx.sparePart.update({ where: { id: item.partId }, data: { stock: { increment: item.qty } } });
    });
    await logActivity(s, 'JOB_ITEM_DEL', `${job.code} · ${item.name}`, job.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
