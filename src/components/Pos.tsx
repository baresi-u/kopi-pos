'use client';

import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { api } from './api';
import { PAYMENT_LABEL, rupiah } from '@/lib/format';

type MenuItem = { id: string; name: string; category: string; price: number; stockStatus: string };
type TableOpt = { id: string; number: string };
type Awaiting = {
  id: string;
  code: string;
  tableLabel: string | null;
  customerName: string;
  total: number;
  createdAt: string;
  summary: string;
};
type Recent = {
  id: string;
  code: string;
  tableLabel: string | null;
  customerName: string;
  total: number;
  paymentMethod: string | null;
};
type Result = { code: string; method: 'CASH' | 'CARD' | 'ONLINE'; paymentUrl: string | null; paid: boolean; change?: number };

export default function Pos({
  menu,
  tables,
  taxRate,
}: {
  menu: MenuItem[];
  tables: TableOpt[];
  taxRate: number;
}) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [customer, setCustomer] = useState('');
  const [tableId, setTableId] = useState('');
  const [category, setCategory] = useState('Semua');
  const [search, setSearch] = useState('');
  const [received, setReceived] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [qr, setQr] = useState('');
  const [awaiting, setAwaiting] = useState<Awaiting[]>([]);
  const [recent, setRecent] = useState<Recent[]>([]);

  const categories = useMemo(() => ['Semua', ...Array.from(new Set(menu.map((m) => m.category)))], [menu]);
  const shown = menu.filter(
    (m) =>
      (category === 'Semua' || m.category === category) && m.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const lines = menu.filter((m) => cart[m.id] > 0);
  const subtotal = lines.reduce((s, m) => s + m.price * cart[m.id], 0);
  const tax = Math.round(subtotal * taxRate);
  const total = subtotal + tax;
  const receivedNum = Number(received.replace(/\D/g, '')) || 0;

  function change(id: string, d: number) {
    setCart((c) => {
      const q = Math.max(0, Math.min(50, (c[id] ?? 0) + d));
      const n = { ...c };
      if (q === 0) delete n[id];
      else n[id] = q;
      return n;
    });
  }

  async function refreshLists() {
    try {
      const res = await fetch('/api/orders/pending', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setAwaiting(data.awaiting);
      setRecent(data.recent);
    } catch {
      /* abaikan error jaringan sesaat */
    }
  }

  useEffect(() => {
    refreshLists();
    const t = setInterval(refreshLists, 5000);
    return () => clearInterval(t);
  }, []);

  // QR untuk pembayaran online yang dibuat kasir
  useEffect(() => {
    if (result?.paymentUrl && !result.paid) {
      QRCode.toDataURL(result.paymentUrl, { margin: 1, width: 260 }).then(setQr).catch(() => setQr(''));
    } else setQr('');
  }, [result?.paymentUrl, result?.paid]);

  // Tunggu pembayaran online berhasil
  useEffect(() => {
    if (!result || result.method !== 'ONLINE' || result.paid) return;
    const code = result.code;
    const t = setInterval(async () => {
      const res = await fetch(`/api/public/orders/${code}`, { cache: 'no-store' });
      if (!res.ok) return;
      const d = await res.json();
      if (d.status === 'PAID' || d.status === 'COMPLETED') {
        setResult((r) => (r && r.code === code ? { ...r, paid: true } : r));
        refreshLists();
      } else if (d.status === 'CANCELLED') {
        setResult(null);
        setError('Pembayaran dibatalkan / kedaluwarsa');
      }
    }, 3000);
    return () => clearInterval(t);
  }, [result]);

  async function checkout(pay: 'CASH' | 'CARD' | 'ONLINE') {
    setError('');
    if (lines.length === 0) return setError('Keranjang masih kosong');
    if (pay === 'CASH' && received && receivedNum < total) return setError('Uang diterima kurang dari total');
    setBusy(true);
    try {
      const data = await api<{ order: { code: string }; paymentUrl: string | null }>('/api/orders', 'POST', {
        customerName: customer,
        tableId: tableId || null,
        pay,
        lines: lines.map((m) => ({ menuItemId: m.id, qty: cart[m.id] })),
      });
      setResult({
        code: data.order.code,
        method: pay,
        paymentUrl: data.paymentUrl,
        paid: pay !== 'ONLINE',
        change: pay === 'CASH' && receivedNum > total ? receivedNum - total : undefined,
      });
      setCart({});
      setCustomer('');
      setTableId('');
      setReceived('');
      refreshLists();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function confirm(id: string, method: 'CASH' | 'CARD') {
    try {
      await api(`/api/orders/${id}/pay`, 'POST', { method });
      refreshLists();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  async function cancel(id: string) {
    if (!window.confirm('Batalkan pesanan ini?')) return;
    try {
      await api(`/api/orders/${id}/cancel`, 'POST');
      refreshLists();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        {awaiting.length > 0 && (
          <section className="card border-amber-300 bg-amber-50">
            <h2 className="mb-2 font-semibold text-amber-900">Menunggu bayar di kasir ({awaiting.length})</h2>
            <div className="space-y-2">
              {awaiting.map((o) => (
                <div key={o.id} className="rounded-lg border border-amber-200 bg-white p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">
                        {o.tableLabel ? `Meja ${o.tableLabel}` : 'Take away'} · {o.customerName}
                      </div>
                      <div className="text-xs text-stone-500">{o.summary}</div>
                    </div>
                    <div className="text-right font-bold">{rupiah(o.total)}</div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button className="btn-primary" onClick={() => confirm(o.id, 'CASH')}>
                      Terima Tunai
                    </button>
                    <button className="btn-secondary" onClick={() => confirm(o.id, 'CARD')}>
                      Kartu (EDC)
                    </button>
                    <button className="btn-ghost-danger" onClick={() => cancel(o.id)}>
                      Batalkan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="card space-y-3">
          <div className="flex flex-wrap gap-2">
            <input
              className="input max-w-xs"
              placeholder="Cari menu…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="flex flex-wrap gap-1">
              {categories.map((c) => (
                <button key={c} className={category === c ? 'btn-primary' : 'btn-secondary'} onClick={() => setCategory(c)}>
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
            {shown.map((m) => {
              const out = m.stockStatus === 'SOLD_OUT';
              return (
                <button
                  key={m.id}
                  disabled={out}
                  onClick={() => change(m.id, 1)}
                  className={`rounded-xl border p-3 text-left transition ${
                    out ? 'cursor-not-allowed border-stone-200 bg-stone-100 opacity-60' : 'border-stone-200 bg-white hover:border-brand-500'
                  }`}
                >
                  <div className="text-sm font-medium leading-tight">{m.name}</div>
                  <div className="mt-1 text-sm text-stone-600">{rupiah(m.price)}</div>
                  {out && <span className="badge mt-1 bg-red-100 text-red-700">Habis</span>}
                  {m.stockStatus === 'LOW' && <span className="badge mt-1 bg-amber-100 text-amber-800">Menipis</span>}
                  {cart[m.id] > 0 && <span className="badge mt-1 ml-1 bg-brand-600 text-white">{cart[m.id]}</span>}
                </button>
              );
            })}
            {shown.length === 0 && <p className="col-span-full text-sm text-stone-500">Menu tidak ditemukan.</p>}
          </div>
        </section>

        {recent.length > 0 && (
          <section className="card">
            <h2 className="mb-2 font-semibold">Pesanan terbayar hari ini (cetak ulang)</h2>
            <div className="divide-y text-sm">
              {recent.map((o) => (
                <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    {o.tableLabel ? `Meja ${o.tableLabel}` : 'Take away'} · {o.customerName}
                    <span className="ml-2 text-xs text-stone-500">
                      {rupiah(o.total)} · {o.paymentMethod ? PAYMENT_LABEL[o.paymentMethod] : '-'}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <a className="btn-secondary px-2 py-1" target="_blank" href={`/print/${o.code}/customer`}>
                      Struk
                    </a>
                    <a className="btn-secondary px-2 py-1" target="_blank" href={`/print/${o.code}/bar`}>
                      Bar
                    </a>
                    <a className="btn-secondary px-2 py-1" target="_blank" href={`/print/${o.code}/kitchen`}>
                      Kitchen
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
        {result && (
          <div className={`card ${result.paid ? 'border-green-300 bg-green-50' : 'border-amber-300 bg-amber-50'}`}>
            {result.paid ? (
              <>
                <div className="font-semibold text-green-800">Pembayaran berhasil ✔</div>
                {result.change !== undefined && (
                  <div className="text-sm">Kembalian: <b>{rupiah(result.change)}</b></div>
                )}
                <p className="mt-1 text-xs text-stone-600">Tiket sudah masuk ke layar Bar &amp; Kitchen.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <a className="btn-primary" target="_blank" href={`/print/${result.code}/customer?auto=1`}>
                    Cetak Struk Customer
                  </a>
                  <button className="btn-secondary" onClick={() => setResult(null)}>
                    Tutup
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="font-semibold text-amber-900">Menunggu pembayaran online…</div>
                <p className="text-xs text-stone-600">
                  Minta customer scan QR ini. Pesanan baru diproses bar &amp; dapur setelah pembayaran berhasil.
                </p>
                {qr && <img src={qr} alt="QR pembayaran" className="mx-auto my-2 h-52 w-52" />}
                {result.paymentUrl && (
                  <a className="btn-secondary w-full" target="_blank" href={result.paymentUrl}>
                    Buka halaman pembayaran
                  </a>
                )}
                <button className="btn-secondary mt-2 w-full" onClick={() => setResult(null)}>
                  Tutup (pesanan tetap diproses otomatis setelah lunas)
                </button>
              </>
            )}
          </div>
        )}

        <div className="card space-y-3">
          <h2 className="font-semibold">Pesanan baru</h2>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Nama customer</label>
              <input className="input" maxLength={40} value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Customer" />
            </div>
            <div>
              <label className="label">Meja</label>
              <select className="input" value={tableId} onChange={(e) => setTableId(e.target.value)}>
                <option value="">Take away</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    Meja {t.number}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="max-h-72 divide-y overflow-y-auto">
            {lines.length === 0 && <p className="py-4 text-center text-sm text-stone-500">Belum ada item.</p>}
            {lines.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <div className="min-w-0">
                  <div className="truncate font-medium">{m.name}</div>
                  <div className="text-xs text-stone-500">{rupiah(m.price)}</div>
                </div>
                <div className="flex items-center gap-1">
                  <button className="btn-secondary h-7 w-7 px-0" onClick={() => change(m.id, -1)}>
                    −
                  </button>
                  <span className="w-6 text-center">{cart[m.id]}</span>
                  <button className="btn-secondary h-7 w-7 px-0" onClick={() => change(m.id, 1)}>
                    +
                  </button>
                </div>
                <div className="w-20 text-right">{rupiah(m.price * cart[m.id])}</div>
              </div>
            ))}
          </div>

          <div className="space-y-0.5 border-t pt-2 text-sm">
            <div className="flex justify-between text-stone-600">
              <span>Subtotal</span>
              <span>{rupiah(subtotal)}</span>
            </div>
            {tax > 0 && (
              <div className="flex justify-between text-stone-600">
                <span>Pajak</span>
                <span>{rupiah(tax)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>{rupiah(total)}</span>
            </div>
          </div>

          <div>
            <label className="label">Uang diterima (tunai, opsional)</label>
            <input
              className="input"
              inputMode="numeric"
              value={received}
              onChange={(e) => setReceived(e.target.value)}
              placeholder="0"
            />
            {receivedNum > total && total > 0 && (
              <div className="mt-1 text-sm text-green-700">Kembalian: {rupiah(receivedNum - total)}</div>
            )}
          </div>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          <div className="grid grid-cols-2 gap-2">
            <button className="btn-primary" disabled={busy || lines.length === 0} onClick={() => checkout('CASH')}>
              Tunai
            </button>
            <button className="btn-secondary" disabled={busy || lines.length === 0} onClick={() => checkout('CARD')}>
              Kartu (EDC)
            </button>
          </div>
          <button className="btn-secondary w-full" disabled={busy || lines.length === 0} onClick={() => checkout('ONLINE')}>
            QRIS / GoPay / Transfer Bank
          </button>
          {lines.length > 0 && (
            <button className="btn-ghost-danger w-full" onClick={() => setCart({})}>
              Kosongkan keranjang
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
