import { redirect } from 'next/navigation';
import { requireSession } from '@/lib/auth';
import { homeFor } from '@/lib/roles';

export default async function DashboardIndex() {
  const s = await requireSession();
  redirect(homeFor(s.role, s.unitType));
}
