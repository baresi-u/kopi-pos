import { Suspense } from 'react';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { WORKSHOP_PARTS_ROLES } from '@/lib/roles';
import { BranchPicker } from '@/components/Nav';
import { PartsManager } from '@/components/Workshop';
import { scopeWorkshop } from '@/lib/workshop';

export const dynamic = 'force-dynamic';

export default async function PartsPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const s = await requireSession();
  const { units, current, canPick } = await scopeWorkshop(s, (await searchParams).branch);
  if (!current) return <p className="card">Belum ada unit Bengkel.</p>;
  const parts = await db.sparePart.findMany({ where: { branchId: current.id }, orderBy: { name: 'asc' } });
  const low = parts.filter((p) => p.active && p.stock <= p.minStock).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Stok Sparepart</h1>
          <p className="text-sm text-stone-500">
            {current.name}
            {low > 0 ? ` · ${low} item menipis/habis` : ''}
          </p>
        </div>
        {canPick && (
          <Suspense fallback={null}>
            <BranchPicker branches={units} current={current.id} />
          </Suspense>
        )}
      </div>
      <PartsManager branchId={current.id} canEdit={WORKSHOP_PARTS_ROLES.includes(s.role)} parts={parts} />
    </div>
  );
}
