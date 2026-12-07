import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { POS_ROLES } from '@/lib/roles';
import Pos from '@/components/Pos';

export default async function PosPage() {
  const s = await requireSession(POS_ROLES);
  if (!s.branchId || s.unitType !== 'COFFEE_SHOP') {
    return <p className="card">Layar kasir hanya tersedia untuk akun yang ditempatkan di cabang coffee shop.</p>;
  }

  const [menu, tables] = await Promise.all([
    db.menuItem.findMany({ where: { branchId: s.branchId }, orderBy: [{ category: 'asc' }, { name: 'asc' }] }),
    db.table.findMany({ where: { branchId: s.branchId } }),
  ]);
  tables.sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));

  return (
    <Pos
      menu={menu.map((m) => ({ id: m.id, name: m.name, category: m.category, price: m.price, stockStatus: m.stockStatus }))}
      tables={tables.map((t) => ({ id: t.id, number: t.number }))}
      taxRate={Number(process.env.TAX_RATE || 0)}
    />
  );
}
