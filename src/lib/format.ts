// Util format & zona waktu WIB (Jakarta, Bandung, Surabaya, Bengkulu semuanya WIB / UTC+7).

export const rupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

const WIB_MS = 7 * 3600 * 1000;

/** 'YYYY-MM-DD' pada zona WIB */
export const wibKey = (d: Date) => new Date(d.getTime() + WIB_MS).toISOString().slice(0, 10);
export const wibMonthKey = (d: Date) => wibKey(d).slice(0, 7);
export const todayKey = () => wibKey(new Date());

/** Awal hari WIB (dalam UTC) untuk key 'YYYY-MM-DD' */
export const startOfWibDay = (key: string) => new Date(Date.parse(`${key}T00:00:00Z`) - WIB_MS);

/** Awal bulan WIB untuk key 'YYYY-MM' */
export const startOfWibMonth = (key: string) => new Date(Date.parse(`${key}-01T00:00:00Z`) - WIB_MS);

export function addDaysKey(key: string, days: number) {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}

export function addMonthsKey(key: string, months: number) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  return d.toISOString().slice(0, 7);
}

export const fmtDateTime = (d: Date | string) =>
  new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(d));

export const fmtTime = (d: Date | string) =>
  new Intl.DateTimeFormat('id-ID', {
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(d));

export const fmtDayLabel = (key: string) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${key}T00:00:00Z`),
  );

export const fmtMonthLabel = (key: string) =>
  new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(
    new Date(`${key}-01T00:00:00Z`),
  );

export const PAYMENT_LABEL: Record<string, string> = {
  CASH: 'Tunai',
  QRIS: 'QRIS',
  GOPAY: 'GoPay',
  EWALLET: 'E-Wallet',
  BANK_TRANSFER: 'Transfer Bank',
  CARD: 'Kartu (EDC)',
  OTHER: 'Lainnya',
};

export const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: 'Menunggu pembayaran',
  AWAITING_CASH: 'Bayar di kasir',
  PAID: 'Dibayar - diproses',
  COMPLETED: 'Selesai',
  CANCELLED: 'Dibatalkan',
};

export const STOCK_LABEL: Record<string, string> = {
  AVAILABLE: 'Tersedia',
  LOW: 'Menipis',
  SOLD_OUT: 'Habis',
};
