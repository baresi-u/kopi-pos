'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';
import { UNIT_TYPE_LABEL, UnitTypeName } from '@/lib/roles';

type Unit = {
  id: string;
  name: string;
  code: string;
  city: string;
  type: UnitTypeName;
  openTime: string;
  closeTime: string;
  enforceHours: boolean;
  users: number;
  orders: number;
};

export default function BranchManager({ units }: { units: Unit[] }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [edit, setEdit] = useState({ name: '', city: '', code: '' });
  const [form, setForm] = useState({
    name: '',
    code: '',
    city: '',
    type: 'COFFEE_SHOP',
    openTime: '08:00',
    closeTime: '22:00',
    tableCount: '10',
    copyMenuFrom: '',
  });

  async function run(fn: () => Promise<unknown>, success?: string) {
    setError('');
    setOk('');
    setBusy(true);
    try {
      await fn();
      if (success) setOk(success);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const shops = units.filter((u) => u.type === 'COFFEE_SHOP');

  return (
    <div className="space-y-4">
      <form
        className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api('/api/branches', 'POST', {
              ...form,
              tableCount: Number(form.tableCount) || 0,
              copyMenuFrom: form.copyMenuFrom || undefined,
            });
            setForm({ ...form, name: '', code: '', city: '' });
          }, `Unit ${form.name} ditambahkan.`);
        }}
      >
        <h2 className="font-semibold sm:col-span-2 lg:col-span-4">Tambah cabang / Pusat / Bengkel</h2>
        <div>
          <label className="label">Nama</label>
          <input className="input" required minLength={2} maxLength={50} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Cabang Malang" />
        </div>
        <div>
          <label className="label">Kode (2–5 huruf)</label>
          <input className="input" required maxLength={5} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="MLG" />
        </div>
        <div>
          <label className="label">Kota</label>
          <input className="input" required maxLength={40} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Malang" />
        </div>
        <div>
          <label className="label">Jenis</label>
          <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {(Object.keys(UNIT_TYPE_LABEL) as UnitTypeName[]).map((t) => (
              <option key={t} value={t}>
                {UNIT_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Jam buka</label>
          <input className="input" type="time" value={form.openTime} onChange={(e) => setForm({ ...form, openTime: e.target.value })} />
        </div>
        <div>
          <label className="label">Jam tutup</label>
          <input className="input" type="time" value={form.closeTime} onChange={(e) => setForm({ ...form, closeTime: e.target.value })} />
        </div>
        {form.type === 'COFFEE_SHOP' && (
          <>
            <div>
              <label className="label">Jumlah meja awal</label>
              <input className="input" inputMode="numeric" value={form.tableCount} onChange={(e) => setForm({ ...form, tableCount: e.target.value.replace(/\D/g, '') })} />
            </div>
            <div>
              <label className="label">Salin menu dari</label>
              <select className="input" value={form.copyMenuFrom} onChange={(e) => setForm({ ...form, copyMenuFrom: e.target.value })}>
                <option value="">Tidak (menu kosong)</option>
                {shops.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
        <div className="flex items-end sm:col-span-2 lg:col-span-4">
          <button className="btn-primary" disabled={busy}>
            Tambah
          </button>
        </div>
      </form>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {ok && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{ok}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead className="border-b bg-stone-50">
            <tr>
              <th className="th">Nama</th>
              <th className="th">Kode</th>
              <th className="th">Kota</th>
              <th className="th">Jenis</th>
              <th className="th">Jam kerja</th>
              <th className="th text-right">Akun</th>
              <th className="th text-right">Pesanan</th>
              <th className="th" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {units.map((u) =>
              editing === u.id ? (
                <tr key={u.id}>
                  <td className="td">
                    <input className="input py-1" value={edit.name} maxLength={50} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                  </td>
                  <td className="td">
                    <input className="input w-20 py-1" value={edit.code} maxLength={5} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} />
                  </td>
                  <td className="td">
                    <input className="input py-1" value={edit.city} maxLength={40} onChange={(e) => setEdit({ ...edit, city: e.target.value })} />
                  </td>
                  <td className="td" colSpan={4}>
                    <span className="text-xs text-stone-500">Mengubah kode tidak mengubah kode pesanan lama.</span>
                  </td>
                  <td className="td text-right whitespace-nowrap">
                    <button
                      className="btn-primary mr-1 px-2 py-1"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await api(`/api/branches/${u.id}`, 'PATCH', edit);
                          setEditing(null);
                        }, 'Perubahan disimpan.')
                      }
                    >
                      Simpan
                    </button>
                    <button className="btn-secondary px-2 py-1" onClick={() => setEditing(null)}>
                      Batal
                    </button>
                  </td>
                </tr>
              ) : (
                <tr key={u.id}>
                  <td className="td font-medium">{u.name}</td>
                  <td className="td font-mono text-xs">{u.code}</td>
                  <td className="td">{u.city}</td>
                  <td className="td">{UNIT_TYPE_LABEL[u.type]}</td>
                  <td className="td whitespace-nowrap">
                    {u.openTime}–{u.closeTime}
                    {u.enforceHours && <span className="badge ml-1 bg-amber-100 text-amber-800">dikunci</span>}
                  </td>
                  <td className="td text-right">{u.users}</td>
                  <td className="td text-right">{u.orders}</td>
                  <td className="td text-right whitespace-nowrap">
                    <button
                      className="btn-secondary mr-1 px-2 py-1"
                      onClick={() => {
                        setEditing(u.id);
                        setEdit({ name: u.name, city: u.city, code: u.code });
                      }}
                    >
                      Ubah
                    </button>
                    <button
                      className="btn-ghost-danger px-2 py-1"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Hapus ${u.name}? Meja dan menu cabang ini ikut terhapus.`)) {
                          run(() => api(`/api/branches/${u.id}`, 'DELETE'), `${u.name} dihapus.`);
                        }
                      }}
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-stone-500">
        Cabang yang masih punya akun atau riwayat pesanan tidak bisa dihapus, supaya laporan keuangan tetap utuh.
      </p>
    </div>
  );
}
