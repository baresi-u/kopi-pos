import type { Session } from './auth';
import { hasGlobalScope } from './roles';
import { getBranches } from './stats';

/** Cabang coffee shop yang boleh dilihat sesi ini + cabang yang sedang dipilih (?branch=). */
export async function scopeBranch(s: Session, requested?: string) {
  const global = hasGlobalScope(s);
  const branches = await getBranches(global ? undefined : s.branchId);
  const current = branches.find((b) => b.id === requested) ?? branches[0] ?? null;
  return { branches, current, canPick: global && branches.length > 1 };
}
