import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { ACCENTS, THEMES } from '@/lib/roles';

/** Preferensi tampilan milik sendiri: tema terang/gelap dan warna aksen. */
export async function PATCH(req: Request) {
  try {
    const s = await apiSession();
    const body = await req.json().catch(() => ({}));
    const data: { theme?: string; accent?: string } = {};
    if (body.theme !== undefined) {
      if (!(THEMES as readonly string[]).includes(body.theme)) throw new AppError('Tema tidak valid');
      data.theme = body.theme;
    }
    if (body.accent !== undefined) {
      if (!(ACCENTS as readonly string[]).includes(body.accent)) throw new AppError('Warna tidak valid');
      data.accent = body.accent;
    }
    if (Object.keys(data).length === 0) throw new AppError('Tidak ada perubahan');
    await db.user.update({ where: { id: s.id }, data });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
