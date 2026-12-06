import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, resolveBranchId } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { TABLE_ROLES } from '@/lib/roles';
import { cleanText } from '@/lib/orders';

export async function POST(req: Request) {
  try {
    const s = await apiSession(TABLE_ROLES);
    const body = await req.json().catch(() => ({}));
    const branchId = resolveBranchId(s, typeof body.branchId === 'string' ? body.branchId : null);
    const number = cleanText(body.number, 10);
    if (!number) throw new AppError('Nomor meja wajib diisi');

    const exists = await db.table.findUnique({ where: { branchId_number: { branchId, number } } });
    if (exists) throw new AppError(`Meja ${number} sudah ada di cabang ini`);

    await db.table.create({ data: { branchId, number } });
    await logActivity(s, 'TABLE_CREATE', `Meja ${number}`, branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
