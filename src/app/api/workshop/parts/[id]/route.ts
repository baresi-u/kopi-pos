import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession, assertBranchAccess } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { WORKSHOP_PARTS_ROLES } from '@/lib/roles';
import { cleanText } from '@/lib/orders';

type Ctx = { params: Promise<{ id: string }> };

async function load(id: string) {
  const s = await apiSession(WORKSHOP_PARTS_ROLES);
  const part = await db.sparePart.findUnique({ where: { id } });
  if (!part) throw new AppError('Sparepart tidak ditemukan', 404);
  assertBranchAccess(s, part.branchId);
  return { s, part };
}

/** Ubah harga / nama / batas menipis / aktif, atau koreksi stok: {delta} (tambah/kurang) atau {stock} (set). */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const { s, part } = await load(id);
    const body = await req.json().catch(() => ({}));
    const data: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const n = cleanText(body.name, 80);
      if (n.length < 2) throw new AppError('Nama terlalu pendek');
      if (n !== part.name && (await db.sparePart.findUnique({ where: { branchId_name: { branchId: part.branchId, name: n } } }))) {
        throw new AppError('Sparepart dengan nama itu sudah ada');
      }
      data.name = n;
    }
    if (body.price !== undefined) {
      const p = Number(body.price);
      if (!Number.isInteger(p) || p < 0 || p > 1_000_000_000) throw new AppError('Harga tidak valid');
      data.price = p;
    }
    if (body.minStock !== undefined) {
      const m = Number(body.minStock);
      if (!Number.isInteger(m) || m < 0 || m > 1_000_000) throw new AppError('Batas tidak valid');
      data.minStock = m;
    }
    if (typeof body.active === 'boolean') data.active = body.active;
    if (body.stock !== undefined) {
      const st = Number(body.stock);
      if (!Number.isInteger(st) || st < 0 || st > 1_000_000) throw new AppError('Stok tidak valid');
      data.stock = st;
    } else if (body.delta !== undefined) {
      const d = Number(body.delta);
      if (!Number.isInteger(d) || d === 0 || Math.abs(d) > 1_000_000) throw new AppError('Jumlah koreksi tidak valid');
      if (d < 0) {
        const r = await db.sparePart.updateMany({ where: { id, stock: { gte: -d } }, data: { stock: { decrement: -d } } });
        if (r.count === 0) throw new AppError('Stok tidak cukup untuk dikurangi');
      } else data.stock = { increment: d };
    }
    if (Object.keys(data).length) await db.sparePart.update({ where: { id }, data });
    else if (body.delta === undefined) throw new AppError('Tidak ada perubahan');
    await logActivity(s, 'PART_EDIT', part.name, part.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const { s, part } = await load(id);
    await db.sparePart.delete({ where: { id } }); // riwayat order tetap menyimpan nama & harga
    await logActivity(s, 'PART_DELETE', part.name, part.branchId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
