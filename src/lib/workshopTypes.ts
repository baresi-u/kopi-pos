// Aman dipakai di client component (tanpa Prisma).

export const JOB_STATUSES = ['QUEUE', 'IN_PROGRESS', 'DONE', 'PICKED_UP', 'CANCELLED'] as const;
export type JobStatusName = (typeof JOB_STATUSES)[number];

export const JOB_STATUS_LABEL: Record<JobStatusName, string> = {
  QUEUE: 'Antri',
  IN_PROGRESS: 'Dikerjakan',
  DONE: 'Selesai',
  PICKED_UP: 'Sudah diambil',
  CANCELLED: 'Dibatalkan',
};

export const JOB_STATUS_COLOR: Record<JobStatusName, string> = {
  QUEUE: 'bg-stone-200 text-stone-700',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  DONE: 'bg-green-100 text-green-800',
  PICKED_UP: 'bg-emerald-200 text-emerald-900',
  CANCELLED: 'bg-red-100 text-red-700',
};

export const WORKSHOP_PAY_METHODS = ['CASH', 'QRIS', 'GOPAY', 'EWALLET', 'BANK_TRANSFER', 'CARD', 'OTHER'] as const;

export function jobTotals(job: { items: { price: number; qty: number }[]; payments: { amount: number }[] }) {
  const total = job.items.reduce((a, i) => a + i.price * i.qty, 0);
  const paid = job.payments.reduce((a, p) => a + p.amount, 0);
  const due = Math.max(0, total - paid);
  const payState: 'UNPAID' | 'PARTIAL' | 'PAID' = paid <= 0 ? 'UNPAID' : due > 0 ? 'PARTIAL' : 'PAID';
  return { total, paid, due, payState };
}

export const PAY_STATE_LABEL = { UNPAID: 'Belum bayar', PARTIAL: 'DP / sebagian', PAID: 'Lunas' } as const;

export const isLocked = (status: string) => status === 'PICKED_UP' || status === 'CANCELLED';
