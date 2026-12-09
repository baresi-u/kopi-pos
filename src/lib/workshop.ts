import { db } from './db';
import type { Session } from './auth';
import { AppError } from './errors';
import { hasGlobalScope } from './roles';

export * from './workshopTypes';

/** Unit bengkel yang boleh dilihat sesi ini + unit yang sedang dipilih (?unit=). */
export async function scopeWorkshop(s: Session, requested?: string) {
  const global = hasGlobalScope(s);
  const units = await db.branch.findMany({
    where: global
      ? { type: 'WORKSHOP' }
      : { id: s.unitType === 'WORKSHOP' ? (s.branchId ?? '-') : '-', type: 'WORKSHOP' },
    orderBy: { name: 'asc' },
    select: { id: true, code: true, name: true },
  });
  const current = units.find((u) => u.id === requested) ?? units[0] ?? null;
  return { units, current, canPick: units.length > 1 };
}

/** Pastikan branchId adalah unit Bengkel dan boleh diakses sesi. */
export async function assertWorkshopUnit(s: Session, branchId: string) {
  const unit = await db.branch.findUnique({ where: { id: branchId } });
  if (!unit || unit.type !== 'WORKSHOP') throw new AppError('Unit bengkel tidak ditemukan', 404);
  if (!hasGlobalScope(s) && s.branchId !== branchId) throw new AppError('Tidak boleh mengakses unit lain', 403);
  return unit;
}

/** Ambil order kerja lengkap + cek akses. */
export async function loadJob(s: Session, id: string) {
  const job = await db.workshopJob.findUnique({
    where: { id },
    include: {
      items: { orderBy: { name: 'asc' } },
      payments: { orderBy: { createdAt: 'asc' } },
      mechanic: { select: { id: true, name: true } },
      branch: true,
    },
  });
  if (!job || job.branch.type !== 'WORKSHOP') throw new AppError('Order kerja tidak ditemukan', 404);
  if (!hasGlobalScope(s) && s.branchId !== job.branchId) throw new AppError('Tidak boleh mengakses unit lain', 403);
  return job;
}
