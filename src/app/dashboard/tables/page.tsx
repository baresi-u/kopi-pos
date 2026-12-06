import { Suspense } from 'react';
import QRCode from 'qrcode';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { TABLE_ROLES } from '@/lib/roles';
import { scopeBranch } from '@/lib/scope';
import { appUrl } from '@/lib/orders';
import { BranchPicker } from '@/components/Nav';
import TableManager from '@/components/TableManager';

export default async function TablesPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const s = await requireSession(TABLE_ROLES);
  const sp = await searchParams;
  const { branches, current, canPick } = await scopeBranch(s, sp.branch);
  if (!current) return <p className="card">Belum ada cabang.</p>;

  const tables = await db.table.findMany({ where: { branchId: current.id } });
  tables.sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));

  // Setiap meja punya QR unik yang mengarah ke halaman pesan cabang & meja tersebut.
  const withQr = await Promise.all(
    tables.map(async (t) => {
      const url = `${appUrl()}/order/${t.qrToken}`;
      return { id: t.id, number: t.number, url, qr: await QRCode.toDataURL(url, { margin: 1, width: 400 }) };
    }),
  );

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Meja &amp; QR</h1>
          <p className="text-sm text-stone-500">
            {current.name} · tiap meja punya QR sendiri. Tempel di meja; nomor meja otomatis muncul di tiket bar &amp; kitchen.
          </p>
        </div>
        {canPick && (
          <Suspense fallback={null}>
            <BranchPicker branches={branches} current={current.id} />
          </Suspense>
        )}
      </div>
      <TableManager key={current.id} tables={withQr} branchId={current.id} branchName={current.name} />
    </div>
  );
}
