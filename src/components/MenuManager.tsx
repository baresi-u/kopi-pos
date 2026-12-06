'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';
import { STOCK_LABEL, rupiah } from '@/lib/format';

type Item = { id: string; name: string; category: string; price: number; station: string; stockStatus: string };

const STOCKS = ['AVAILABLE', 'LOW', 'SOLD_OUT'] as const;
const STOCK_STYLE: Record<string, string> = {
  AVAILABLE: 'bg-green-600 text-white',
  LOW: 'bg-amber-500 text-white',
  SOLD_OUT: 'bg-red-600 text-white',
};

export default function MenuManager({
  items,
  branchId,
  canAllBranches,
}: {
  items: Item[];
  branchId: string;
  canAllBranches: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', category: '', price: '', station: 'BAR', allBranches: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>) {
    setError('');
    setBusy(true);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api('/api/menu', 'POST', {
        name: form.name,
        category: form.category,
        price: Number(form.price),
        station: form.station,
        branchId,
        allBranches: canAllBranches && form.allBranches,
      });
      setForm({ name: '', category: form.category, price: '', station: form.station, allBranches: false });
    });
  };

  const groups = new Map<string, Item[]>();
  for (const i of items) groups.set(i.category, [...(groups.get(i.category) ?? []), i]);

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label className="label">Nama menu baru</label>
          <input className="input" required minLength={2} maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="label">Kategori</label>
          <input className="input" maxLength={30} placeholder="Kopi, Makanan…" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
        </div>
        <div>
          <label className="label">Harga (Rp)</label>
          <input className="input" required inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value.replace(/\D/g, '') })} />
        </div>
        <div>
          <label className="label">Station</label>
          <select className="input" value={form.station} onChange={(e) => setForm({ ...form, station: e.target.value })}>
            <option value="BAR">Bar</option>
            <option value="KITCHEN">Kitchen</option>
          </select>
        </div>
        <div className="flex items-end">
          <button className="btn-primary w-full" disabled={busy}>
            Tambah menu
          </button>
        </div>
        {canAllBranches && (
          <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-6">
            <input type="checkbox" checked={form.allBranches} onChange={(e) => setForm({ ...form, allBranches: e.target.checked })} />
            Tambahkan ke semua cabang sekaligus
          </label>
        )}
      </form>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {[...groups.entries()].map(([cat, list]) => (
        <section key={cat} className="card overflow-x-auto p-0">
          <h2 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">{cat}</h2>
          <table className="w-full">
            <tbody className="divide-y">
              {list.map((i) => (
                <tr key={i.id}>
                  <td className="td font-medium">
                    {i.name}
                    <span className="ml-2 text-xs text-stone-400">{i.station === 'BAR' ? 'Bar' : 'Kitchen'}</span>
                  </td>
                  <td className="td">
                    <PriceCell item={i} onSave={(price) => run(() => api(`/api/menu/${i.id}`, 'PATCH', { price }))} />
                  </td>
                  <td className="td">
                    <div className="flex gap-1">
                      {STOCKS.map((st) => (
                        <button
                          key={st}
                          disabled={busy}
                          onClick={() => i.stockStatus !== st && run(() => api(`/api/menu/${i.id}`, 'PATCH', { stockStatus: st }))}
                          className={`rounded-md px-2 py-1 text-xs font-medium ${
                            i.stockStatus === st ? STOCK_STYLE[st] : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          }`}
                        >
                          {STOCK_LABEL[st]}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="td text-right">
                    <button
                      className="btn-ghost-danger px-2 py-1"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Hapus menu "${i.name}"?`)) run(() => api(`/api/menu/${i.id}`, 'DELETE'));
                      }}
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      {items.length === 0 && <p className="card text-center text-stone-500">Belum ada menu di cabang ini.</p>}
    </div>
  );
}

function PriceCell({ item, onSave }: { item: Item; onSave: (price: number) => void }) {
  const [v, setV] = useState(String(item.price));
  const changed = Number(v) !== item.price;
  return (
    <div className="flex items-center gap-1">
      <input
        className="input w-28 py-1"
        inputMode="numeric"
        value={v}
        onChange={(e) => setV(e.target.value.replace(/\D/g, ''))}
        title={rupiah(Number(v) || 0)}
      />
      {changed && v !== '' && (
        <button className="btn-secondary px-2 py-1" onClick={() => onSave(Number(v))}>
          Simpan
        </button>
      )}
    </div>
  );
}
