import type { Session } from './auth';
import { isGlobal } from './roles';
import { getBranches } from './stats';

/** Cabang yang boleh dilihat sesi ini + cabang yang sedang dipilih (?branch=). */
export async function scopeBranch(s: Session, requested?: string) {
  const branches = await getBranches(isGlobal(s.role) ? undefined : s.branchId);
  const current = branches.find((b) => b.id === requested) ?? branches[0] ?? null;
  return { branches, current, canPick: isGlobal(s.role) && branches.length > 1 };
}
