'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';
import { OPTIONAL_UNIT_ROLES, ROLE_LABEL, RoleName, UNIT_TYPE_LABEL, UnitTypeName } from '@/lib/roles';

type Member = {
  id: string;
  name: string;
  username: string;
  role: RoleName;
  branchId: string | null;
  branchName: string | null;
  canDelete: boolean;
};
type Unit = { id: string; name: string; type: UnitTypeName };

export default function TeamManager({
  members,
  creatable,
  units,
  canPickUnit,
}: {
  members: Member[];
  creatable: RoleName[];
  units: Unit[];
  /** true bila pembuat boleh memilih cabang / Pusat sendiri (cakupan global). */
  canPickUnit: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    username: '',
    password: '',
    role: (creatable[0] ?? 'STAFF') as RoleName,
    branchId: units.find((u) => u.type === 'COFFEE_SHOP')?.id ?? units[0]?.id ?? '',
  });
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);

  const optional = OPTIONAL_UNIT_ROLES.includes(form.role);

  const UnitOptions = ({ role }: { role: RoleName }) => (
    <>
      {units.filter((u) => role !== 'MECHANIC' || u.type === 'WORKSHOP').map((u) => (
        <option key={u.id} value={u.id}>
          {u.name} · {UNIT_TYPE_LABEL[u.type]}
        </option>
      ))}
    </>
  );

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setOk('');
    setBusy(true);
    try {
      await api('/api/users', 'POST', { ...form, branchId: canPickUnit ? form.branchId : undefined });
      setOk(`Akun ${form.name} ditambahkan.`);
      setForm({ ...form, name: '', username: '', password: '' });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(m: Member) {
    if (!window.confirm(`Hapus akun ${m.name} (@${m.username})?`)) return;
    setError('');
    try {
      await api(`/api/users/${m.id}`, 'DELETE');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function move(m: Member, branchId: string) {
    setError('');
    try {
      await api(`/api/users/${m.id}`, 'PATCH', { branchId });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      {creatable.length > 0 ? (
        <form onSubmit={add} className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="label">Nama</label>
            <input className="input" required minLength={2} maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Username</label>
            <input className="input" required autoCapitalize="none" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} />
          </div>
          <div>
            <label className="label">Password (min. 8)</label>
            <input className="input" required minLength={8} type="text" autoComplete="off" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div>
            <label className="label">Jabatan</label>
            <select className="input" value={form.role} onChange={(e) => {
                const role = e.target.value as RoleName;
                const first = units.find((u) => role !== 'MECHANIC' || u.type === 'WORKSHOP');
                const cur = units.find((u) => u.id === form.branchId);
                const bad = role === 'MECHANIC' && cur?.type !== 'WORKSHOP';
                setForm({ ...form, role, branchId: bad ? (first?.id ?? '') : form.branchId });
              }}>
              {creatable.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
          {canPickUnit && (
            <div>
              <label className="label">Penempatan (cabang / Pusat)</label>
              <select className="input" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                {optional && <option value="">Semua cabang (tanpa penempatan)</option>}
                <UnitOptions role={form.role} />
              </select>
            </div>
          )}
          <div className="flex items-end">
            <button className="btn-primary w-full" disabled={busy}>
              Tambah anggota
            </button>
          </div>
          {!canPickUnit && (
            <p className="text-xs text-stone-500 sm:col-span-2 lg:col-span-6">
              Akun baru otomatis ditempatkan di unit Anda sendiri.
            </p>
          )}
        </form>
      ) : (
        <p className="card text-sm text-stone-600">Jabatan Anda tidak dapat menambah akun.</p>
      )}

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {ok && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{ok}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead className="border-b bg-stone-50">
            <tr>
              <th className="th">Nama</th>
              <th className="th">Username</th>
              <th className="th">Jabatan</th>
              <th className="th">Penempatan</th>
              <th className="th" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {members.map((m) => (
              <tr key={m.id}>
                <td className="td font-medium">{m.name}</td>
                <td className="td text-stone-600">@{m.username}</td>
                <td className="td">{ROLE_LABEL[m.role]}</td>
                <td className="td text-stone-600">
                  {m.canDelete && canPickUnit ? (
                    <select
                      className="input w-auto py-1"
                      value={m.branchId ?? ''}
                      onChange={(e) => move(m, e.target.value)}
                      aria-label={`Penempatan ${m.name}`}
                    >
                      {OPTIONAL_UNIT_ROLES.includes(m.role) && <option value="">Semua cabang</option>}
                      <UnitOptions role={m.role} />
                    </select>
                  ) : (
                    (m.branchName ?? 'Semua cabang')
                  )}
                </td>
                <td className="td text-right">
                  {m.canDelete && (
                    <button className="btn-ghost-danger px-2 py-1" onClick={() => remove(m)}>
                      Hapus
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {members.length === 0 && (
              <tr>
                <td className="td text-center text-stone-500" colSpan={5}>
                  Belum ada anggota.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
