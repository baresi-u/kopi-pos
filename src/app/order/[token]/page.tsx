import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import CustomerOrder from '@/components/CustomerOrder';
import { isOpenNow } from '@/lib/hours';

export const dynamic = 'force-dynamic';

export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const table = await db.table.findUnique({
    where: { qrToken: token },
    include: { branch: true },
  });
  if (!table) notFound();

  const menu = await db.menuItem.findMany({
    where: { branchId: table.branchId },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  });

  return (
    <CustomerOrder
      token={token}
      branchName={table.branch.name}
      tableNumber={table.number}
      taxRate={Number(process.env.TAX_RATE || 0)}
      hours={`${table.branch.openTime}–${table.branch.closeTime}`}
      closed={table.branch.enforceHours && !isOpenNow(table.branch.openTime, table.branch.closeTime)}
      items={menu.map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category,
        price: m.price,
        stockStatus: m.stockStatus,
      }))}
    />
  );
}
