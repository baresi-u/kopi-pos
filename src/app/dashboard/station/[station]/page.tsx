import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/auth';
import StationBoard from '@/components/StationBoard';

export default async function StationPage({ params }: { params: Promise<{ station: string }> }) {
  const { station } = await params;
  if (station !== 'bar' && station !== 'kitchen') notFound();
  const s = await requireSession(['MANAGER', 'STAFF', 'CASHIER']);
  if (!s.branchId) return <p className="card">Akun ini belum terhubung ke cabang.</p>;
  return <StationBoard station={station} branchId={s.branchId} />;
}
