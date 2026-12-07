import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { CAN_CREATE, ROLES, RoleName, hasGlobalScope } from '@/lib/roles';
import TeamManager from '@/components/TeamManager';
import { getUnits } from '@/lib/stats';

export default async function TeamPage() {
  const s = await requireSession(['ADMIN', 'FOUNDER', 'DIRECTOR', 'MANAGER', 'FINANCE_MANAGER', 'CASHIER']);
  const global = hasGlobalScope(s);

  const users = await db.user.findMany({
    where: global ? undefined : { branchId: s.branchId },
    include: { branch: true },
    orderBy: [{ createdAt: 'asc' }],
  });
  users.sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.name.localeCompare(b.name));

  const creatable = CAN_CREATE[s.role];
  const units = global ? await getUnits() : [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Tim &amp; Akun</h1>
        <p className="text-sm text-stone-500">
          Anda bisa menambah dan menghapus akun: {creatable.length ? 'sesuai jabatan di bawah Anda.' : '— (tidak ada)'}
          {global ? ' Semua jabatan bisa ditempatkan di cabang mana pun atau di Pusat.' : ''}
        </p>
      </div>
      <TeamManager
        creatable={creatable}
        canPickUnit={global}
        units={units.map((u) => ({ id: u.id, name: u.name, type: u.type }))}
        members={users.map((u) => ({
          id: u.id,
          name: u.name,
          username: u.username,
          role: u.role as RoleName,
          branchId: u.branchId,
          branchName: u.branch?.name ?? null,
          canDelete:
            u.id !== s.id && creatable.includes(u.role as RoleName) && (global || u.branchId === s.branchId),
        }))}
      />
    </div>
  );
}
