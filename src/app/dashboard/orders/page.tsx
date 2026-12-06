import { Suspense } from 'react';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { ORDER_VIEW_ROLES } from '@/lib/roles';
import { scopeBranch } from '@/lib/scope';
import { BranchPicker } from '@/components/Nav';
import { PAYMENT_LABEL, STATUS_LABEL, fmtDateTime, rupiah } from '@/lib/format';

const TONE: Record<string, string> = {
  PENDING_PAYMENT: 'bg-amber-100 text-amber-800',
  AWAITING_CASH: 'bg-amber-100 text-amber-800',
  PAID: 'bg-blue-100 text-blue-800',
  COMPLETED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-red-100 text-red-700',
};

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const s = await requireSession(ORDER_VIEW_ROLES);
  const sp = await searchParams;
  const { branches, current, canPick } = await scopeBranch(s, sp.branch);
  if (!current) return <p className="card">Belum ada cabang.</p>;

  const orders = await db.order.findMany({
    where: { branchId: current.id },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Pesanan</h1>
          <p className="text-sm text-stone-500">{current.name} · 100 pesanan terakhir</p>
        </div>
        {canPick && (
          <Suspense fallback={null}>
            <BranchPicker branches={branches} current={current.id} />
          </Suspense>
        )}
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead className="border-b bg-stone-50">
            <tr>
              <th className="th">Waktu</th>
              <th className="th">Kode</th>
              <th className="th">Meja</th>
              <th className="th">Customer</th>
              <th className="th text-right">Total</th>
              <th className="th">Pembayaran</th>
              <th className="th">Status</th>
              <th className="th" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="td whitespace-nowrap">{fmtDateTime(o.createdAt)}</td>
                <td className="td font-mono text-xs">{o.code}</td>
                <td className="td">{o.tableLabel ?? 'Take away'}</td>
                <td className="td">{o.customerName}</td>
                <td className="td text-right">{rupiah(o.total)}</td>
                <td className="td">{o.paymentMethod ? PAYMENT_LABEL[o.paymentMethod] : '-'}</td>
                <td className="td">
                  <span className={`badge ${TONE[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                </td>
                <td className="td">
                  <a className="text-brand-600 underline" target="_blank" href={`/print/${o.code}/customer`}>
                    Struk
                  </a>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td className="td text-center text-stone-500" colSpan={8}>
                  Belum ada pesanan.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
