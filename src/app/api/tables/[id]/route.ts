import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, assertBranchAccess } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { TABLE_ROLES } from '@/lib/roles';

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await apiSession(TABLE_ROLES);
    const { id } = await params;
    const t = await db.table.findUnique({ where: { id } });
    if (!t) throw new AppError('Meja tidak ditemukan', 404);
    assertBranchAccess(s, t.branchId);
    await db.table.delete({ where: { id } });
    await logActivity(s, 'TABLE_DELETE', `Meja ${t.number}`, t.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
