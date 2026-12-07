/** Jam operasional cabang (WIB). Format "HH:MM". Mendukung jam tutup lewat tengah malam. */
export const isValidTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export function wibMinutesNow(now = new Date()): number {
  const w = new Date(now.getTime() + 7 * 3600 * 1000);
  return w.getUTCHours() * 60 + w.getUTCMinutes();
}

export function isOpenNow(open: string, close: string, now = new Date()): boolean {
  const o = toMin(open);
  const c = toMin(close);
  const n = wibMinutesNow(now);
  if (o === c) return true; // 24 jam
  return o < c ? n >= o && n < c : n >= o || n < c;
}
