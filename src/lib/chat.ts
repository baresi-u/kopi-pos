import { db } from './db';
import type { Session } from './auth';
import { AppError } from './errors';
import { hasGlobalScope } from './roles';

export const dmChannel = (a: string, b: string) => `dm:${[a, b].sort().join(':')}`;

/** Memastikan sesi boleh membaca / menulis di channel. */
export async function assertChannelAccess(s: Session, channel: string) {
  if (channel === 'all') return;

  if (channel.startsWith('unit:')) {
    const id = channel.slice(5);
    const unit = await db.branch.findUnique({ where: { id }, select: { id: true } });
    if (!unit) throw new AppError('Channel tidak ditemukan', 404);
    if (hasGlobalScope(s) || s.branchId === id) return;
    throw new AppError('Anda bukan anggota channel ini', 403);
  }

  if (channel.startsWith('dm:')) {
    const parts = channel.split(':');
    if (parts.length !== 3 || parts[1] >= parts[2]) throw new AppError('Channel tidak valid');
    if (!parts.slice(1).includes(s.id)) throw new AppError('Percakapan ini bukan milik Anda', 403);
    const other = parts[1] === s.id ? parts[2] : parts[1];
    if (!(await db.user.findUnique({ where: { id: other }, select: { id: true } }))) {
      throw new AppError('Pengguna tidak ditemukan', 404);
    }
    return;
  }
  throw new AppError('Channel tidak valid');
}
