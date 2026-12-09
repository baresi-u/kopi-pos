import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { WORKSHOP_WORK_ROLES } from '@/lib/roles';
import { cleanText } from '@/lib/orders';
import { isLocked, loadJob } from '@/lib/workshop';

type Ctx = { params: Promise<{ id: string }> };

/** Tambah jasa (harga bebas, custom) atau sparepart (harga & stok dari daftar). */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const s = await apiSession(WORKSHOP_WORK_ROLES);
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const job = await loadJob(s, id);
    if (isLocked(job.status)) throw new AppError('Order ini sudah ditutup');

    const qty = Number(body.qty ?? 1);
    if (!Number.isInteger(qty) || qty < 1 || qty > 999) throw new AppError('Jumlah tidak valid');

    if (body.kind === 'PART') {
      const partId = typeof body.partId === 'string' ? body.partId : '';
      await db.$transaction(async (tx) => {
        const part = await tx.sparePart.findUnique({ where: { id: partId } });
        if (!part || part.branchId !== job.branchId || !part.active) throw new AppError('Sparepart tidak ditemukan');
        const res = await tx.sparePart.updateMany({
          where: { id: part.id, stock: { gte: qty } },
          data: { stock: { decrement: qty } },
        });
        if (res.count === 0) throw new AppError(`Stok "${part.name}" tidak cukup (sisa ${part.stock} ${part.unit})`);
        await tx.workshopJobItem.create({
          data: { jobId: job.id, kind: 'PART', name: part.name, price: part.price, qty, partId: part.id },
        });
      });
    } else if (body.kind === 'SERVICE') {
      const name = cleanText(body.name, 80);
      const price = Number(body.price);
      if (name.length < 2) throw new AppError('Isi nama jasa / pekerjaan');
      if (!Number.isInteger(price) || price < 0 || price > 1_000_000_000) throw new AppError('Harga tidak valid');
      await db.workshopJobItem.create({ data: { jobId: job.id, kind: 'SERVICE', name, price, qty } });
    } else {
      throw new AppError('Jenis item tidak valid');
    }
    await logActivity(s, 'JOB_ITEM_ADD', job.code, job.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
