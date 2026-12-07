import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const s = await apiSession(['ADMIN']);
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    if (typeof body.active !== 'boolean') throw new AppError('Tidak ada perubahan');
    const acc = await db.paymentAccount.findUnique({ where: { id } });
    if (!acc) throw new AppError('Data tidak ditemukan', 404);
    await db.paymentAccount.update({ where: { id }, data: { active: body.active } });
    await logActivity(s, 'PAYACC_TOGGLE', `${acc.label} → ${body.active ? 'aktif' : 'nonaktif'}`, acc.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const s = await apiSession(['ADMIN']);
    const { id } = await params;
    const acc = await db.paymentAccount.findUnique({ where: { id } });
    if (!acc) throw new AppError('Data tidak ditemukan', 404);
    await db.paymentAccount.delete({ where: { id } });
    await logActivity(s, 'PAYACC_DELETE', acc.label, acc.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
