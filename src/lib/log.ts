import { db } from './db';
import type { Session } from './auth';

export async function logActivity(
  s: Pick<Session, 'id' | 'name' | 'role' | 'branchId'>,
  action: string,
  detail?: string,
  branchId?: string | null,
) {
  try {
    await db.activityLog.create({
      data: {
        userId: s.id,
        userName: s.name,
        role: s.role,
        branchId: branchId ?? s.branchId ?? null,
        action,
        detail: detail?.slice(0, 300),
      },
    });
  } catch (e) {
    console.error('gagal menulis log aktivitas', e);
  }
}
