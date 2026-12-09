import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, resolveBranchId } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { WORKSHOP_PARTS_ROLES } from '@/lib/roles';
import { cleanText } from '@/lib/orders';
import { assertWorkshopUnit } from '@/lib/workshop';

export async function POST(req: Request) {
  try {
    const s = await apiSession(WORKSHOP_PARTS_ROLES);
    const body = await req.json().catch(() => ({}));
    const branchId = resolveBranchId(s, typeof body.branchId === 'string' ? body.branchId : null);
    await assertWorkshopUnit(s, branchId);

    const name = cleanText(body.name, 80);
    const sku = cleanText(body.sku, 30) || null;
    const unit = cleanText(body.unit, 12) || 'pcs';
    const price = Number(body.price);
    const stock = Number(body.stock ?? 0);
    const minStock = Number(body.minStock ?? 0);
    if (name.length < 2) throw new AppError('Isi nama sparepart');
    if (!Number.isInteger(price) || price < 0 || price > 1_000_000_000) throw new AppError('Harga tidak valid');
    if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) throw new AppError('Stok tidak valid');
    if (!Number.isInteger(minStock) || minStock < 0 || minStock > 1_000_000) throw new AppError('Batas stok menipis tidak valid');
    if (await db.sparePart.findUnique({ where: { branchId_name: { branchId, name } } })) {
      throw new AppError('Sparepart dengan nama itu sudah ada');
    }
    const part = await db.sparePart.create({ data: { branchId, name, sku, unit, price, stock, minStock } });
    await logActivity(s, 'PART_CREATE', `${name} (stok ${stock})`, branchId);
    return NextResponse.json({ ok: true, id: part.id });
  } catch (e) {
    return fail(e);
  }
}
