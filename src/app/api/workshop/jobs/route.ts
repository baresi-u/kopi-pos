import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, resolveBranchId } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { WORKSHOP_INTAKE_ROLES } from '@/lib/roles';
import { cleanText, generateOrderCode } from '@/lib/orders';
import { assertWorkshopUnit } from '@/lib/workshop';

export async function POST(req: Request) {
  try {
    const s = await apiSession(WORKSHOP_INTAKE_ROLES);
    const body = await req.json().catch(() => ({}));
    const branchId = resolveBranchId(s, typeof body.branchId === 'string' ? body.branchId : null);
    const unit = await assertWorkshopUnit(s, branchId);

    const customerName = cleanText(body.customerName, 60);
    const customerPhone = cleanText(body.customerPhone, 20) || null;
    const vehicle = cleanText(body.vehicle, 80);
    const complaint = cleanText(body.complaint, 500);
    const estimate = Number(body.estimate ?? 0);
    if (customerName.length < 2) throw new AppError('Isi nama pelanggan');
    if (customerPhone && !/^[0-9+\- ]{6,20}$/.test(customerPhone)) throw new AppError('Nomor HP tidak valid');
    if (vehicle.length < 2) throw new AppError('Isi kendaraan / barang yang dikerjakan');
    if (complaint.length < 3) throw new AppError('Isi keluhan / pekerjaan yang diminta');
    if (!Number.isInteger(estimate) || estimate < 0 || estimate > 1_000_000_000) throw new AppError('Estimasi biaya tidak valid');

    let mechanicId: string | null = typeof body.mechanicId === 'string' && body.mechanicId ? body.mechanicId : null;
    if (mechanicId) {
      const m = await db.user.findUnique({ where: { id: mechanicId } });
      if (!m || m.role !== 'MECHANIC' || m.branchId !== branchId) throw new AppError('Mekanik tidak valid');
    } else mechanicId = null;

    const job = await db.workshopJob.create({
      data: {
        code: generateOrderCode(unit.code),
        branchId,
        customerName,
        customerPhone,
        vehicle,
        complaint,
        estimate,
        mechanicId,
        createdById: s.id,
      },
    });
    await logActivity(s, 'JOB_CREATE', `${job.code} · ${customerName} · ${vehicle}`, branchId);
    return NextResponse.json({ ok: true, id: job.id, code: job.code });
  } catch (e) {
    return fail(e);
  }
}
