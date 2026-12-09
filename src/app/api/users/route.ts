import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, hashPassword } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { CAN_CREATE, OPTIONAL_UNIT_ROLES, ROLES, ROLE_LABEL, RoleName, hasGlobalScope } from '@/lib/roles';

export async function POST(req: Request) {
  try {
    const s = await apiSession();
    const body = await req.json().catch(() => ({}));

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const role = body.role as RoleName;

    if (!ROLES.includes(role)) throw new AppError('Role tidak valid');
    if (!CAN_CREATE[s.role].includes(role)) {
      throw new AppError(`${ROLE_LABEL[s.role]} tidak boleh menambah akun ${ROLE_LABEL[role]}`, 403);
    }
    if (name.length < 2 || name.length > 60) throw new AppError('Nama 2–60 karakter');
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      throw new AppError('Username 3–30 karakter: huruf kecil, angka, titik, strip, underscore');
    }
    if (password.length < 8) throw new AppError('Password minimal 8 karakter');

    // Penempatan: semua jabatan bisa dipilih cabang / Pusat / unit lain.
    // Pembuat dengan cakupan global memilih bebas; selain itu dipaksa ke unitnya sendiri.
    const requested = typeof body.branchId === 'string' && body.branchId ? body.branchId : null;
    let branchId: string | null;
    if (hasGlobalScope(s)) {
      branchId = requested;
      if (!branchId && !OPTIONAL_UNIT_ROLES.includes(role)) {
        throw new AppError('Pilih cabang atau Pusat untuk akun ini');
      }
    } else {
      branchId = s.branchId;
      if (!branchId) throw new AppError('Akun Anda belum ditempatkan di unit mana pun', 403);
    }
    const unit = branchId ? await db.branch.findUnique({ where: { id: branchId } }) : null;
    if (branchId && !unit) throw new AppError('Cabang tidak ditemukan');
    if (role === 'MECHANIC' && unit?.type !== 'WORKSHOP') {
      throw new AppError('Mekanik harus ditempatkan di unit Bengkel');
    }

    if (await db.user.findUnique({ where: { username } })) throw new AppError('Username sudah dipakai');

    const user = await db.user.create({
      data: {
        name,
        username,
        role,
        branchId,
        passwordHash: await hashPassword(password),
        createdById: s.id,
      },
    });
    await logActivity(s, 'USER_CREATE', `${ROLE_LABEL[role]}: ${user.name} (@${user.username})`, branchId);
    return NextResponse.json({ ok: true, id: user.id });
  } catch (e) {
    return fail(e);
  }
}
