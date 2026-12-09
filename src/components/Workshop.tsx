'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';
import { PAYMENT_LABEL, rupiah } from '@/lib/format';
import { JOB_STATUS_LABEL, JobStatusName, WORKSHOP_PAY_METHODS } from '@/lib/workshopTypes';

function useRun() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>, after?: () => void) {
    setError('');
    setBusy(true);
    try {
      await fn();
      after?.();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { router, error, setError, busy, run };
}

const num = (v: string) => (v.trim() === '' ? 0 : Number(v.replace(/[^\d]/g, '')));

/* ---------- Order baru ---------- */
export function NewJobForm({
  branchId,
  mechanics,
}: {
  branchId: string;
  mechanics: { id: string; name: string }[];
}) {
  const { router, error, busy, run } = useRun();
  const empty = { customerName: '', customerPhone: '', vehicle: '', complaint: '', estimate: '', mechanicId: '' };
  const [f, setF] = useState(empty);
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button className="btn-primary" onClick={() => setOpen(true)}>
        + Order kerja baru
      </button>
    );
  }
  return (
    <form
      className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await api<{ id: string }>('/api/workshop/jobs', 'POST', {
            branchId,
            ...f,
            estimate: num(f.estimate),
            mechanicId: f.mechanicId || undefined,
          });
          router.push(`/dashboard/workshop/${r.id}`);
        });
      }}
    >
      <div>
        <label className="label">Nama pelanggan</label>
        <input className="input" required maxLength={60} value={f.customerName} onChange={(e) => setF({ ...f, customerName: e.target.value })} />
      </div>
      <div>
        <label className="label">No. HP (opsional)</label>
        <input className="input" inputMode="tel" maxLength={20} value={f.customerPhone} onChange={(e) => setF({ ...f, customerPhone: e.target.value })} />
      </div>
      <div>
        <label className="label">Kendaraan / barang</label>
        <input className="input" required maxLength={80} placeholder="Mis. Honda Beat B 1234 XYZ" value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Keluhan / pekerjaan custom yang diminta</label>
        <textarea className="input min-h-20" required maxLength={500} value={f.complaint} onChange={(e) => setF({ ...f, complaint: e.target.value })} />
      </div>
      <div className="space-y-3">
        <div>
          <label className="label">Estimasi biaya (Rp, opsional)</label>
          <input className="input" inputMode="numeric" value={f.estimate} onChange={(e) => setF({ ...f, estimate: e.target.value })} />
        </div>
        <div>
          <label className="label">Mekanik (opsional)</label>
          <select className="input" value={f.mechanicId} onChange={(e) => setF({ ...f, mechanicId: e.target.value })}>
            <option value="">Belum ditentukan</option>
            {mechanics.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2 lg:col-span-3">{error}</p>}
      <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
        <button className="btn-primary" disabled={busy}>
          Simpan order
        </button>
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
          Batal
        </button>
      </div>
    </form>
  );
}

/* ---------- Detail order ---------- */
type Part = { id: string; name: string; price: number; stock: number; unit: string };

export function JobControls(props: {
  id: string;
  status: JobStatusName;
  mechanicId: string | null;
  mechanics: { id: string; name: string }[];
  parts: Part[];
  canWork: boolean; // status, item
  canIntake: boolean; // pembayaran, serahkan, batal
  isMechanic: boolean;
  meId: string;
  due: number;
  total: number;
  paid: number;
}) {
  const { error, busy, run } = useRun();
  const [svc, setSvc] = useState({ name: '', price: '', qty: '1' });
  const [part, setPart] = useState({ partId: '', qty: '1' });
  const [pay, setPay] = useState({ amount: '', method: 'CASH', note: '' });
  const closed = props.status === 'PICKED_UP' || props.status === 'CANCELLED';

  const setStatus = (status: JobStatusName, confirmMsg?: string) => {
    if (confirmMsg && !confirm(confirmMsg)) return;
    run(() => api(`/api/workshop/jobs/${props.id}`, 'PATCH', { status }));
  };

  return (
    <div className="space-y-4">
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {props.canWork && !closed && (
        <div className="card space-y-3">
          <h3 className="text-sm font-semibold">Status pengerjaan</h3>
          <div className="flex flex-wrap gap-2">
            {props.status === 'QUEUE' && (
              <button className="btn-primary" disabled={busy} onClick={() => setStatus('IN_PROGRESS')}>
                Mulai dikerjakan
              </button>
            )}
            {props.status === 'IN_PROGRESS' && (
              <>
                <button className="btn-primary" disabled={busy} onClick={() => setStatus('DONE')}>
                  Tandai selesai
                </button>
                <button className="btn-secondary" disabled={busy} onClick={() => setStatus('QUEUE')}>
                  Kembalikan ke antrian
                </button>
              </>
            )}
            {props.status === 'DONE' && (
              <>
                {props.canIntake && (
                  <button
                    className="btn-primary"
                    disabled={busy || props.due > 0}
                    title={props.due > 0 ? 'Lunasi dulu' : ''}
                    onClick={() => setStatus('PICKED_UP', 'Serahkan kendaraan/barang ke pelanggan?')}
                  >
                    Serahkan ke pelanggan
                  </button>
                )}
                <button className="btn-secondary" disabled={busy} onClick={() => setStatus('IN_PROGRESS')}>
                  Buka kembali pengerjaan
                </button>
              </>
            )}
            {props.canIntake && props.paid === 0 && (
              <button className="btn-ghost-danger" disabled={busy} onClick={() => setStatus('CANCELLED', 'Batalkan order ini? Stok sparepart akan dikembalikan.')}>
                Batalkan order
              </button>
            )}
          </div>
          {props.status === 'DONE' && props.due > 0 && props.canIntake && (
            <p className="text-xs text-stone-500">Pelanggan baru bisa menerima kendaraan/barang setelah lunas.</p>
          )}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-stone-500">Mekanik:</span>
            <select
              className="input w-auto"
              value={props.mechanicId ?? ''}
              disabled={busy || (!props.canIntake && !props.isMechanic)}
              onChange={(e) => run(() => api(`/api/workshop/jobs/${props.id}`, 'PATCH', { mechanicId: e.target.value || null }))}
            >
              <option value="">Belum ditentukan</option>
              {props.mechanics
                .filter((m) => props.canIntake || m.id === props.meId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          </div>
        </div>
      )}

      {props.canWork && !closed && (
        <div className="grid gap-3 lg:grid-cols-2">
          <form
            className="card space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () => api(`/api/workshop/jobs/${props.id}/items`, 'POST', { kind: 'SERVICE', name: svc.name, price: num(svc.price), qty: Number(svc.qty) || 1 }),
                () => setSvc({ name: '', price: '', qty: '1' }),
              );
            }}
          >
            <h3 className="text-sm font-semibold">Tambah jasa / pekerjaan</h3>
            <input className="input" required placeholder="Nama jasa (mis. Cat ulang body)" maxLength={80} value={svc.name} onChange={(e) => setSvc({ ...svc, name: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input className="input" required inputMode="numeric" placeholder="Harga (Rp)" value={svc.price} onChange={(e) => setSvc({ ...svc, price: e.target.value })} />
              <input className="input" required inputMode="numeric" placeholder="Jumlah" value={svc.qty} onChange={(e) => setSvc({ ...svc, qty: e.target.value })} />
            </div>
            <button className="btn-secondary w-full" disabled={busy}>
              Tambah jasa
            </button>
          </form>

          <form
            className="card space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () => api(`/api/workshop/jobs/${props.id}/items`, 'POST', { kind: 'PART', partId: part.partId, qty: Number(part.qty) || 1 }),
                () => setPart({ partId: '', qty: '1' }),
              );
            }}
          >
            <h3 className="text-sm font-semibold">Pakai sparepart (stok otomatis berkurang)</h3>
            <select className="input" required value={part.partId} onChange={(e) => setPart({ ...part, partId: e.target.value })}>
              <option value="">Pilih sparepart…</option>
              {props.parts.map((p) => (
                <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                  {p.name} · {rupiah(p.price)} · stok {p.stock} {p.unit}
                </option>
              ))}
            </select>
            <input className="input" required inputMode="numeric" placeholder="Jumlah" value={part.qty} onChange={(e) => setPart({ ...part, qty: e.target.value })} />
            <button className="btn-secondary w-full" disabled={busy}>
              Tambah sparepart
            </button>
          </form>
        </div>
      )}

      {props.canIntake && props.status !== 'CANCELLED' && props.due > 0 && (
        <form
          className="card grid gap-2 sm:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => api(`/api/workshop/jobs/${props.id}/payments`, 'POST', { amount: num(pay.amount), method: pay.method, note: pay.note }),
              () => setPay({ amount: '', method: pay.method, note: '' }),
            );
          }}
        >
          <h3 className="text-sm font-semibold sm:col-span-4">Terima pembayaran (DP / pelunasan) · sisa {rupiah(props.due)}</h3>
          <input className="input" required inputMode="numeric" placeholder="Nominal (Rp)" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
          <select className="input" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
            {WORKSHOP_PAY_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_LABEL[m]}
              </option>
            ))}
          </select>
          <input className="input" maxLength={80} placeholder="Catatan (mis. DP 50%)" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
          <div className="flex gap-2">
            <button className="btn-primary flex-1" disabled={busy}>
              Catat
            </button>
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => setPay({ ...pay, amount: String(props.due) })}>
              Lunas
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function RemoveItemButton({ jobId, itemId }: { jobId: string; itemId: string }) {
  const { error, busy, run } = useRun();
  return (
    <>
      <button
        className="btn-ghost-danger px-2 py-1"
        disabled={busy}
        onClick={() => confirm('Hapus item ini?') && run(() => api(`/api/workshop/jobs/${jobId}/items/${itemId}`, 'DELETE'))}
      >
        Hapus
      </button>
      {error && <span className="ml-2 text-xs text-red-600">{error}</span>}
    </>
  );
}

/* ---------- Sparepart ---------- */
type PartRow = { id: string; name: string; sku: string | null; unit: string; price: number; stock: number; minStock: number; active: boolean };

export function PartsManager({ branchId, parts, canEdit }: { branchId: string; parts: PartRow[]; canEdit: boolean }) {
  const { error, busy, run } = useRun();
  const [f, setF] = useState({ name: '', sku: '', unit: 'pcs', price: '', stock: '', minStock: '' });
  const [adj, setAdj] = useState<Record<string, string>>({});
  const [price, setPrice] = useState<Record<string, string>>({});

  return (
    <div className="space-y-4">
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {canEdit && (
        <form
          className="card grid gap-3 sm:grid-cols-3 lg:grid-cols-7"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => api('/api/workshop/parts', 'POST', { branchId, ...f, price: num(f.price), stock: num(f.stock), minStock: num(f.minStock) }),
              () => setF({ name: '', sku: '', unit: 'pcs', price: '', stock: '', minStock: '' }),
            );
          }}
        >
          <div className="lg:col-span-2">
            <label className="label">Nama sparepart</label>
            <input className="input" required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Kode (opsional)</label>
            <input className="input" maxLength={30} value={f.sku} onChange={(e) => setF({ ...f, sku: e.target.value })} />
          </div>
          <div>
            <label className="label">Harga jual (Rp)</label>
            <input className="input" required inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
          </div>
          <div>
            <label className="label">Stok awal</label>
            <input className="input" inputMode="numeric" value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} />
          </div>
          <div>
            <label className="label">Batas menipis</label>
            <input className="input" inputMode="numeric" value={f.minStock} onChange={(e) => setF({ ...f, minStock: e.target.value })} />
          </div>
          <div className="flex items-end">
            <button className="btn-primary w-full" disabled={busy}>
              Tambah
            </button>
          </div>
        </form>
      )}

      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="th">Sparepart</th>
              <th className="th text-right">Harga</th>
              <th className="th text-right">Stok</th>
              <th className="th">Status</th>
              {canEdit && <th className="th text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {parts.map((p) => {
              const out = p.stock <= 0;
              const low = !out && p.stock <= p.minStock;
              return (
                <tr key={p.id} className={p.active ? '' : 'opacity-50'}>
                  <td className="td">
                    <div className="font-medium">{p.name}</div>
                    {p.sku && <div className="text-xs text-stone-500">{p.sku}</div>}
                  </td>
                  <td className="td text-right">
                    {canEdit ? (
                      <input
                        className="input w-28 text-right"
                        inputMode="numeric"
                        value={price[p.id] ?? String(p.price)}
                        onChange={(e) => setPrice({ ...price, [p.id]: e.target.value })}
                        onBlur={() => {
                          const v = num(price[p.id] ?? String(p.price));
                          if (v !== p.price) run(() => api(`/api/workshop/parts/${p.id}`, 'PATCH', { price: v }));
                        }}
                      />
                    ) : (
                      rupiah(p.price)
                    )}
                  </td>
                  <td className="td text-right font-semibold">
                    {p.stock} {p.unit}
                  </td>
                  <td className="td">
                    {out ? <span className="badge bg-red-100 text-red-700">Habis</span> : low ? <span className="badge bg-amber-100 text-amber-800">Menipis</span> : <span className="badge bg-green-100 text-green-800">Aman</span>}
                    {!p.active && <span className="badge ml-1 bg-stone-200 text-stone-700">Nonaktif</span>}
                  </td>
                  {canEdit && (
                    <td className="td">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <input
                          className="input w-20"
                          inputMode="numeric"
                          placeholder="±jml"
                          value={adj[p.id] ?? ''}
                          onChange={(e) => setAdj({ ...adj, [p.id]: e.target.value.replace(/[^\d-]/g, '') })}
                        />
                        <button
                          className="btn-secondary px-2 py-1"
                          disabled={busy || !Number(adj[p.id])}
                          onClick={() => run(() => api(`/api/workshop/parts/${p.id}`, 'PATCH', { delta: Number(adj[p.id]) }), () => setAdj({ ...adj, [p.id]: '' }))}
                        >
                          Koreksi stok
                        </button>
                        <button className="btn-secondary px-2 py-1" disabled={busy} onClick={() => run(() => api(`/api/workshop/parts/${p.id}`, 'PATCH', { active: !p.active }))}>
                          {p.active ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button className="btn-ghost-danger px-2 py-1" disabled={busy} onClick={() => confirm(`Hapus ${p.name}?`) && run(() => api(`/api/workshop/parts/${p.id}`, 'DELETE'))}>
                          Hapus
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
            {parts.length === 0 && (
              <tr>
                <td className="td text-center text-stone-500" colSpan={5}>
                  Belum ada sparepart.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-stone-500">Isi &quot;±jml&quot; lalu klik Koreksi stok: angka positif menambah (barang masuk), negatif mengurangi.</p>
    </div>
  );
}

export { JOB_STATUS_LABEL };
