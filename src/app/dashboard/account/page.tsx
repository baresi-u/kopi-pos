import { requireSession } from '@/lib/auth';
import { ROLE_LABEL } from '@/lib/roles';
import AccountForm from '@/components/AccountForm';

export default async function AccountPage() {
  const s = await requireSession();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Akun saya</h1>
        <p className="text-sm text-stone-500">
          {s.name} (@{s.username}) · {ROLE_LABEL[s.role]}
          {s.branchName ? ` · ${s.branchName}` : ''}
        </p>
      </div>
      <AccountForm />
    </div>
  );
}
