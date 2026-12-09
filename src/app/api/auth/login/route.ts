import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { createSession, verifyPassword } from '@/lib/auth';
import { clientIp, fail, rateLimit } from '@/lib/errors';
import { homeFor } from '@/lib/roles';
import { logActivity } from '@/lib/log';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    // Batasi percobaan login: 8x per 10 menit per IP+username
    if (!rateLimit(`login:${clientIp(req)}:${username}`, 8, 10 * 60 * 1000)) {
      return NextResponse.json({ error: 'Terlalu banyak percobaan, coba lagi beberapa menit lagi' }, { status: 429 });
    }

    const user = username ? await db.user.findUnique({ where: { username }, include: { branch: true } }) : null;
    // Selalu jalankan bcrypt agar waktu respons tidak membocorkan keberadaan username
    const ok = await verifyPassword(
      password,
      user?.passwordHash ?? '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali',
    );
    if (!user || !ok) {
      return NextResponse.json({ error: 'Username atau password salah' }, { status: 401 });
    }

    await createSession(user.id);
    await logActivity(
      { id: user.id, name: user.name, role: user.role, branchId: user.branchId },
      'LOGIN',
    );
    return NextResponse.json({ ok: true, home: homeFor(user.role, user.branch?.type) });
  } catch (e) {
    return fail(e);
  }
}
