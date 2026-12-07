'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';
import { ACCOUNT_TYPES, ACCOUNT_TYPE_LABEL, AccountType } from '@/lib/payacc';

type Acc = {
  id: string;
  type: AccountType;
  label: string;
  provider: string | null;
  accountNumber: string;
  accountName: string;
  note: string | null;
  active: boolean;
  branchName: string | null;
};

export default function PaymentAccounts({
  accounts,
  branches,
  canEdit,
}: {
  accounts: Acc[];
  branches: { id: string; name: string }[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    type: 'GOPAY' as AccountType,
    label: '',
    provider: '',
    accountNumber: '',
    accountName: '',
    note: '',
    branchId: '',
  });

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

  return (
    <div className="space-y-4">
      {canEdit && (
        <form
          className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api('/api/payment-accounts', 'POST', form);
              setForm({ ...form, label: '', accountNumber: '', accountName: '', note: '' });
            });
          }}
        >
          <h2 className="font-semibold sm:col-span-2 lg:col-span-4">Tambah tujuan pembayaran</h2>
          <div>
            <label className="label">Jenis</label>
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as AccountType })}>
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ACCOUNT_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Label</label>
            <input className="input" required maxLength={60} placeholder="GoPay Kasir Jakarta" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          </div>
          <div>
            <label className="label">{form.type === 'BANK_TRANSFER' ? 'Nama bank' : 'Penyedia (opsional)'}</label>
            <input className="input" maxLength={40} placeholder={form.type === 'BANK_TRANSFER' ? 'BCA' : ''} value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} />
          </div>
          <div>
            <label className="label">{form.type === 'BANK_TRANSFER' ? 'Nomor rekening' : 'Nomor akun / HP'}</label>
            <input className="input" required inputMode="numeric" maxLength={40} value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} />
          </div>
          <div>
            <label className="label">Atas nama</label>
            <input className="input" required maxLength={60} value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value })} />
          </div>
          <div>
            <label className="label">Berlaku untuk</label>
            <select className="input" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              <option value="">Semua cabang</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="label">Catatan (opsional)</label>
            <input className="input" maxLength={120} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <button className="btn-primary" disabled={busy}>
              Tambah
            </button>
          </div>
        </form>
      )}

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead className="border-b bg-stone-50">
            <tr>
              <th className="th">Label</th>
              <th className="th">Jenis</th>
              <th className="th">Nomor</th>
              <th className="th">Atas nama</th>
              <th className="th">Berlaku</th>
              <th className="th">Status</th>
              {canEdit && <th className="th" />}
            </tr>
          </thead>
          <tbody className="divide-y">
            {accounts.map((a) => (
              <tr key={a.id} className={a.active ? '' : 'opacity-50'}>
                <td className="td font-medium">
                  {a.label}
                  {a.note && <div className="text-xs font-normal text-stone-500">{a.note}</div>}
                </td>
                <td className="td">
                  {ACCOUNT_TYPE_LABEL[a.type]}
                  {a.provider && <span className="text-stone-500"> · {a.provider}</span>}
                </td>
                <td className="td font-mono text-sm">{a.accountNumber}</td>
                <td className="td">{a.accountName}</td>
                <td className="td">{a.branchName ?? 'Semua cabang'}</td>
                <td className="td">
                  <span className={`badge ${a.active ? 'bg-green-100 text-green-800' : 'bg-stone-200 text-stone-600'}`}>
                    {a.active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                {canEdit && (
                  <td className="td text-right whitespace-nowrap">
                    <button className="btn-secondary mr-1 px-2 py-1" disabled={busy} onClick={() => run(() => api(`/api/payment-accounts/${a.id}`, 'PATCH', { active: !a.active }))}>
                      {a.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                    <button
                      className="btn-ghost-danger px-2 py-1"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Hapus "${a.label}"?`)) run(() => api(`/api/payment-accounts/${a.id}`, 'DELETE'));
                      }}
                    >
                      Hapus
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {accounts.length === 0 && (
              <tr>
                <td className="td text-center text-stone-500" colSpan={7}>
                  Belum ada data. {canEdit ? 'Tambahkan nomor GoPay, rekening bank, dan sebagainya di atas.' : ''}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
