import { Suspense } from 'react';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { MENU_ROLES, hasGlobalScope } from '@/lib/roles';
import { scopeBranch } from '@/lib/scope';
import { BranchPicker } from '@/components/Nav';
import MenuManager from '@/components/MenuManager';

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const s = await requireSession(MENU_ROLES);
  const sp = await searchParams;
  const { branches, current, canPick } = await scopeBranch(s, sp.branch);
  if (!current) return <p className="card">Belum ada cabang.</p>;

  const items = await db.menuItem.findMany({
    where: { branchId: current.id },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Menu &amp; Stok</h1>
          <p className="text-sm text-stone-500">
            {current.name} · tandai menu yang menipis atau habis, tambah atau hapus menu.
          </p>
        </div>
        {canPick && (
          <Suspense fallback={null}>
            <BranchPicker branches={branches} current={current.id} />
          </Suspense>
        )}
      </div>
      <MenuManager
        key={current.id}
        branchId={current.id}
        canAllBranches={hasGlobalScope(s)}
        items={items.map((i) => ({
          id: i.id,
          name: i.name,
          category: i.category,
          price: i.price,
          station: i.station,
          stockStatus: i.stockStatus,
        }))}
      />
    </div>
  );
}
