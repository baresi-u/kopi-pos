import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

// Penjaga ringan: halaman /dashboard hanya bisa dibuka jika cookie sesi valid.
// Pengecekan role & database dilakukan lagi di setiap halaman / API.
export async function middleware(req: NextRequest) {
  const token = req.cookies.get('session')?.value;
  const secret = process.env.AUTH_SECRET;
  if (token && secret) {
    try {
      await jwtVerify(token, new TextEncoder().encode(secret));
      return NextResponse.next();
    } catch {
      /* jatuh ke redirect */
    }
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/dashboard/:path*'] };
