import { requireSession } from '@/lib/auth';
import { CashTable, Money, Stat } from '@/components/Ui';
import { SalesChart } from '@/components/Charts';
import {
  activityOnDay,
  cashSummary,
  dailySeries,
  dayLog,
  getBranches,
  monthLog,
  monthlySeries,
  periodBounds,
  sumTotals,
} from '@/lib/stats';
import { fmtMonthLabel, fmtTime, rupiah, todayKey } from '@/lib/format';
import { ROLE_LABEL, RoleName } from '@/lib/roles';

const toMoney = (name: string, r: { orders: number; cash: number; nonCash: number }): Money => ({
  name,
  orders: r.orders,
  cash: r.cash,
  nonCash: r.nonCash,
  total: r.cash + r.nonCash,
});

/** Founder: tampilan paling lengkap — kas semua cabang, grafik harian & bulanan, log harian & bulanan. */
export default async function FounderPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireSession(['FOUNDER', 'ADMIN']);
  const sp = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? '') ? (sp.date as string) : todayKey();

  const branches = await getBranches();
  const p = periodBounds();
  const [allTime, today, month, daily, monthly, dLog, mLog, acts] = await Promise.all([
    cashSummary(branches),
    cashSummary(branches, { from: p.todayFrom, to: p.todayTo }),
    cashSummary(branches, { from: p.monthFrom, to: p.monthTo }),
    dailySeries(branches, 30),
    monthlySeries(branches, 12),
    dayLog(branches, date),
    monthLog(branches, 12),
    activityOnDay(date),
  ]);

  const name = new Map(branches.map((b) => [b.id, b.name]));
  const series = branches.map((b) => ({ key: b.code, name: b.name }));
  const rowsOf = (m: Map<string, { orders: number; cash: number; nonCash: number }>) =>
    branches.map((b) => toMoney(b.name, m.get(b.id)!));

  const all = sumTotals(allTime);
  const tod = sumTotals(today);
  const mon = sumTotals(month);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Ringkasan Founder</h1>
        <p className="text-sm text-stone-500">Semua cabang · waktu WIB</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Penjualan hari ini" value={rupiah(tod.total)} sub={`${tod.orders} pesanan`} />
        <Stat label="Penjualan bulan ini" value={rupiah(mon.total)} sub={`${mon.orders} pesanan`} />
        <Stat label="Total kas tunai (sejak awal)" value={rupiah(all.cash)} />
        <Stat label="Total kas non-tunai (sejak awal)" value={rupiah(all.nonCash)} sub={`Gabungan: ${rupiah(all.total)}`} />
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Kas per cabang</h2>
        <CashTable title="Seluruh kas (sejak awal)" rows={rowsOf(allTime)} />
        <div className="grid gap-3 lg:grid-cols-2">
          <CashTable title="Bulan ini" rows={rowsOf(month)} />
          <CashTable title="Hari ini" rows={rowsOf(today)} />
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <SalesChart title="Grafik penjualan harian per cabang (30 hari)" kind="line" data={daily} series={series} />
        <SalesChart title="Grafik penjualan bulanan per cabang (12 bulan)" kind="bar" data={monthly} series={series} />
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-lg font-semibold">Log harian</h2>
          <form className="flex items-end gap-2" method="get">
            <div>
              <label className="label" htmlFor="d">
                Tanggal
              </label>
              <input id="d" name="date" type="date" defaultValue={date} max={todayKey()} className="input" />
            </div>
            <button className="btn-secondary">Tampilkan</button>
          </form>
        </div>
        <CashTable title={`Rekap penjualan ${date}`} rows={dLog.map((r) => toMoney(name.get(r.branchId) ?? '-', r))} />
        <div className="card overflow-x-auto p-0">
          <h3 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">Aktivitas {date}</h3>
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="th">Jam</th>
                <th className="th">Pengguna</th>
                <th className="th">Cabang</th>
                <th className="th">Aksi</th>
                <th className="th">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {acts.map((a) => (
                <tr key={a.id}>
                  <td className="td whitespace-nowrap">{fmtTime(a.createdAt)}</td>
                  <td className="td">
                    {a.userName} <span className="text-xs text-stone-500">({ROLE_LABEL[a.role as RoleName] ?? a.role})</span>
                  </td>
                  <td className="td">{a.branchId ? (name.get(a.branchId) ?? '-') : '-'}</td>
                  <td className="td font-mono text-xs">{a.action}</td>
                  <td className="td text-stone-600">{a.detail}</td>
                </tr>
              ))}
              {acts.length === 0 && (
                <tr>
                  <td className="td text-center text-stone-500" colSpan={5}>
                    Tidak ada aktivitas tercatat.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Log bulanan</h2>
        <div className="card overflow-x-auto p-0">
          <table className="w-full">
            <thead className="border-b bg-stone-50">
              <tr>
                <th className="th">Bulan</th>
                {branches.map((b) => (
                  <th key={b.id} className="th text-right">
                    {b.name}
                  </th>
                ))}
                <th className="th text-right">Tunai</th>
                <th className="th text-right">Non-tunai</th>
                <th className="th text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {mLog.map((m) => {
                const cash = m.rows.reduce((s, r) => s + r.cash, 0);
                const non = m.rows.reduce((s, r) => s + r.nonCash, 0);
                return (
                  <tr key={m.month}>
                    <td className="td font-medium">{fmtMonthLabel(m.month)}</td>
                    {m.rows.map((r) => (
                      <td key={r.branchId} className="td text-right">
                        {rupiah(r.total)}
                      </td>
                    ))}
                    <td className="td text-right">{rupiah(cash)}</td>
                    <td className="td text-right">{rupiah(non)}</td>
                    <td className="td text-right font-semibold">{rupiah(cash + non)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
