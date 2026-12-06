import { rupiah } from '@/lib/format';

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card">
      <div className="text-xs text-stone-500">{label}</div>
      <div className="mt-1 text-2xl font-bold text-brand-900">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-stone-500">{sub}</div>}
    </div>
  );
}

export type Money = { name: string; orders: number; total: number; cash: number; nonCash: number };

/** Tabel kas per cabang: tunai vs non-tunai. */
export function CashTable({ title, rows }: { title: string; rows: Money[] }) {
  const sum = rows.reduce(
    (a, r) => ({ orders: a.orders + r.orders, total: a.total + r.total, cash: a.cash + r.cash, nonCash: a.nonCash + r.nonCash }),
    { orders: 0, total: 0, cash: 0, nonCash: 0 },
  );
  return (
    <div className="card overflow-x-auto p-0">
      <h3 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">{title}</h3>
      <table className="w-full">
        <thead>
          <tr className="border-b">
            <th className="th">Cabang</th>
            <th className="th text-right">Pesanan</th>
            <th className="th text-right">Tunai</th>
            <th className="th text-right">Non-tunai</th>
            <th className="th text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.name}>
              <td className="td font-medium">{r.name}</td>
              <td className="td text-right">{r.orders}</td>
              <td className="td text-right">{rupiah(r.cash)}</td>
              <td className="td text-right">{rupiah(r.nonCash)}</td>
              <td className="td text-right font-semibold">{rupiah(r.total)}</td>
            </tr>
          ))}
          {rows.length > 1 && (
            <tr className="bg-stone-50 font-bold">
              <td className="td">Semua cabang</td>
              <td className="td text-right">{sum.orders}</td>
              <td className="td text-right">{rupiah(sum.cash)}</td>
              <td className="td text-right">{rupiah(sum.nonCash)}</td>
              <td className="td text-right">{rupiah(sum.total)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
