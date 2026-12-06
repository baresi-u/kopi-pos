'use client';

import { use, useEffect, useState } from 'react';
import { PAYMENT_LABEL, STATUS_LABEL, rupiah } from '@/lib/format';

type Order = {
  code: string;
  status: string;
  branch: string;
  tableLabel: string | null;
  customerName: string;
  subtotal: number;
  tax: number;
  total: number;
  paymentMethod: string | null;
  paymentUrl: string | null;
  items: { name: string; qty: number; price: number; note: string | null }[];
};

const TONE: Record<string, string> = {
  PENDING_PAYMENT: 'bg-amber-100 text-amber-800',
  AWAITING_CASH: 'bg-amber-100 text-amber-800',
  PAID: 'bg-green-100 text-green-800',
  COMPLETED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-red-100 text-red-700',
};

export default function TrackPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stop = false;
    async function load() {
      const res = await fetch(`/api/public/orders/${code}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (stop) return;
      if (res.ok) setOrder(data);
      else setError(data.error || 'Pesanan tidak ditemukan');
    }
    load();
    const t = setInterval(load, 4000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [code]);

  if (error) return <main className="p-6 text-center text-red-700">{error}</main>;
  if (!order) return <main className="p-6 text-center text-stone-500">Memuat…</main>;

  const paid = order.status === 'PAID' || order.status === 'COMPLETED';

  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <div className="card space-y-3 text-center">
        <div className="text-xs text-stone-500">{order.branch}</div>
        <div className="text-4xl font-extrabold text-brand-900">
          {order.tableLabel ? `Meja ${order.tableLabel}` : 'Take Away'}
        </div>
        <div className="text-sm text-stone-600">
          Atas nama <b>{order.customerName}</b>
        </div>
        <span className={`badge px-3 py-1 text-sm ${TONE[order.status] ?? ''}`}>{STATUS_LABEL[order.status]}</span>
        {paid && order.paymentMethod && (
          <p className="text-sm text-stone-600">Dibayar via {PAYMENT_LABEL[order.paymentMethod]}</p>
        )}
        {order.status === 'PAID' && <p className="text-sm text-green-700">Pesanan Anda sedang dibuat. Mohon ditunggu ☕</p>}
        {order.status === 'COMPLETED' && <p className="text-sm text-green-700">Pesanan selesai. Selamat menikmati!</p>}
        {order.status === 'AWAITING_CASH' && (
          <p className="text-sm text-amber-800">Silakan bayar ke kasir. Pesanan diproses setelah pembayaran dikonfirmasi.</p>
        )}
        {order.status === 'PENDING_PAYMENT' && (
          <>
            <p className="text-sm text-amber-800">Selesaikan pembayaran agar pesanan diproses.</p>
            {order.paymentUrl && (
              <a className="btn-primary w-full" href={order.paymentUrl}>
                Lanjutkan Pembayaran
              </a>
            )}
          </>
        )}
        {order.status === 'CANCELLED' && (
          <p className="text-sm text-red-700">Pesanan dibatalkan / kedaluwarsa. Silakan pesan ulang dengan scan QR meja.</p>
        )}
      </div>

      <div className="card space-y-2">
        <div className="text-xs text-stone-500">Kode pesanan: {order.code}</div>
        {order.items.map((i, idx) => (
          <div key={idx} className="flex justify-between text-sm">
            <span>
              {i.qty}× {i.name}
              {i.note && <span className="block text-xs text-stone-500">• {i.note}</span>}
            </span>
            <span>{rupiah(i.price * i.qty)}</span>
          </div>
        ))}
        <hr />
        {order.tax > 0 && (
          <div className="flex justify-between text-sm text-stone-600">
            <span>Pajak</span>
            <span>{rupiah(order.tax)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold">
          <span>Total</span>
          <span>{rupiah(order.total)}</span>
        </div>
      </div>

      <a className="btn-secondary w-full" href={`/print/${order.code}/customer`} target="_blank">
        Lihat / Cetak Struk
      </a>
    </main>
  );
}
