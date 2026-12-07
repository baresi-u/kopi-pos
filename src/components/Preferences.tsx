'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';
import { ACCENTS, ACCENT_LABEL, AccentName, THEMES, THEME_LABEL, ThemeName } from '@/lib/roles';

const SWATCH: Record<AccentName, string> = { brown: '#8b5a31', green: '#2f7d47', blue: '#2f64a6', rose: '#b03356' };

export function ThemeForm({ theme, accent }: { theme: string; accent: string }) {
  const router = useRouter();
  const [t, setT] = useState(theme as ThemeName);
  const [a, setA] = useState(accent as AccentName);
  const [error, setError] = useState('');

  async function save(next: { theme?: ThemeName; accent?: AccentName }) {
    setError('');
    if (next.theme) setT(next.theme);
    if (next.accent) setA(next.accent);
    try {
      await api('/api/me/preferences', 'PATCH', next);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="card max-w-md space-y-3">
      <h2 className="font-semibold">Tampilan</h2>
      <div>
        <div className="label">Tema</div>
        <div className="flex gap-2">
          {THEMES.map((x) => (
            <button key={x} className={t === x ? 'btn-primary' : 'btn-secondary'} onClick={() => save({ theme: x })}>
              {THEME_LABEL[x]}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="label">Warna aksen</div>
        <div className="flex flex-wrap gap-2">
          {ACCENTS.map((x) => (
            <button
              key={x}
              onClick={() => save({ accent: x })}
              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${a === x ? 'border-brand-600 ring-2 ring-brand-100' : 'border-stone-300'}`}
            >
              <span className="h-4 w-4 rounded-full" style={{ background: SWATCH[x] }} />
              {ACCENT_LABEL[x]}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <p className="text-xs text-stone-500">Pengaturan ini hanya berlaku untuk akun Anda.</p>
    </div>
  );
}

export function HoursForm({
  unit,
  canEdit,
}: {
  unit: { id: string; name: string; openTime: string; closeTime: string; enforceHours: boolean };
  canEdit: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(unit.openTime);
  const [close, setClose] = useState(unit.closeTime);
  const [enforce, setEnforce] = useState(unit.enforceHours);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await api(`/api/branches/${unit.id}`, 'PATCH', { openTime: open, closeTime: close, enforceHours: enforce });
      setMsg({ ok: true, text: 'Jam kerja disimpan.' });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-3 border-t py-3 first:border-t-0">
      <div className="min-w-[10rem] font-medium">{unit.name}</div>
      <div>
        <label className="label">Buka</label>
        <input className="input w-28" type="time" value={open} disabled={!canEdit} onChange={(e) => setOpen(e.target.value)} />
      </div>
      <div>
        <label className="label">Tutup</label>
        <input className="input w-28" type="time" value={close} disabled={!canEdit} onChange={(e) => setClose(e.target.value)} />
      </div>
      <label className="flex items-center gap-2 pb-2 text-sm">
        <input type="checkbox" checked={enforce} disabled={!canEdit} onChange={(e) => setEnforce(e.target.checked)} />
        Tolak pesanan QR di luar jam kerja
      </label>
      {canEdit && (
        <button className="btn-primary" disabled={busy} onClick={save}>
          Simpan
        </button>
      )}
      {msg && <span className={`pb-2 text-sm ${msg.ok ? 'text-green-700' : 'text-red-700'}`}>{msg.text}</span>}
    </div>
  );
}
