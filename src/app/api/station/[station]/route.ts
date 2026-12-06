import { NextResponse } from 'next/server';
import { apiSession, resolveBranchId } from '@/lib/auth';
import { AppError, fail } from '@/lib/errors';
import { stationOrders } from '@/lib/orders';

export async function GET(req: Request, { params }: { params: Promise<{ station: string }> }) {
  try {
    const s = await apiSession();
    const { station } = await params;
    if (station !== 'bar' && station !== 'kitchen') throw new AppError('Station tidak ditemukan', 404);
    const branchId = resolveBranchId(s, new URL(req.url).searchParams.get('branch'));
    const orders = await stationOrders(branchId, station === 'bar' ? 'BAR' : 'KITCHEN');
    return NextResponse.json({ orders });
  } catch (e) {
    return fail(e);
  }
}
