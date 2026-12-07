import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/auth';
import StationBoard from '@/components/StationBoard';

export default async function StationPage({ params }: { params: Promise<{ station: string }> }) {
  const { station } = await params;
  if (station !== 'bar' && station !== 'kitchen') notFound();
  const s = await requireSession(['MANAGER', 'STAFF', 'CASHIER']);
  if (!s.branchId || s.unitType !== 'COFFEE_SHOP') {
    return <p className="card">Layar ini hanya tersedia untuk akun yang ditempatkan di cabang coffee shop.</p>;
  }
  return <StationBoard station={station} branchId={s.branchId} />;
}
