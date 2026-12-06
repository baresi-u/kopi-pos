'use client';

import { use, useState } from 'react';

const METHODS = [
  { id: 'QRIS', label: 'QRIS' },
  { id: 'GOPAY', label: 'GoPay' },
  { id: 'BANK_TRANSFER', label: 'Transfer Bank' },
];

/** Halaman simulasi pembayaran: hanya berfungsi bila MIDTRANS_SERVER_KEY kosong (mode uji). */
export default function PaySim({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [method, setMethod] = useState('QRIS');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function pay() {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/pay-sim/${code}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) window.location.href = `/track/${code}`;
    else {
      setError(data.error || 'Gagal');
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm items-center p-4">
      <div className="card w-full space-y-4">
        <h1 className="text-lg font-bold">Simulasi Pembayaran</h1>
        <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
          Mode uji (Midtrans belum dikonfigurasi). Di production halaman ini diganti Midtrans Snap yang asli.
        </p>
        <p className="text-xs text-stone-500">Pesanan {code}</p>
        <div className="grid grid-cols-3 gap-2">
          {METHODS.map((m) => (
            <button
              key={m.id}
              onClick={() => setMethod(m.id)}
              className={method === m.id ? 'btn-primary' : 'btn-secondary'}
            >
              {m.label}
            </button>
          ))}
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full" onClick={pay} disabled={busy}>
          Anggap Pembayaran Berhasil
        </button>
      </div>
    </main>
  );
}
