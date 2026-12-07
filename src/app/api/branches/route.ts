import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { cleanText } from '@/lib/orders';
import { isValidTime } from '@/lib/hours';

const TYPES = ['COFFEE_SHOP', 'HQ', 'WORKSHOP'] as const;

/** Admin menambah cabang / Pusat / Bengkel baru. */
export async function POST(req: Request) {
  try {
    const s = await apiSession(['ADMIN']);
    const body = await req.json().catch(() => ({}));

    const name = cleanText(body.name, 50);
    const city = cleanText(body.city, 40);
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const type = TYPES.includes(body.type) ? (body.type as (typeof TYPES)[number]) : 'COFFEE_SHOP';
    if (name.length < 2) throw new AppError('Nama minimal 2 karakter');
    if (city.length < 2) throw new AppError('Isi nama kota');
    if (!/^[A-Z0-9]{2,5}$/.test(code)) throw new AppError('Kode 2–5 huruf/angka, contoh: MLG');
    if (await db.branch.findUnique({ where: { code } })) throw new AppError('Kode sudah dipakai cabang lain');

    const openTime = isValidTime(body.openTime) ? body.openTime : '08:00';
    const closeTime = isValidTime(body.closeTime) ? body.closeTime : '22:00';

    const branch = await db.branch.create({ data: { name, city, code, type, openTime, closeTime } });

    // Cabang coffee shop: siapkan meja dan (opsional) salin menu dari cabang lain
    if (type === 'COFFEE_SHOP') {
      const tableCount = Math.min(100, Math.max(0, Number(body.tableCount) || 0));
      if (tableCount > 0) {
        await db.table.createMany({
          data: Array.from({ length: tableCount }, (_, i) => ({ branchId: branch.id, number: String(i + 1) })),
        });
      }
      if (typeof body.copyMenuFrom === 'string' && body.copyMenuFrom) {
        const src = await db.menuItem.findMany({ where: { branchId: body.copyMenuFrom } });
        if (src.length) {
          await db.menuItem.createMany({
            data: src.map((m) => ({
              branchId: branch.id,
              name: m.name,
              category: m.category,
              price: m.price,
              station: m.station,
            })),
          });
        }
      }
    }
    await logActivity(s, 'BRANCH_CREATE', `${name} (${code}, ${type})`, branch.id);
    return NextResponse.json({ ok: true, id: branch.id });
  } catch (e) {
    return fail(e);
  }
}
