import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { WORKSHOP_INTAKE_ROLES, hasGlobalScope } from '@/lib/roles';
import { cleanText } from '@/lib/orders';
import { PAYMENT_LABEL, rupiah } from '@/lib/format';
import { WORKSHOP_PAY_METHODS, jobTotals, loadJob } from '@/lib/workshop';

type Ctx = { params: Promise<{ id: string }> };

/** Catat DP / pelunasan. Tidak boleh melebihi sisa tagihan. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const s = await apiSession(WORKSHOP_INTAKE_ROLES);
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const method = body.method as (typeof WORKSHOP_PAY_METHODS)[number];
    if (!WORKSHOP_PAY_METHODS.includes(method)) throw new AppError('Pilih metode pembayaran');
    const amount = Number(body.amount);
    if (!Number.isInteger(amount) || amount < 1) throw new AppError('Nominal pembayaran tidak valid');
    const note = cleanText(body.note, 80) || null;

    const result = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "WorkshopJob" WHERE id = ${id} FOR UPDATE`; // cegah pembayaran ganda bersamaan
      const job = await tx.workshopJob.findUnique({
        where: { id },
        include: { items: true, payments: true, branch: true },
      });
      if (!job || job.branch.type !== 'WORKSHOP') throw new AppError('Order kerja tidak ditemukan', 404);
      if (!hasGlobalScope(s) && s.branchId !== job.branchId) {
        throw new AppError('Tidak boleh mengakses unit lain', 403);
      }
      if (job.status === 'CANCELLED') throw new AppError('Order dibatalkan');
      const t = jobTotals(job);
      if (t.total <= 0) throw new AppError('Isi dulu jasa / sparepart sebelum menerima pembayaran');
      if (amount > t.due) throw new AppError(`Nominal melebihi sisa tagihan (${rupiah(t.due)})`);
      await tx.workshopPayment.create({
        data: { jobId: job.id, amount, method, note, receivedById: s.id },
      });
      return { code: job.code, branchId: job.branchId, due: t.due - amount };
    });
    await logActivity(s, 'JOB_PAYMENT', `${result.code} · ${rupiah(amount)} ${PAYMENT_LABEL[method]}`, result.branchId);
    return NextResponse.json({ ok: true, due: result.due });
  } catch (e) {
    return fail(e);
  }
}
