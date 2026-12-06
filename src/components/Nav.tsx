'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { NavItem } from '@/lib/roles';

export function Nav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto">
      {items.map((i) => {
        const active = path === i.href || path.startsWith(i.href + '/');
        return (
          <Link
            key={i.href}
            href={i.href}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${
              active ? 'bg-brand-600 text-white' : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function LogoutButton() {
  return (
    <button
      className="btn-secondary px-3 py-1.5"
      onClick={async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        window.location.href = '/login';
      }}
    >
      Keluar
    </button>
  );
}

/** Pemilih cabang untuk role global (admin/founder/direktur). Menyimpan pilihan di ?branch= */
export function BranchPicker({
  branches,
  current,
}: {
  branches: { id: string; name: string }[];
  current: string;
}) {
  const router = useRouter();
  const sp = useSearchParams();
  return (
    <select
      className="input w-auto"
      value={current}
      onChange={(e) => {
        const p = new URLSearchParams(sp.toString());
        p.set('branch', e.target.value);
        router.push(`?${p.toString()}`);
      }}
    >
      {branches.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </select>
  );
}
