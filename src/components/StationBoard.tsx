'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { PAYMENT_LABEL, fmtTime } from '@/lib/format';

type Ticket = {
  id: string;
  code: string;
  tableLabel: string | null;
  customerName: string;
  paymentMethod: string | null;
  paidAt: string | null;
  printed: boolean;
  items: { id: string; name: string; qty: number; note: string | null }[];
};

/**
 * Layar Bar / Kitchen. Hanya menampilkan pesanan yang SUDAH DIBAYAR (status PAID).
 * Opsi "Cetak otomatis" memuat tiket di iframe tersembunyi dan memanggil print().
 * Agar tanpa dialog, buka Chrome di PC printer dengan flag --kiosk-printing (lihat README).
 */
export default function StationBoard({ station, branchId }: { station: 'bar' | 'kitchen'; branchId: string }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [error, setError] = useState('');
  const [auto, setAuto] = useState(false);
  const handled = useRef<Set<string>>(new Set());
  const upper = station === 'bar' ? 'BAR' : 'KITCHEN';

  useEffect(() => {
    try {
      setAuto(localStorage.getItem(`autoprint:${station}`) === '1');
    } catch {
      /* abaikan */
    }
  }, [station]);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/station/${station}?branch=${branchId}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat');
      setTickets(data.orders);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [station, branchId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  const markPrinted = useCallback(
    async (id: string) => {
      try {
        await api(`/api/orders/${id}/station`, 'POST', { station: upper, action: 'printed' });
      } catch {
        /* abaikan */
      }
    },
    [upper],
  );

  const printInFrame = useCallback(
    (code: string, id: string) => {
      const f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
      f.src = `/print/${code}/${station}?auto=1`;
      document.body.appendChild(f);
      setTimeout(() => f.remove(), 60000);
      markPrinted(id);
    },
    [station, markPrinted],
  );

  // Cetak otomatis tiket baru (sekali per pesanan)
  useEffect(() => {
    if (!auto) return;
    for (const t of tickets) {
      if (t.printed || handled.current.has(t.id)) continue;
      handled.current.add(t.id);
      printInFrame(t.code, t.id);
    }
  }, [tickets, auto, printInFrame]);

  function toggleAuto(v: boolean) {
    setAuto(v);
    try {
      localStorage.setItem(`autoprint:${station}`, v ? '1' : '0');
    } catch {
      /* abaikan */
    }
  }

  async function done(id: string) {
    try {
      await api(`/api/orders/${id}/station`, 'POST', { station: upper, action: 'done' });
      load();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{station === 'bar' ? 'Layar Bar' : 'Layar Kitchen'}</h1>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={auto} onChange={(e) => toggleAuto(e.target.checked)} />
          Cetak otomatis tiket baru
        </label>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {tickets.length === 0 && !error && (
        <p className="card text-center text-stone-500">Belum ada pesanan yang sudah dibayar.</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tickets.map((t) => (
          <div key={t.id} className="card space-y-2 border-2 border-brand-500">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-3xl font-extrabold text-brand-900">
                  {t.tableLabel ? `MEJA ${t.tableLabel}` : 'TAKE AWAY'}
                </div>
                <div className="font-medium">{t.customerName}</div>
              </div>
              <div className="text-right text-xs text-stone-500">
                {t.paidAt && <div>Dibayar {fmtTime(t.paidAt)}</div>}
                {t.paymentMethod && <div>{PAYMENT_LABEL[t.paymentMethod]}</div>}
                {t.printed && <span className="badge bg-stone-100 text-stone-600">Sudah dicetak</span>}
              </div>
            </div>
            <ul className="space-y-1 border-t pt-2">
              {t.items.map((i) => (
                <li key={i.id} className="text-sm">
                  <b>{i.qty}×</b> {i.name}
                  {i.note && <div className="text-xs italic text-stone-500">• {i.note}</div>}
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <button className="btn-primary flex-1" onClick={() => done(t.id)}>
                Selesai
              </button>
              <a
                className="btn-secondary"
                target="_blank"
                href={`/print/${t.code}/${station}`}
                onClick={() => markPrinted(t.id)}
              >
                Cetak
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
