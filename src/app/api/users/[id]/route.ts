import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { CAN_CREATE, ROLE_LABEL, isGlobal } from '@/lib/roles';

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await apiSession();
    const { id } = await params;
    if (id === s.id) throw new AppError('Anda tidak bisa menghapus akun sendiri');

    const target = await db.user.findUnique({ where: { id } });
    if (!target) throw new AppError('Akun tidak ditemukan', 404);

    // Hanya boleh menghapus role yang juga boleh ia tambahkan
    if (!CAN_CREATE[s.role].includes(target.role)) {
      throw new AppError(`${ROLE_LABEL[s.role]} tidak boleh menghapus akun ${ROLE_LABEL[target.role]}`, 403);
    }
    // Akun cabang hanya boleh menghapus akun di cabangnya
    if (!isGlobal(s.role) && target.branchId !== s.branchId) {
      throw new AppError('Tidak boleh menghapus akun cabang lain', 403);
    }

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
