import { requireSession } from '@/lib/auth';
import { CashTable, Money, Stat } from '@/components/Ui';
import { addDaysKey, PAYMENT_LABEL, fmtDayLabel, rupiah } from '@/lib/format';
import { byMethod, cashSummary, dayLog, getBranches, periodBounds, sumTotals } from '@/lib/stats';
import { hasGlobalScope } from '@/lib/roles';

/** Manager Keuangan: kas satu cabang. Yang ditempatkan di Pusat melihat semua cabang. */
export default async function FinancePage() {
  const s = await requireSession(['FINANCE_MANAGER']);
  const global = hasGlobalScope(s);
  const branches = await getBranches(global ? undefined : s.branchId);
  if (branches.length === 0) {
    return <p className="card">Akun ini belum ditempatkan di cabang coffee shop.</p>;
  }
  const p = periodBounds();

  const days = Array.from({ length: 7 }, (_, i) => addDaysKey(p.today, -i));
  const [today, month, methods, week] = await Promise.all([
    cashSummary(branches, { from: p.todayFrom, to: p.todayTo }),
    cashSummary(branches, { from: p.monthFrom, to: p.monthTo }),
    byMethod(branches.map((b) => b.id), p.monthFrom, p.monthTo),
    Promise.all(days.map((d) => dayLog(branches, d))),
  ]);
  const t = sumTotals(today);
  const m = sumTotals(month);
  const rowsOf = (map: Map<string, { orders: number; cash: number; nonCash: number }>): Money[] =>
    branches.map((b) => {
      const r = map.get(b.id)!;
      return { name: b.name, orders: r.orders, cash: r.cash, nonCash: r.nonCash, total: r.cash + r.nonCash };
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Keuangan</h1>
        <p className="text-sm text-stone-500">{global ? 'Semua cabang (Pusat)' : branches[0].name}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Tunai hari ini" value={rupiah(t.cash)} />
        <Stat label="Non-tunai hari ini" value={rupiah(t.nonCash)} />
        <Stat label="Tunai bulan ini" value={rupiah(m.cash)} />
        <Stat label="Non-tunai bulan ini" value={rupiah(m.nonCash)} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <CashTable title="Hari ini" rows={rowsOf(today)} />
        <CashTable title="Bulan ini" rows={rowsOf(month)} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="card overflow-x-auto p-0">
          <h3 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">Per metode pembayaran (bulan ini)</h3>
          <table className="w-full">
            <tbody className="divide-y">
              {methods.map((x) => (
                <tr key={x.method}>
                  <td className="td font-medium">{PAYMENT_LABEL[x.method]}</td>
                  <td className="td text-right">{x.orders} pesanan</td>
                  <td className="td text-right font-semibold">{rupiah(x.total)}</td>
                </tr>
              ))}
              {methods.length === 0 && (
                <tr>
                  <td className="td text-center text-stone-500">Belum ada transaksi.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="card overflow-x-auto p-0">
          <h3 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">7 hari terakhir</h3>
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="th">Tanggal</th>
                <th className="th text-right">Tunai</th>
                <th className="th text-right">Non-tunai</th>
                <th className="th text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {week.map((d, i) => {
                const cash = d.reduce((a, r) => a + r.cash, 0);
                const non = d.reduce((a, r) => a + r.nonCash, 0);
                return (
                  <tr key={days[i]}>
                    <td className="td">{fmtDayLabel(days[i])}</td>
                    <td className="td text-right">{rupiah(cash)}</td>
                    <td className="td text-right">{rupiah(non)}</td>
                    <td className="td text-right font-semibold">{rupiah(cash + non)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
