'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';

type T = { id: string; number: string; url: string; qr: string };

export default function TableManager({
  tables,
  branchId,
  branchName,
}: {
  tables: T[];
  branchId: string;
  branchName: string;
}) {
  const router = useRouter();
  const [number, setNumber] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/api/tables', 'POST', { number, branchId });
      setNumber('');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(t: T) {
    if (!window.confirm(`Hapus Meja ${t.number}? QR meja ini tidak akan berlaku lagi.`)) return;
    try {
      await api(`/api/tables/${t.id}`, 'DELETE');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-end gap-2">
        <form onSubmit={add} className="card flex flex-wrap items-end gap-2">
          <div>
            <label className="label">Nomor meja baru</label>
            <input className="input w-32" required maxLength={10} value={number} onChange={(e) => setNumber(e.target.value)} placeholder="11" />
          </div>
          <button className="btn-primary" disabled={busy}>
            Tambah meja
          </button>
        </form>
        <button className="btn-secondary" onClick={() => window.print()}>
          Cetak semua QR
        </button>
      </div>
      {error && <p className="no-print rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="qr-sheet grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tables.map((t) => (
          <div key={t.id} className="qr-card card flex flex-col items-center gap-1 text-center">
            <div className="text-xs text-stone-500">{branchName}</div>
            <div className="text-2xl font-extrabold text-brand-900">MEJA {t.number}</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={t.qr} alt={`QR meja ${t.number}`} className="h-40 w-40" />
            <div className="text-xs">Scan untuk memesan &amp; membayar</div>
            <button className="no-print btn-ghost-danger mt-1 px-2 py-1" onClick={() => remove(t)}>
              Hapus
            </button>
          </div>
        ))}
      </div>
      {tables.length === 0 && <p className="card text-center text-stone-500">Belum ada meja.</p>}
    </div>
  );
}
