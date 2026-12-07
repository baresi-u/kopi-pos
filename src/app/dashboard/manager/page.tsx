import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { Stat } from '@/components/Ui';
import { SalesChart } from '@/components/Charts';
import { cashSummary, dailySeries, getBranches, periodBounds, sumTotals, topMenu } from '@/lib/stats';
import { STOCK_LABEL, rupiah } from '@/lib/format';
import { hasGlobalScope } from '@/lib/roles';

/** Manager: operasional satu cabang. Manager yang ditempatkan di Pusat melihat semua cabang. */
export default async function ManagerPage() {
  const s = await requireSession(['MANAGER']);
  const global = hasGlobalScope(s);
  const branches = await getBranches(global ? undefined : s.branchId);
  if (branches.length === 0) {
    return <p className="card">Akun ini belum ditempatkan di cabang coffee shop.</p>;
  }
  const ids = branches.map((b) => b.id);
  const p = periodBounds();

  const [today, month, daily, top, stock, open] = await Promise.all([
    cashSummary(branches, { from: p.todayFrom, to: p.todayTo }),
    cashSummary(branches, { from: p.monthFrom, to: p.monthTo }),
    dailySeries(branches, 14),
    topMenu(ids, p.monthFrom, p.monthTo, 5),
    db.menuItem.findMany({
      where: { branchId: { in: ids }, stockStatus: { in: ['LOW', 'SOLD_OUT'] } },
      include: { branch: { select: { code: true } } },
      orderBy: { name: 'asc' },
    }),
    db.order.count({
      where: { branchId: { in: ids }, status: { in: ['PAID', 'AWAITING_CASH', 'PENDING_PAYMENT'] } },
    }),
  ]);
  const t = sumTotals(today);
  const m = sumTotals(month);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Ringkasan Manager</h1>
        <p className="text-sm text-stone-500">{global ? 'Semua cabang (Pusat)' : s.branchName}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Penjualan hari ini" value={rupiah(t.total)} sub={`${t.orders} pesanan`} />
        <Stat label="Penjualan bulan ini" value={rupiah(m.total)} sub={`${m.orders} pesanan`} />
        <Stat label="Pesanan berjalan" value={String(open)} sub="belum selesai / belum dibayar" />
        <Stat label="Menu bermasalah" value={String(stock.length)} sub="menipis atau habis" />
      </div>
      <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
        <SalesChart
          title="Penjualan harian (14 hari)"
          kind="line"
          data={daily}
          series={branches.map((b) => ({ key: b.code, name: b.name }))}
        />
        <div className="space-y-3">
          <div className="card">
            <h3 className="mb-2 text-sm font-semibold">Menu terlaris bulan ini</h3>
            <ol className="space-y-1 text-sm">
              {top.map((x, i) => (
                <li key={x.name} className="flex justify-between">
                  <span>
                    {i + 1}. {x.name}
                  </span>
                  <b>{x.qty}</b>
                </li>
              ))}
              {top.length === 0 && <li className="text-stone-500">Belum ada data.</li>}
            </ol>
          </div>
          <div className="card">
            <h3 className="mb-2 text-sm font-semibold">Stok perlu perhatian</h3>
            <ul className="space-y-1 text-sm">
              {stock.map((i) => (
                <li key={i.id} className="flex justify-between">
                  <span>
                    {i.name}
                    {global && <span className="ml-1 text-xs text-stone-500">({i.branch.code})</span>}
                  </span>
                  <span className={i.stockStatus === 'SOLD_OUT' ? 'text-red-700' : 'text-amber-700'}>
                    {STOCK_LABEL[i.stockStatus]}
                  </span>
                </li>
              ))}
              {stock.length === 0 && <li className="text-stone-500">Semua menu tersedia.</li>}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
