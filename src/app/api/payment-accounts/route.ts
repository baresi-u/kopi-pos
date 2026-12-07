import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { cleanText } from '@/lib/orders';
import { ACCOUNT_TYPES, AccountType } from '@/lib/payacc';

export async function POST(req: Request) {
  try {
    const s = await apiSession(['ADMIN']);
    const body = await req.json().catch(() => ({}));

    const type = body.type as AccountType;
    if (!ACCOUNT_TYPES.includes(type)) throw new AppError('Pilih jenis metode pembayaran');
    const label = cleanText(body.label, 60);
    const provider = cleanText(body.provider, 40) || null;
    const accountNumber = cleanText(body.accountNumber, 40);
    const accountName = cleanText(body.accountName, 60);
    const note = cleanText(body.note, 120) || null;
    if (label.length < 2) throw new AppError('Isi nama/label metode');
    if (!/^[0-9A-Za-z .\-/]{3,40}$/.test(accountNumber)) throw new AppError('Nomor rekening / nomor akun tidak valid');
    if (accountName.length < 2) throw new AppError('Isi nama pemilik rekening / akun');
    if (type === 'BANK_TRANSFER' && !provider) throw new AppError('Isi nama bank');

    let branchId: string | null = typeof body.branchId === 'string' && body.branchId ? body.branchId : null;
    if (branchId && !(await db.branch.findUnique({ where: { id: branchId } }))) {
      throw new AppError('Cabang tidak ditemukan');
    }
    if (!branchId) branchId = null;

    const acc = await db.paymentAccount.create({
      data: { type, label, provider, accountNumber, accountName, note, branchId, createdById: s.id },
    });
    await logActivity(s, 'PAYACC_CREATE', `${label} (${type})`, branchId);
    return NextResponse.json({ ok: true, id: acc.id });
  } catch (e) {
    return fail(e);
  }
}
