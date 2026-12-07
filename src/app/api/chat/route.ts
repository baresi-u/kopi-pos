import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail, rateLimit } from '@/lib/errors';
import { assertChannelAccess } from '@/lib/chat';

const serialize = (m: {
  id: string;
  channel: string;
  senderId: string | null;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: Date;
}) => ({
  id: m.id,
  senderId: m.senderId,
  senderName: m.senderName,
  senderRole: m.senderRole,
  body: m.body,
  createdAt: m.createdAt.toISOString(),
});

/** ?channel=all|unit:<id>|dm:<a>:<b>[&after=ISO]. Tanpa "after": 100 pesan terakhir. */
export async function GET(req: Request) {
  try {
    const s = await apiSession();
    const url = new URL(req.url);
    const channel = url.searchParams.get('channel') ?? '';
    await assertChannelAccess(s, channel);

    const afterRaw = url.searchParams.get('after');
    const after = afterRaw ? new Date(afterRaw) : null;
    if (after && Number.isNaN(after.getTime())) throw new AppError('Parameter after tidak valid');

    const rows = after
      ? await db.chatMessage.findMany({
          where: { channel, createdAt: { gte: after } },
          orderBy: { createdAt: 'asc' },
          take: 200,
        })
      : (
          await db.chatMessage.findMany({ where: { channel }, orderBy: { createdAt: 'desc' }, take: 100 })
        ).reverse();
    return NextResponse.json({ messages: rows.map(serialize) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    const s = await apiSession();
    if (!rateLimit(`chat:${s.id}`, 30, 60 * 1000)) throw new AppError('Terlalu cepat, tunggu sebentar', 429);
    const body = await req.json().catch(() => ({}));
    const channel = typeof body.channel === 'string' ? body.channel : '';
    await assertChannelAccess(s, channel);

    const text = typeof body.body === 'string' ? body.body.trim() : '';
    if (!text) throw new AppError('Pesan kosong');
    if (text.length > 1000) throw new AppError('Pesan maksimal 1000 karakter');

    const msg = await db.chatMessage.create({
      data: { channel, senderId: s.id, senderName: s.name, senderRole: s.role, body: text },
    });
    return NextResponse.json({ ok: true, message: serialize(msg) });
  } catch (e) {
    return fail(e);
  }
}
