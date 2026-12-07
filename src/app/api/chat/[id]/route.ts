import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';

/** Hapus pesan sendiri. Admin boleh menghapus pesan siapa pun. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await apiSession();
    const { id } = await params;
    const msg = await db.chatMessage.findUnique({ where: { id } });
    if (!msg) throw new AppError('Pesan tidak ditemukan', 404);
    if (msg.senderId !== s.id && s.role !== 'ADMIN') throw new AppError('Hanya bisa menghapus pesan sendiri', 403);
    await db.chatMessage.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
