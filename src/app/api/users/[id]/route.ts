import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { CAN_CREATE, OPTIONAL_UNIT_ROLES, ROLE_LABEL, hasGlobalScope } from '@/lib/roles';

type Ctx = { params: Promise<{ id: string }> };

async function loadManageable(id: string) {
  const s = await apiSession();
  if (id === s.id) throw new AppError('Anda tidak bisa mengubah atau menghapus akun sendiri');
  const target = await db.user.findUnique({ where: { id } });
  if (!target) throw new AppError('Akun tidak ditemukan', 404);

  // Hanya boleh mengelola role yang juga boleh ia tambahkan
  if (!CAN_CREATE[s.role].includes(target.role)) {
    throw new AppError(`${ROLE_LABEL[s.role]} tidak boleh mengelola akun ${ROLE_LABEL[target.role]}`, 403);
  }
  // Akun dengan cakupan terbatas hanya boleh mengelola akun di unitnya
  if (!hasGlobalScope(s) && target.branchId !== s.branchId) {
    throw new AppError('Tidak boleh mengelola akun unit lain', 403);
  }
  return { s, target };
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const { s, target } = await loadManageable(id);
    await db.user.delete({ where: { id } });
    await logActivity(
      s,
      'USER_DELETE',
      `${ROLE_LABEL[target.role]}: ${target.name} (@${target.username})`,
      target.branchId,
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

/** Memindahkan penempatan akun (cabang / Pusat). Hanya pembuat bercakupan global. */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const { s, target } = await loadManageable(id);
    if (!hasGlobalScope(s)) throw new AppError('Hanya akun dengan akses semua cabang yang boleh memindahkan penempatan', 403);

    const body = await req.json().catch(() => ({}));
    const branchId = typeof body.branchId === 'string' && body.branchId ? body.branchId : null;
    if (!branchId && !OPTIONAL_UNIT_ROLES.includes(target.role)) {
      throw new AppError('Jabatan ini wajib ditempatkan di cabang atau Pusat');
    }
    const unit = branchId ? await db.branch.findUnique({ where: { id: branchId } }) : null;
    if (branchId && !unit) throw new AppError('Cabang tidak ditemukan');

    if (target.role === 'MECHANIC' && unit?.type !== 'WORKSHOP') {
      throw new AppError('Mekanik harus ditempatkan di unit Bengkel');
    }

    await db.user.update({ where: { id }, data: { branchId } });
    await logActivity(s, 'USER_MOVE', `${target.name} (@${target.username}) → ${unit?.name ?? 'Semua cabang'}`, branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
