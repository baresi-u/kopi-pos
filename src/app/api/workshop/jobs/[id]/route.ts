import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { WORKSHOP_INTAKE_ROLES, WORKSHOP_WORK_ROLES } from '@/lib/roles';
import { cleanText } from '@/lib/orders';
import { JOB_STATUSES, JOB_STATUS_LABEL, JobStatusName, jobTotals, loadJob } from '@/lib/workshop';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const s = await apiSession(WORKSHOP_WORK_ROLES);
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const job = await loadJob(s, id);
    const intake = WORKSHOP_INTAKE_ROLES.includes(s.role);

    // 1) Ubah status
    if (body.status !== undefined) {
      const to = body.status as JobStatusName;
      if (!JOB_STATUSES.includes(to)) throw new AppError('Status tidak valid');
      const from = job.status as JobStatusName;
      const allowed: Record<JobStatusName, JobStatusName[]> = {
        QUEUE: ['IN_PROGRESS', 'CANCELLED'],
        IN_PROGRESS: ['DONE', 'QUEUE', 'CANCELLED'],
        DONE: ['PICKED_UP', 'IN_PROGRESS', 'CANCELLED'],
        PICKED_UP: [],
        CANCELLED: [],
      };
      if (!allowed[from].includes(to)) {
        throw new AppError(`Status tidak bisa diubah dari "${JOB_STATUS_LABEL[from]}" ke "${JOB_STATUS_LABEL[to]}"`);
      }
      if ((to === 'PICKED_UP' || to === 'CANCELLED') && !intake) {
        throw new AppError('Hanya Kasir/Manager yang boleh menyerahkan atau membatalkan order', 403);
      }
      const t = jobTotals(job);
      if (to === 'PICKED_UP' && (t.total <= 0 || t.due > 0)) {
        throw new AppError('Order belum lunas. Selesaikan pembayaran dulu sebelum diserahkan.');
      }
      if (to === 'CANCELLED' && t.paid > 0) {
        throw new AppError('Order sudah ada pembayaran/DP, jadi tidak bisa dibatalkan. Hubungi Manager untuk pengembalian dana.');
      }
      if (to === 'DONE' && t.total <= 0) throw new AppError('Isi dulu jasa / sparepart sebelum menandai selesai');

      await db.$transaction(async (tx) => {
        if (to === 'CANCELLED') {
          // kembalikan stok sparepart yang sudah dipakai
          for (const it of job.items) {
            if (it.partId) await tx.sparePart.update({ where: { id: it.partId }, data: { stock: { increment: it.qty } } });
          }
        }
        await tx.workshopJob.update({
          where: { id },
          data: {
            status: to,
            ...(to === 'IN_PROGRESS' ? { startedAt: job.startedAt ?? new Date(), doneAt: null } : {}),
            ...(to === 'IN_PROGRESS' && !job.mechanicId && s.role === 'MECHANIC' ? { mechanicId: s.id } : {}),
            ...(to === 'DONE' ? { doneAt: new Date() } : {}),
            ...(to === 'PICKED_UP' ? { pickedUpAt: new Date() } : {}),
          },
        });
      });
      await logActivity(s, 'JOB_STATUS', `${job.code} → ${JOB_STATUS_LABEL[to]}`, job.branchId);
      return NextResponse.json({ ok: true });
    }

    // 2) Ubah data order / mekanik
    if (job.status === 'PICKED_UP' || job.status === 'CANCELLED') throw new AppError('Order ini sudah ditutup');
    const data: Record<string, unknown> = {};
    if (body.mechanicId !== undefined) {
      if (!intake && body.mechanicId !== s.id && body.mechanicId !== null) {
        throw new AppError('Mekanik hanya boleh mengambil order untuk dirinya sendiri', 403);
      }
      if (body.mechanicId) {
        const m = await db.user.findUnique({ where: { id: String(body.mechanicId) } });
        if (!m || m.role !== 'MECHANIC' || m.branchId !== job.branchId) throw new AppError('Mekanik tidak valid');
        data.mechanicId = m.id;
      } else data.mechanicId = null;
    }
    if (intake) {
      if (body.estimate !== undefined) {
        const e = Number(body.estimate);
        if (!Number.isInteger(e) || e < 0 || e > 1_000_000_000) throw new AppError('Estimasi biaya tidak valid');
        data.estimate = e;
      }
      if (body.complaint !== undefined) {
        const c = cleanText(body.complaint, 500);
        if (c.length < 3) throw new AppError('Keluhan terlalu pendek');
        data.complaint = c;
      }
      if (body.customerPhone !== undefined) data.customerPhone = cleanText(body.customerPhone, 20) || null;
    }
    if (!Object.keys(data).length) throw new AppError('Tidak ada perubahan');
    await db.workshopJob.update({ where: { id }, data });
    await logActivity(s, 'JOB_EDIT', job.code, job.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
