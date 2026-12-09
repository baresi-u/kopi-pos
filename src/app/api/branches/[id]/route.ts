import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiSession } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { logActivity } from '@/lib/log';
import { cleanText } from '@/lib/orders';
import { isValidTime } from '@/lib/hours';

type Ctx = { params: Promise<{ id: string }> };

/**
 * Admin: ubah nama, kota, kode, jam kerja.
 * Founder dan Manager (unitnya sendiri): hanya jam kerja.
 */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const s = await apiSession(['ADMIN', 'FOUNDER', 'MANAGER']);
    const { id } = await params;
    const branch = await db.branch.findUnique({ where: { id } });
    if (!branch) throw new AppError('Cabang tidak ditemukan', 404);
    if (s.role === 'MANAGER' && s.branchId !== id) throw new AppError('Tidak boleh mengubah cabang lain', 403);

    const body = await req.json().catch(() => ({}));
    const data: {
      name?: string;
      city?: string;
      code?: string;
      openTime?: string;
      closeTime?: string;
      enforceHours?: boolean;
    } = {};

    if (body.openTime !== undefined) {
      if (!isValidTime(body.openTime)) throw new AppError('Jam buka tidak valid (format 08:00)');
      data.openTime = body.openTime;
    }
    if (body.closeTime !== undefined) {
      if (!isValidTime(body.closeTime)) throw new AppError('Jam tutup tidak valid (format 22:00)');
      data.closeTime = body.closeTime;
    }
    if (body.enforceHours !== undefined) data.enforceHours = body.enforceHours === true;

    const identityEdit = body.name !== undefined || body.city !== undefined || body.code !== undefined;
    if (identityEdit) {
      if (s.role !== 'ADMIN') throw new AppError('Hanya Admin yang boleh mengubah nama cabang', 403);
      if (body.name !== undefined) {
        const name = cleanText(body.name, 50);
        if (name.length < 2) throw new AppError('Nama minimal 2 karakter');
        data.name = name;
      }
      if (body.city !== undefined) {
        const city = cleanText(body.city, 40);
        if (city.length < 2) throw new AppError('Isi nama kota');
        data.city = city;
      }
      if (body.code !== undefined) {
        const code = String(body.code).trim().toUpperCase();
        if (!/^[A-Z0-9]{2,5}$/.test(code)) throw new AppError('Kode 2–5 huruf/angka');
        const dup = await db.branch.findUnique({ where: { code } });
        if (dup && dup.id !== id) throw new AppError('Kode sudah dipakai cabang lain');
        data.code = code;
      }
    }
    if (Object.keys(data).length === 0) throw new AppError('Tidak ada perubahan');

    await db.branch.update({ where: { id }, data });
    await logActivity(s, 'BRANCH_UPDATE', `${branch.name}: ${Object.keys(data).join(', ')}`, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

/** Admin menghapus cabang. Ditolak jika masih ada akun atau riwayat pesanan (menjaga data keuangan). */
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const s = await apiSession(['ADMIN']);
    const { id } = await params;
    const branch = await db.branch.findUnique({ where: { id } });
    if (!branch) throw new AppError('Cabang tidak ditemukan', 404);

    const [users, orderCount, jobCount] = await Promise.all([
      db.user.count({ where: { branchId: id } }),
      db.order.count({ where: { branchId: id } }),
      db.workshopJob.count({ where: { branchId: id } }),
    ]);
    const orders = orderCount + jobCount;
    if (users > 0) {
      throw new AppError(`Masih ada ${users} akun di ${branch.name}. Pindahkan atau hapus akunnya dulu di menu Tim.`);
    }
    if (orders > 0) {
      throw new AppError(
        `${branch.name} punya ${orders} riwayat pesanan, jadi tidak bisa dihapus agar laporan keuangan tetap utuh.`,
      );
    }
    await db.branch.delete({ where: { id } }); // meja, menu, rekening ikut terhapus
    await logActivity(s, 'BRANCH_DELETE', `${branch.name} (${branch.code})`, null);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
