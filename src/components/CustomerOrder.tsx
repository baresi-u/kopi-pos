'use client';

import { useMemo, useState } from 'react';
import { rupiah } from '@/lib/format';

type Item = { id: string; name: string; category: string; price: number; stockStatus: string };

export default function CustomerOrder(props: {
  token: string;
  branchName: string;
  tableNumber: string;
  taxRate: number;
  hours: string;
  closed: boolean;
  items: Item[];
}) {
  const [name, setName] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const groups = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const i of props.items) m.set(i.category, [...(m.get(i.category) ?? []), i]);
    return [...m.entries()];
  }, [props.items]);

  const lines = props.items.filter((i) => cart[i.id] > 0);
  const subtotal = lines.reduce((s, i) => s + i.price * cart[i.id], 0);
  const tax = Math.round(subtotal * props.taxRate);
  const total = subtotal + tax;
  const count = lines.reduce((s, i) => s + cart[i.id], 0);

  function change(id: string, d: number) {
    setCart((c) => {
      const q = Math.max(0, Math.min(50, (c[id] ?? 0) + d));
      const n = { ...c };
      if (q === 0) delete n[id];
      else n[id] = q;
      return n;
    });
  }

  async function submit(payMode: 'ONLINE' | 'CASHIER') {
    setError('');
    if (name.trim().length < 2) return setError('Isi nama Anda dulu ya');
    if (count === 0) return setError('Pilih menu terlebih dahulu');
    setBusy(true);
    const res = await fetch('/api/public/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: props.token,
        customerName: name,
        payMode,
        lines: lines.map((i) => ({ menuItemId: i.id, qty: cart[i.id], note: notes[i.id] || undefined })),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Gagal membuat pesanan');
      setBusy(false);
      return;
    }
    window.location.href = payMode === 'ONLINE' && data.paymentUrl ? data.paymentUrl : `/track/${data.code}`;
  }

  return (
    <main className="mx-auto max-w-lg pb-64">
      <header className="sticky top-0 z-10 border-b bg-white px-4 py-3">
        <div className="text-xs text-stone-500">
          {props.branchName} · buka {props.hours} WIB
        </div>
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-brand-900">☕ Pesan di Meja</h1>
          <span className="rounded-lg bg-brand-600 px-3 py-1 text-sm font-bold text-white">Meja {props.tableNumber}</span>
        </div>
      </header>

      <div className="space-y-5 p-4">
        {props.closed && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Maaf, kami sedang tutup. Jam buka {props.hours} WIB. Anda tetap bisa melihat menu.
          </p>
        )}
        <div>
          <label className="label" htmlFor="cname">
            Nama Anda
          </label>
          <input
            id="cname"
            className="input"
            maxLength={40}
            placeholder="Contoh: Budi"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        {groups.map(([cat, items]) => (
          <section key={cat}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{cat}</h2>
            <div className="space-y-2">
              {items.map((i) => {
                const soldOut = i.stockStatus === 'SOLD_OUT';
                const q = cart[i.id] ?? 0;
                return (
                  <div key={i.id} className={`card p-3 ${soldOut ? 'opacity-50' : ''}`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium">{i.name}</div>
                        <div className="text-sm text-stone-600">{rupiah(i.price)}</div>
                        {soldOut && <span className="badge bg-red-100 text-red-700">Habis</span>}
                        {i.stockStatus === 'LOW' && <span className="badge bg-amber-100 text-amber-800">Hampir habis</span>}
                      </div>
                      {!soldOut && (
                        <div className="flex items-center gap-2">
                          {q > 0 && (
                            <>
                              <button className="btn-secondary h-9 w-9 px-0 text-lg" onClick={() => change(i.id, -1)}>
                                −
                              </button>
                              <span className="w-6 text-center font-semibold">{q}</span>
                            </>
                          )}
                          <button className="btn-primary h-9 w-9 px-0 text-lg" onClick={() => change(i.id, 1)}>
                            +
                          </button>
                        </div>
                      )}
                    </div>
                    {q > 0 && (
                      <input
                        className="input mt-2"
                        maxLength={100}
                        placeholder="Catatan (opsional): less sugar, tanpa es…"
                        value={notes[i.id] ?? ''}
                        onChange={(e) => setNotes((n) => ({ ...n, [i.id]: e.target.value }))}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-white p-4 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
          <div className="mx-auto max-w-lg space-y-3">
            <div className="space-y-0.5 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>{count} item</span>
                <span>{rupiah(subtotal)}</span>
              </div>
              {tax > 0 && (
                <div className="flex justify-between text-stone-600">
                  <span>Pajak</span>
                  <span>{rupiah(tax)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold">
                <span>Total</span>
                <span>{rupiah(total)}</span>
              </div>
            </div>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button className="btn-primary w-full py-3" disabled={busy || props.closed} onClick={() => submit('ONLINE')}>
              Bayar Sekarang (QRIS / GoPay / Bank)
            </button>
            <button className="btn-secondary w-full" disabled={busy || props.closed} onClick={() => submit('CASHIER')}>
              Bayar Tunai di Kasir
            </button>
            <p className="text-center text-xs text-stone-500">
              Pesanan diproses bar &amp; dapur setelah pembayaran berhasil.
            </p>
          </div>
        </div>
      )}
      {count === 0 && error && <p className="mx-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </main>
  );
}
