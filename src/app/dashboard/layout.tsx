import { Suspense } from 'react';
import { requireSession } from '@/lib/auth';
import { ROLE_LABEL, navFor } from '@/lib/roles';
import { LogoutButton, Nav } from '@/components/Nav';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  return (
    <div className="theme-root min-h-screen" data-theme={s.theme} data-accent={s.accent}>
      <header className="no-print sticky top-0 z-30 border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
          <div className="font-bold text-brand-900">☕ Kopi POS</div>
          <div className="min-w-0 flex-1 order-3 w-full md:order-2 md:w-auto">
            <Suspense fallback={null}>
              <Nav items={navFor(s.role, s.unitType)} />
            </Suspense>
          </div>
          <div className="order-2 ml-auto flex items-center gap-3 md:order-3">
            <div className="text-right text-xs leading-tight">
              <div className="font-semibold">{s.name}</div>
              <div className="text-stone-500">
                {ROLE_LABEL[s.role]}
                {s.branchName ? ` · ${s.branchName}` : ' · Semua cabang'}
              </div>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl p-4">{children}</div>
    </div>
  );
}
