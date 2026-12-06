import { requireSession } from '@/lib/auth';
import { Stat } from '@/components/Ui';
import { SalesChart } from '@/components/Charts';
import { cashSummary, getBranches, monthlySeries, periodBounds, sumTotals, topMenu } from '@/lib/stats';
import { rupiah } from '@/lib/format';

/** Direktur: ringkasan penjualan per cabang saja (tanpa rincian kas, log, atau aktivitas pengguna). */
export default async function DirectorPage() {
  await requireSession(['DIRECTOR']);
  const branches = await getBranches();
  const p = periodBounds();
  const [today, month, monthly, top] = await Promise.all([
    cashSummary(branches, { from: p.todayFrom, to: p.todayTo }),
    cashSummary(branches, { from: p.monthFrom, to: p.monthTo }),
    monthlySeries(branches, 6),
    topMenu(branches.map((b) => b.id), p.monthFrom, p.monthTo, 5),
  ]);
  const t = sumTotals(today);
  const m = sumTotals(month);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Ringkasan Direktur</h1>
        <p className="text-sm text-stone-500">Penjualan semua cabang</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Penjualan hari ini" value={rupiah(t.total)} sub={`${t.orders} pesanan`} />
        <Stat label="Penjualan bulan ini" value={rupiah(m.total)} sub={`${m.orders} pesanan`} />
        <Stat label="Rata-rata per pesanan (bulan ini)" value={rupiah(m.orders ? Math.round(m.total / m.orders) : 0)} />
      </div>

      <div className="card overflow-x-auto p-0">
        <h3 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">Penjualan per cabang</h3>
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="th">Cabang</th>
              <th className="th text-right">Hari ini</th>
              <th className="th text-right">Bulan ini</th>
              <th className="th text-right">Pesanan bulan ini</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {branches.map((b) => {
              const td = today.get(b.id)!;
              const mo = month.get(b.id)!;
              return (
                <tr key={b.id}>
                  <td className="td font-medium">{b.name}</td>
                  <td className="td text-right">{rupiah(td.cash + td.nonCash)}</td>
                  <td className="td text-right">{rupiah(mo.cash + mo.nonCash)}</td>
                  <td className="td text-right">{mo.orders}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
        <SalesChart
          title="Penjualan bulanan per cabang (6 bulan)"
          kind="bar"
          data={monthly}
          series={branches.map((b) => ({ key: b.code, name: b.name }))}
        />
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
      </div>
    </div>
  );
}
