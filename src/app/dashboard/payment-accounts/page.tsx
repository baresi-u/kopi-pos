import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { hasGlobalScope } from '@/lib/roles';
import PaymentAccounts from '@/components/PaymentAccounts';
import type { AccountType } from '@/lib/payacc';

/** Admin mengelola; Founder dan Manager Keuangan hanya melihat. */
export default async function PaymentAccountsPage() {
  const s = await requireSession(['ADMIN', 'FOUNDER', 'FINANCE_MANAGER']);
  const global = hasGlobalScope(s);
  const [accounts, branches] = await Promise.all([
    db.paymentAccount.findMany({
      where: global ? undefined : { OR: [{ branchId: null }, { branchId: s.branchId }] },
      include: { branch: true },
      orderBy: [{ active: 'desc' }, { createdAt: 'asc' }],
    }),
    db.branch.findMany({ orderBy: [{ type: 'asc' }, { name: 'asc' }], select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Rekening Pembayaran</h1>
        <p className="text-sm text-stone-500">
          Tujuan akhir uang pembayaran (nomor GoPay, rekening bank, dan lainnya).{' '}
          {s.role === 'ADMIN' ? 'Hanya Admin yang bisa menambah atau menghapus.' : 'Anda hanya bisa melihat.'}
        </p>
        <p className="mt-1 text-xs text-stone-500">
          Catatan: pencairan dana Midtrans diatur di dashboard Midtrans. Tabel ini adalah catatan internal di aplikasi.
        </p>
      </div>
      <PaymentAccounts
        canEdit={s.role === 'ADMIN'}
        branches={branches}
        accounts={accounts.map((a) => ({
          id: a.id,
          type: a.type as AccountType,
          label: a.label,
          provider: a.provider,
          accountNumber: a.accountNumber,
          accountName: a.accountName,
          note: a.note,
          active: a.active,
          branchName: a.branch?.name ?? null,
        }))}
      />
    </div>
  );
}
