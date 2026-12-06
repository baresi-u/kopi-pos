import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, assertBranchAccess } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { MENU_ROLES } from '@/lib/roles';
import { cleanText } from '@/lib/orders';
import { STOCK_LABEL } from '@/lib/format';

const STOCK = ['AVAILABLE', 'LOW', 'SOLD_OUT'] as const;

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await apiSession(MENU_ROLES);
    const { id } = await params;
    const item = await db.menuItem.findUnique({ where: { id } });
    if (!item) throw new AppError('Menu tidak ditemukan', 404);
    assertBranchAccess(s, item.branchId);

    const body = await req.json().catch(() => ({}));
    const data: { stockStatus?: (typeof STOCK)[number]; price?: number; name?: string } = {};
    if (body.stockStatus !== undefined) {
      if (!STOCK.includes(body.stockStatus)) throw new AppError('Status stok tidak valid');
      data.stockStatus = body.stockStatus;
    }
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isInteger(price) || price < 0 || price > 10_000_000) throw new AppError('Harga tidak valid');
      data.price = price;
    }
    if (body.name !== undefined) {
      const name = cleanText(body.name, 60);
      if (name.length < 2) throw new AppError('Nama menu minimal 2 karakter');
      data.name = name;
    }
    if (Object.keys(data).length === 0) throw new AppError('Tidak ada perubahan');

    await db.menuItem.update({ where: { id }, data });
    if (data.stockStatus) {
      await logActivity(s, 'STOCK_CHANGE', `${item.name} → ${STOCK_LABEL[data.stockStatus]}`, item.branchId);
    } else {
      await logActivity(s, 'MENU_UPDATE', item.name, item.branchId);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await apiSession(MENU_ROLES);
    const { id } = await params;
    const item = await db.menuItem.findUnique({ where: { id } });
    if (!item) throw new AppError('Menu tidak ditemukan', 404);
    assertBranchAccess(s, item.branchId);
    await db.menuItem.delete({ where: { id } });
    await logActivity(s, 'MENU_DELETE', item.name, item.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
