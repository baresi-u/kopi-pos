import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, hashPassword, verifyPassword } from '@/lib/auth';
import { AppError, fail, rateLimit } from '@/lib/errors';
import { logActivity } from '@/lib/log';

export async function POST(req: Request) {
  try {
    const s = await apiSession();
    if (!rateLimit(`pw:${s.id}`, 10, 10 * 60 * 1000)) throw new AppError('Terlalu banyak percobaan', 429);
    const body = await req.json().catch(() => ({}));
    const current = typeof body.current === 'string' ? body.current : '';
    const next = typeof body.next === 'string' ? body.next : '';
    if (next.length < 8) throw new AppError('Password baru minimal 8 karakter');

    const user = await db.user.findUnique({ where: { id: s.id } });
    if (!user || !(await verifyPassword(current, user.passwordHash))) {
      throw new AppError('Password saat ini salah', 400);
    }
    await db.user.update({ where: { id: s.id }, data: { passwordHash: await hashPassword(next) } });
    await logActivity(s, 'PASSWORD_CHANGE');
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
