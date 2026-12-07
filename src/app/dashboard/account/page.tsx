import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { ROLE_LABEL, hasGlobalScope } from '@/lib/roles';
import AccountForm from '@/components/AccountForm';
import { HoursForm, ThemeForm } from '@/components/Preferences';
import { CashTable, Stat } from '@/components/Ui';
import { cashSummary, getBranches, periodBounds, sumTotals } from '@/lib/stats';
import { rupiah } from '@/lib/format';

export default async function AccountPage() {
  const s = await requireSession();
  const global = hasGlobalScope(s);
  const branches = await getBranches(global ? undefined : s.branchId);
  const p = periodBounds();
  const today = await cashSummary(branches, { from: p.todayFrom, to: p.todayTo });
  const t = sumTotals(today);

  const units = await db.branch.findMany({
    where: global ? { type: 'COFFEE_SHOP' } : { id: s.branchId ?? '-' },
    orderBy: { name: 'asc' },
  });
  const canEditHours = (id: string) =>
    s.role === 'ADMIN' || s.role === 'FOUNDER' || (s.role === 'MANAGER' && s.branchId === id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Akun &amp; Pengaturan</h1>
        <p className="text-sm text-stone-500">
          {s.name} (@{s.username}) · {ROLE_LABEL[s.role]}
          {s.branchName ? ` · ${s.branchName}` : ' · Semua cabang'}
        </p>
      </div>

      {branches.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Hari ini</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Jumlah customer" value={String(t.orders)} sub="1 pesanan terbayar = 1 customer" />
            <Stat label="Penjualan" value={rupiah(t.total)} />
            <Stat label="Rata-rata per customer" value={rupiah(t.orders ? Math.round(t.total / t.orders) : 0)} />
          </div>
          {branches.length > 1 && (
            <CashTable
              title="Per cabang hari ini"
              rows={branches.map((b) => {
                const r = today.get(b.id)!;
                return { name: b.name, orders: r.orders, cash: r.cash, nonCash: r.nonCash, total: r.cash + r.nonCash };
              })}
            />
          )}
          <p className="text-xs text-stone-500">Angka dihitung ulang setiap hari mulai pukul 00.00 WIB, jadi kembali ke nol saat ganti hari.</p>
        </section>
      )}

      <section className="grid gap-4 lg:grid-cols-2">
        <ThemeForm theme={s.theme} accent={s.accent} />
        <AccountForm />
      </section>

      {units.length > 0 && (
        <section className="card space-y-1">
          <h2 className="font-semibold">Jam kerja</h2>
          <p className="text-xs text-stone-500">
            {canEditHours(units[0].id) || s.role === 'ADMIN' ? 'Atur jam buka dan tutup.' : 'Hanya Admin, Founder, atau Manager cabang yang bisa mengubah.'}
          </p>
          {units.map((u) => (
            <HoursForm
              key={u.id}
              unit={{ id: u.id, name: u.name, openTime: u.openTime, closeTime: u.closeTime, enforceHours: u.enforceHours }}
              canEdit={canEditHours(u.id)}
            />
          ))}
        </section>
      )}
    </div>
  );
}
