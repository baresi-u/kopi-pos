import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from './db';
import { AppError } from './errors';
import { RoleName, UnitTypeName, hasGlobalScope, homeFor } from './roles';

const COOKIE = 'session';
const MAX_AGE = 60 * 60 * 12; // 12 jam

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error('AUTH_SECRET belum diset (minimal 16 karakter)');
  return new TextEncoder().encode(s);
}

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const verifyPassword = (p: string, hash: string) => bcrypt.compare(p, hash);

export async function createSession(userId: string) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('12h')
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export type Session = {
  id: string;
  name: string;
  username: string;
  role: RoleName;
  branchId: string | null;
  branchName: string | null;
  unitType: UnitTypeName | null;
  theme: string;
  accent: string;
};

/** Sesi selalu dicek ulang ke database: akun yang dihapus / diubah role-nya langsung berlaku. */
export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const u = await db.user.findUnique({
      where: { id: String(payload.uid) },
      include: { branch: true },
    });
    if (!u) return null;
    return {
      id: u.id,
      name: u.name,
      username: u.username,
      role: u.role,
      branchId: u.branchId,
      branchName: u.branch?.name ?? null,
      unitType: (u.branch?.type as UnitTypeName | undefined) ?? null,
      theme: u.theme,
      accent: u.accent,
    };
  } catch {
    return null;
  }
}

/** Untuk halaman (server component). */
export async function requireSession(allowed?: RoleName[]): Promise<Session> {
  const s = await getSession();
  if (!s) redirect('/login');
  if (allowed && !allowed.includes(s.role)) redirect(homeFor(s.role, s.unitType));
  return s;
}

/** Untuk API route: lempar AppError jika tidak berhak. */
export async function apiSession(allowed?: RoleName[]): Promise<Session> {
  const s = await getSession();
  if (!s) throw new AppError('Silakan login terlebih dahulu', 401);
  if (allowed && !allowed.includes(s.role)) throw new AppError('Anda tidak punya akses untuk aksi ini', 403);
  return s;
}

/**
 * Menentukan cabang yang dipakai sebuah aksi.
 * - Cakupan global (admin/founder/direktur, manager/keuangan Pusat) wajib menyebut cabang.
 * - Selain itu selalu dipaksa ke unitnya sendiri.
 */
export function resolveBranchId(s: Session, requested?: string | null): string {
  if (hasGlobalScope(s)) {
    if (!requested) throw new AppError('Pilih cabang terlebih dahulu');
    return requested;
  }
  if (!s.branchId) throw new AppError('Akun ini belum terhubung ke cabang', 403);
  if (requested && requested !== s.branchId) throw new AppError('Tidak boleh mengakses cabang lain', 403);
  return s.branchId;
}

/** Pastikan sesi boleh mengakses data milik branchId. */
export function assertBranchAccess(s: Session, branchId: string) {
  if (hasGlobalScope(s)) return;
  if (s.branchId !== branchId) throw new AppError('Tidak boleh mengakses cabang lain', 403);
}

/** Aksi kasir/bar/kitchen hanya untuk unit coffee shop. */
export function assertCoffeeShop(s: Session) {
  if (!s.branchId || s.unitType !== 'COFFEE_SHOP') {
    throw new AppError('Fitur ini hanya tersedia untuk akun yang ditempatkan di cabang coffee shop', 403);
  }
}
