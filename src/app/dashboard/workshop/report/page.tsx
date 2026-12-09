import { Suspense } from 'react';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { WORKSHOP_REPORT_ROLES } from '@/lib/roles';
import { BranchPicker } from '@/components/Nav';
import { SalesChart } from '@/components/Charts';
import { Stat } from '@/components/Ui';
import { PAYMENT_LABEL, addDaysKey, fmtDayLabel, rupiah, startOfWibDay, startOfWibMonth, todayKey, wibKey, wibMonthKey } from '@/lib/format';
import { JOB_STATUS_LABEL, JobStatusName, jobTotals, scopeWorkshop } from '@/lib/workshop';

export const dynamic = 'force-dynamic';

export default async function WorkshopReport({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const s = await requireSession(WORKSHOP_REPORT_ROLES);
  const { units, current, canPick } = await scopeWorkshop(s, (await searchParams).branch);
  if (!current) return <p className="card">Belum ada unit Bengkel.</p>;

  const today = todayKey();
  const from14 = startOfWibDay(addDaysKey(today, -13));
  const monthFrom = startOfWibMonth(wibMonthKey(new Date()));
  const dayFrom = startOfWibDay(today);
  const since = from14 < monthFrom ? from14 : monthFrom;

  const [payments, openJobs, doneMonth, items, allJobsMonth] = await Promise.all([
    db.workshopPayment.findMany({ where: { job: { branchId: current.id }, createdAt: { gte: since } } }),
    db.workshopJob.findMany({
      where: { branchId: current.id, status: { notIn: ['CANCELLED'] } },
      include: { items: true, payments: true },
    }),
    db.workshopJob.findMany({
      where: { branchId: current.id, doneAt: { gte: monthFrom } },
      include: { mechanic: { select: { name: true } }, items: true },
    }),
    db.workshopJobItem.findMany({
      where: { job: { branchId: current.id, status: { not: 'CANCELLED' }, createdAt: { gte: monthFrom } } },
    }),
    db.workshopJob.groupBy({ by: ['status'], where: { branchId: current.id, createdAt: { gte: monthFrom } }, _count: true }),
  ]);

  const sum = (rows: { amount: number }[]) => rows.reduce((a, p) => a + p.amount, 0);
  const todayPay = payments.filter((p) => p.createdAt >= dayFrom);
  const monthPay = payments.filter((p) => p.createdAt >= monthFrom);
  const cash = (rows: typeof payments) => sum(rows.filter((p) => p.method === 'CASH'));
  const receivable = openJobs.reduce((a, j) => a + jobTotals(j).due, 0);
  const unpaidCount = openJobs.filter((j) => jobTotals(j).due > 0 && jobTotals(j).total > 0).length;

  const days = Array.from({ length: 14 }, (_, i) => addDaysKey(today, -13 + i));
  const chart = days.map((d) => ({ label: fmtDayLabel(d), total: sum(payments.filter((p) => wibKey(p.createdAt) === d)) }));

  const methods = new Map<string, number>();
  for (const p of monthPay) methods.set(p.method, (methods.get(p.method) ?? 0) + p.amount);

  const byName = new Map<string, { kind: string; qty: number; revenue: number }>();
  for (const i of items) {
    const k = `${i.kind}:${i.name}`;
    const e = byName.get(k) ?? { kind: i.kind, qty: 0, revenue: 0 };
    e.qty += i.qty;
    e.revenue += i.qty * i.price;
    byName.set(k, e);
  }
  const topItems = [...byName.entries()].sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 8);

  const mech = new Map<string, { jobs: number; revenue: number }>();
  for (const j of doneMonth) {
    const n = j.mechanic?.name ?? '(tanpa mekanik)';
    const e = mech.get(n) ?? { jobs: 0, revenue: 0 };
    e.jobs += 1;
    e.revenue += j.items.reduce((a, i) => a + i.qty * i.price, 0);
    mech.set(n, e);
  }

  const lowParts = await db.sparePart.findMany({ where: { branchId: current.id, active: true }, orderBy: { stock: 'asc' }, take: 50 });
  const lowList = lowParts.filter((p) => p.stock <= p.minStock);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Laporan Bengkel</h1>
          <p className="text-sm text-stone-500">{current.name} · pemasukan dihitung dari pembayaran yang diterima (DP & pelunasan)</p>
        </div>
        {canPick && (
          <Suspense fallback={null}>
            <BranchPicker branches={units} current={current.id} />
          </Suspense>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pemasukan hari ini" value={rupiah(sum(todayPay))} sub={`Tunai ${rupiah(cash(todayPay))}`} />
        <Stat label="Pemasukan bulan ini" value={rupiah(sum(monthPay))} sub={`Tunai ${rupiah(cash(monthPay))} · Non-tunai ${rupiah(sum(monthPay) - cash(monthPay))}`} />
        <Stat label="Piutang (belum lunas)" value={rupiah(receivable)} sub={`${unpaidCount} order`} />
        <Stat label="Order selesai bulan ini" value={String(doneMonth.length)} />
      </div>

      <SalesChart title="Pemasukan 14 hari terakhir" kind="bar" data={chart} series={[{ key: 'total', name: 'Pemasukan' }]} />

      <div className="grid gap-3 lg:grid-cols-2">
        <Table title="Metode pembayaran (bulan ini)" head={['Metode', 'Total']} rows={[...methods.entries()].map(([m, v]) => [PAYMENT_LABEL[m], rupiah(v)])} empty="Belum ada pembayaran." />
        <Table
          title="Order masuk bulan ini per status"
          head={['Status', 'Jumlah']}
          rows={allJobsMonth.map((g) => [JOB_STATUS_LABEL[g.status as JobStatusName], String(g._count)])}
          empty="Belum ada order."
        />
        <Table
          title="Jasa & sparepart terlaris (bulan ini)"
          head={['Item', 'Qty', 'Nilai']}
          rows={topItems.map(([k, v]) => [`${k.slice(k.indexOf(':') + 1)} (${v.kind === 'PART' ? 'part' : 'jasa'})`, String(v.qty), rupiah(v.revenue)])}
          empty="Belum ada data."
        />
        <Table
          title="Kinerja mekanik (order selesai bulan ini)"
          head={['Mekanik', 'Order', 'Nilai']}
          rows={[...mech.entries()].sort((a, b) => b[1].jobs - a[1].jobs).map(([n, v]) => [n, String(v.jobs), rupiah(v.revenue)])}
          empty="Belum ada data."
        />
      </div>

      <Table
        title="Sparepart menipis / habis"
        head={['Sparepart', 'Stok', 'Batas']}
        rows={lowList.map((p) => [p.name, `${p.stock} ${p.unit}`, String(p.minStock)])}
        empty="Semua stok aman."
      />
    </div>
  );
}

function Table({ title, head, rows, empty }: { title: string; head: string[]; rows: string[][]; empty: string }) {
  return (
    <div className="card overflow-x-auto p-0">
      <h3 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">{title}</h3>
      <table className="w-full">
        <thead>
          <tr className="border-b">
            {head.map((h, i) => (
              <th key={h} className={`th ${i > 0 ? 'text-right' : ''}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={`td ${j > 0 ? 'text-right' : 'font-medium'}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td className="td text-center text-stone-500" colSpan={head.length}>
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
