import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { SalesChart } from '@/components/Charts';
import { Stat } from '@/components/Ui';
import { addDaysKey, fmtDayLabel, rupiah, startOfWibDay, todayKey } from '@/lib/format';
import { getBranches } from '@/lib/stats';

type Row = { name: string; qty: number; revenue: number };

/** Analitik produk — khusus Admin: ranking menu, penjualan per produk per hari, rata-rata & menu jarang dibeli. */
export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ unit?: string; days?: string; product?: string }>;
}) {
  await requireSession(['ADMIN']);
  const sp = await searchParams;

  const shops = await getBranches();
  const unit = shops.find((b) => b.id === sp.unit)?.id ?? 'all';
  const ids = unit === 'all' ? shops.map((b) => b.id) : [unit];
  const days = [7, 30, 90].includes(Number(sp.days)) ? Number(sp.days) : 30;

  const today = todayKey();
  const first = addDaysKey(today, -(days - 1));
  const from = startOfWibDay(first);
  const to = startOfWibDay(addDaysKey(today, 1));

  if (ids.length === 0) return <p className="card">Belum ada cabang coffee shop.</p>;
  const idList = Prisma.join(ids);

  const [sold, menus, orderAgg] = await Promise.all([
    db.$queryRaw<{ name: string; qty: bigint; revenue: bigint }[]>`
      SELECT oi."name" AS name, SUM(oi."qty") AS qty, SUM(oi."qty" * oi."price") AS revenue
      FROM "OrderItem" oi JOIN "Order" o ON o."id" = oi."orderId"
      WHERE o."paidAt" >= ${from} AND o."paidAt" < ${to}
        AND o."status" <> 'CANCELLED' AND o."branchId" IN (${idList})
      GROUP BY oi."name"`,
    db.$queryRaw<{ name: string }[]>`
      SELECT DISTINCT "name" AS name FROM "MenuItem" WHERE "branchId" IN (${idList})`,
    db.$queryRaw<{ orders: bigint; total: bigint; items: bigint }[]>`
      SELECT COUNT(*) AS orders, COALESCE(SUM(o."total"), 0) AS total,
             COALESCE((SELECT SUM(oi."qty") FROM "OrderItem" oi WHERE oi."orderId" IN
               (SELECT o2."id" FROM "Order" o2 WHERE o2."paidAt" >= ${from} AND o2."paidAt" < ${to}
                 AND o2."status" <> 'CANCELLED' AND o2."branchId" IN (${idList}))), 0) AS items
      FROM "Order" o
      WHERE o."paidAt" >= ${from} AND o."paidAt" < ${to}
        AND o."status" <> 'CANCELLED' AND o."branchId" IN (${idList})`,
  ]);

  // Gabungkan menu yang terjual dengan semua menu yang ada (menu tanpa penjualan = 0)
  const byName = new Map<string, Row>();
  for (const m of menus) byName.set(m.name, { name: m.name, qty: 0, revenue: 0 });
  for (const r of sold) byName.set(r.name, { name: r.name, qty: Number(r.qty), revenue: Number(r.revenue) });
  const rows = [...byName.values()].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
  const totalQty = rows.reduce((s, r) => s + r.qty, 0);

  const mostBought = rows.filter((r) => r.qty > 0).slice(0, 5);
  const leastBought = [...rows].sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name)).slice(0, 5);

  const agg = orderAgg[0] ?? { orders: 0n, total: 0n, items: 0n };
  const orders = Number(agg.orders);
  const avgOrder = orders ? Math.round(Number(agg.total) / orders) : 0;
  const avgItems = orders ? Number(agg.items) / orders : 0;

  // Penjualan per produk per hari
  const product = rows.find((r) => r.name === sp.product)?.name ?? rows.find((r) => r.qty > 0)?.name ?? rows[0]?.name;
  let daily: { key: string; label: string; qty: number; revenue: number }[] = [];
  let perBranch: { name: string; qty: number; revenue: number }[] = [];
  if (product) {
    const [perDay, perB] = await Promise.all([
      db.$queryRaw<{ day: string; qty: bigint; revenue: bigint }[]>`
        SELECT to_char(o."paidAt" AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS day,
               SUM(oi."qty") AS qty, SUM(oi."qty" * oi."price") AS revenue
        FROM "OrderItem" oi JOIN "Order" o ON o."id" = oi."orderId"
        WHERE oi."name" = ${product} AND o."paidAt" >= ${from} AND o."paidAt" < ${to}
          AND o."status" <> 'CANCELLED' AND o."branchId" IN (${idList})
        GROUP BY day`,
      db.$queryRaw<{ name: string; qty: bigint; revenue: bigint }[]>`
        SELECT b."name" AS name, SUM(oi."qty") AS qty, SUM(oi."qty" * oi."price") AS revenue
        FROM "OrderItem" oi JOIN "Order" o ON o."id" = oi."orderId" JOIN "Branch" b ON b."id" = o."branchId"
        WHERE oi."name" = ${product} AND o."paidAt" >= ${from} AND o."paidAt" < ${to}
          AND o."status" <> 'CANCELLED' AND o."branchId" IN (${idList})
        GROUP BY b."name" ORDER BY qty DESC`,
    ]);
    const map = new Map(perDay.map((d) => [d.day, d]));
    daily = Array.from({ length: days }, (_, i) => {
      const key = addDaysKey(first, i);
      const d = map.get(key);
      return { key, label: fmtDayLabel(key), qty: d ? Number(d.qty) : 0, revenue: d ? Number(d.revenue) : 0 };
    });
    perBranch = perB.map((b) => ({ name: b.name, qty: Number(b.qty), revenue: Number(b.revenue) }));
  }
  const productQty = daily.reduce((s, d) => s + d.qty, 0);
  const productRevenue = daily.reduce((s, d) => s + d.revenue, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Analitik Produk</h1>
        <p className="text-sm text-stone-500">
          {unit === 'all' ? 'Semua cabang' : shops.find((b) => b.id === unit)?.name} · {days} hari terakhir (sampai hari ini)
        </p>
      </div>

      <form method="get" className="card flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="unit">Cabang</label>
          <select id="unit" name="unit" defaultValue={unit} className="input">
            <option value="all">Semua cabang</option>
            {shops.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="days">Periode</label>
          <select id="days" name="days" defaultValue={String(days)} className="input">
            <option value="7">7 hari</option>
            <option value="30">30 hari</option>
            <option value="90">90 hari</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="product">Produk (untuk grafik)</label>
          <select id="product" name="product" defaultValue={product} className="input">
            {rows.map((r) => (
              <option key={r.name} value={r.name}>{r.name}</option>
            ))}
          </select>
        </div>
        <button className="btn-primary">Tampilkan</button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pesanan terbayar" value={String(orders)} />
        <Stat label="Rata-rata nilai pesanan" value={rupiah(avgOrder)} />
        <Stat label="Rata-rata item per pesanan" value={avgItems.toFixed(1)} />
        <Stat label="Total item terjual" value={String(totalQty)} sub={`≈ ${(totalQty / days).toFixed(1)} item/hari`} />
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Grafik penjualan: {product ?? '-'}</h2>
        {product && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Terjual" value={`${productQty} pcs`} sub={`≈ ${(productQty / days).toFixed(1)} pcs/hari`} />
              <Stat label="Pendapatan" value={rupiah(productRevenue)} />
              <Stat label="Hari terlaris" value={daily.length ? (daily.reduce((a, b) => (b.qty > a.qty ? b : a)).qty > 0 ? daily.reduce((a, b) => (b.qty > a.qty ? b : a)).label : '-') : '-'} />
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <SalesChart title="Jumlah terjual per hari" kind="bar" unit="qty" data={daily} series={[{ key: 'qty', name: 'Terjual' }]} />
              <SalesChart title="Pendapatan per hari" kind="line" data={daily} series={[{ key: 'revenue', name: 'Pendapatan' }]} />
            </div>
            {perBranch.length > 1 && (
              <div className="card overflow-x-auto p-0">
                <h3 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">Per cabang</h3>
                <table className="w-full">
                  <tbody className="divide-y">
                    {perBranch.map((b) => (
                      <tr key={b.name}>
                        <td className="td font-medium">{b.name}</td>
                        <td className="td text-right">{b.qty} pcs</td>
                        <td className="td text-right">{rupiah(b.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-2 text-sm font-semibold">Paling sering dibeli</h3>
          <ol className="space-y-1 text-sm">
            {mostBought.map((r, i) => (
              <li key={r.name} className="flex justify-between gap-2">
                <span>{i + 1}. {r.name}</span>
                <span><b>{r.qty}</b> pcs · rata-rata {(r.qty / days).toFixed(1)}/hari</span>
              </li>
            ))}
            {mostBought.length === 0 && <li className="text-stone-500">Belum ada penjualan pada periode ini.</li>}
          </ol>
        </div>
        <div className="card">
          <h3 className="mb-2 text-sm font-semibold">Paling jarang dibeli</h3>
          <ol className="space-y-1 text-sm">
            {leastBought.map((r, i) => (
              <li key={r.name} className="flex justify-between gap-2">
                <span>{i + 1}. {r.name}</span>
                <span>
                  <b>{r.qty}</b> pcs{r.qty === 0 && <span className="badge ml-1 bg-red-100 text-red-700">belum pernah laku</span>}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="card overflow-x-auto p-0">
        <h3 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">Semua menu ({rows.length})</h3>
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="th">Menu</th>
              <th className="th text-right">Terjual</th>
              <th className="th text-right">Rata-rata / hari</th>
              <th className="th text-right">Porsi</th>
              <th className="th text-right">Pendapatan</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.name}>
                <td className="td font-medium">{r.name}</td>
                <td className="td text-right">{r.qty}</td>
                <td className="td text-right">{(r.qty / days).toFixed(1)}</td>
                <td className="td text-right">{totalQty ? ((r.qty / totalQty) * 100).toFixed(1) : '0.0'}%</td>
                <td className="td text-right">{rupiah(r.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
