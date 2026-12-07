import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, resolveBranchId } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { MENU_ROLES, hasGlobalScope } from '@/lib/roles';
import { cleanText } from '@/lib/orders';

export async function POST(req: Request) {
  try {
    const s = await apiSession(MENU_ROLES);
    const body = await req.json().catch(() => ({}));

    const name = cleanText(body.name, 60);
    const category = cleanText(body.category, 30) || 'Lainnya';
    const price = Number(body.price);
    const station = body.station === 'KITCHEN' ? 'KITCHEN' : body.station === 'BAR' ? 'BAR' : null;
    if (name.length < 2) throw new AppError('Nama menu minimal 2 karakter');
    if (!Number.isInteger(price) || price < 0 || price > 10_000_000) throw new AppError('Harga tidak valid');
    if (!station) throw new AppError('Pilih station Bar atau Kitchen');

    let branchIds: string[];
    if (hasGlobalScope(s) && body.allBranches === true) {
      branchIds = (await db.branch.findMany({ where: { type: 'COFFEE_SHOP' }, select: { id: true } })).map((b) => b.id);
    } else {
      branchIds = [resolveBranchId(s, typeof body.branchId === 'string' ? body.branchId : null)];
      const unit = await db.branch.findUnique({ where: { id: branchIds[0] } });
      if (!unit || unit.type !== 'COFFEE_SHOP') throw new AppError('Menu hanya untuk cabang coffee shop');
    }

    await db.menuItem.createMany({
      data: branchIds.map((branchId) => ({ branchId, name, category, price, station })),
    });
    await logActivity(
      s,
      'MENU_CREATE',
      `${name} (Rp${price}) di ${branchIds.length} cabang`,
      branchIds.length === 1 ? branchIds[0] : null,
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
