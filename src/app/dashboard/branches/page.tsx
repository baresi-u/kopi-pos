import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import BranchManager from '@/components/BranchManager';
import type { UnitTypeName } from '@/lib/roles';

export default async function BranchesPage() {
  await requireSession(['ADMIN']);
  const units = await db.branch.findMany({
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { users: true, orders: true } } },
  });
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Cabang &amp; Unit</h1>
        <p className="text-sm text-stone-500">Tambah, ubah nama, atau hapus cabang. Pusat dipakai untuk karyawan yang tidak bekerja di cabang.</p>
      </div>
      <BranchManager
        units={units.map((u) => ({
          id: u.id,
          name: u.name,
          code: u.code,
          city: u.city,
          type: u.type as UnitTypeName,
          openTime: u.openTime,
          closeTime: u.closeTime,
          enforceHours: u.enforceHours,
          users: u._count.users,
          orders: u._count.orders,
        }))}
      />
    </div>
  );
}
