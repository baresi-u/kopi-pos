'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { fmtTime } from '@/lib/format';
import { ROLE_LABEL, RoleName } from '@/lib/roles';

type Msg = { id: string; senderId: string | null; senderName: string; senderRole: string; body: string; createdAt: string };
export type Channel = { id: string; label: string; group: string };

export default function ChatBox({
  channels,
  meId,
  isAdmin,
  initial,
}: {
  channels: Channel[];
  meId: string;
  isAdmin: boolean;
  initial: string;
}) {
  const [active, setActive] = useState(initial);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  const load = useCallback(async (channel: string, full: boolean, after?: string) => {
    try {
      const q = new URLSearchParams({ channel });
      if (!full && after) q.set('after', after);
      const res = await fetch(`/api/chat?${q}`, { cache: 'no-store' });
      const data = await res.json();
      if (channel !== activeRef.current) return; // sudah pindah channel
      if (!res.ok) throw new Error(data.error || 'Gagal memuat chat');
      setError('');
      setMsgs((prev) => {
        if (full) return data.messages;
        const known = new Set(prev.map((m) => m.id));
        const fresh = (data.messages as Msg[]).filter((m) => !known.has(m.id));
        return fresh.length ? [...prev, ...fresh] : prev;
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    setMsgs([]);
    load(active, true);
  }, [active, load]);

  useEffect(() => {
    const t = setInterval(() => {
      const last = msgs[msgs.length - 1]?.createdAt;
      load(active, !last, last);
    }, 3000);
    return () => clearInterval(t);
  }, [active, msgs, load]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [msgs.length, active]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText('');
    try {
      const data = await api<{ message: Msg }>('/api/chat', 'POST', { channel: active, body });
      setMsgs((prev) => (prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]));
    } catch (err) {
      setError((err as Error).message);
      setText(body);
    }
  }

  async function del(id: string) {
    try {
      await api(`/api/chat/${id}`, 'DELETE');
      setMsgs((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const groups = Array.from(new Set(channels.map((c) => c.group)));
  const shown = channels.filter((c) => c.label.toLowerCase().includes(filter.trim().toLowerCase()));
  const current = channels.find((c) => c.id === active);

  return (
    <div className="grid h-[calc(100vh-9rem)] min-h-[420px] gap-3 md:grid-cols-[260px_1fr]">
      <aside className="card flex min-h-0 flex-col gap-2 overflow-hidden p-3">
        <input className="input" placeholder="Cari orang / channel…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
          {groups.map((g) => {
            const list = shown.filter((c) => c.group === g);
            if (list.length === 0) return null;
            return (
              <div key={g}>
                <div className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">{g}</div>
                {list.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActive(c.id)}
                    className={`block w-full truncate rounded-lg px-2 py-1.5 text-left text-sm ${
                      c.id === active ? 'bg-brand-600 text-white' : 'hover:bg-stone-100'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </aside>

      <section className="card flex min-h-0 flex-col p-0">
        <div className="border-b px-4 py-2 font-semibold">{current?.label ?? 'Chat'}</div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
          {msgs.length === 0 && <p className="text-center text-sm text-stone-500">Belum ada pesan. Mulai percakapan.</p>}
          {msgs.map((m) => {
            const mine = m.senderId === meId;
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`group max-w-[80%] rounded-2xl px-3 py-2 text-sm ${mine ? 'bg-brand-600 text-white' : 'bg-stone-100 text-stone-900'}`}>
                  {!mine && (
                    <div className="text-xs font-semibold">
                      {m.senderName}{' '}
                      <span className="font-normal opacity-70">· {ROLE_LABEL[m.senderRole as RoleName] ?? m.senderRole}</span>
                    </div>
                  )}
                  <div className="whitespace-pre-wrap break-words">{m.body}</div>
                  <div className="mt-0.5 flex items-center justify-end gap-2 text-[10px] opacity-70">
                    {fmtTime(m.createdAt)}
                    {(mine || isAdmin) && (
                      <button className="underline" onClick={() => del(m.id)}>
                        hapus
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottom} />
        </div>
        {error && <p className="mx-4 mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <form onSubmit={send} className="flex gap-2 border-t p-3">
          <input className="input" maxLength={1000} placeholder="Tulis pesan…" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn-primary" disabled={!text.trim()}>
            Kirim
          </button>
        </form>
      </section>
    </div>
  );
}
