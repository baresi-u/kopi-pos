// Aman dipakai di server maupun client component (tidak mengimpor Prisma).

export const ROLES = [
  'ADMIN',
  'FOUNDER',
  'DIRECTOR',
  'MANAGER',
  'FINANCE_MANAGER',
  'CASHIER',
  'STAFF',
] as const;

export type RoleName = (typeof ROLES)[number];

export const ROLE_LABEL: Record<RoleName, string> = {
  ADMIN: 'Admin',
  FOUNDER: 'Founder',
  DIRECTOR: 'Direktur',
  MANAGER: 'Manager',
  FINANCE_MANAGER: 'Manager Keuangan',
  CASHIER: 'Kasir',
  STAFF: 'Karyawan',
};

/** Siapa boleh menambah (dan menghapus) akun role apa. */
export const CAN_CREATE: Record<RoleName, RoleName[]> = {
  ADMIN: ['FOUNDER', 'DIRECTOR', 'MANAGER', 'FINANCE_MANAGER', 'CASHIER', 'STAFF'],
  FOUNDER: ['DIRECTOR', 'MANAGER', 'FINANCE_MANAGER', 'CASHIER', 'STAFF'],
  DIRECTOR: ['MANAGER', 'FINANCE_MANAGER', 'CASHIER', 'STAFF'],
  MANAGER: ['FINANCE_MANAGER', 'CASHIER', 'STAFF'],
  FINANCE_MANAGER: ['CASHIER', 'STAFF'],
  CASHIER: ['STAFF'],
  STAFF: [],
};

/** Role yang tidak terikat satu cabang (melihat semua cabang). */
export const GLOBAL_ROLES: RoleName[] = ['ADMIN', 'FOUNDER', 'DIRECTOR'];
export const isGlobal = (r: RoleName) => GLOBAL_ROLES.includes(r);

/** Role yang tidak punya cabang saat akunnya dibuat. */
export const BRANCHLESS_ROLES: RoleName[] = ['FOUNDER', 'DIRECTOR', 'ADMIN'];

export const MENU_ROLES: RoleName[] = ['ADMIN', 'FOUNDER', 'DIRECTOR', 'MANAGER', 'CASHIER'];
export const TABLE_ROLES: RoleName[] = ['ADMIN', 'FOUNDER', 'DIRECTOR', 'MANAGER'];
export const POS_ROLES: RoleName[] = ['CASHIER', 'MANAGER'];
export const ORDER_VIEW_ROLES: RoleName[] = [
  'FOUNDER',
  'DIRECTOR',
  'MANAGER',
  'FINANCE_MANAGER',
  'CASHIER',
];

export function homeFor(role: RoleName): string {
  switch (role) {
    case 'ADMIN':
      return '/dashboard/team';
    case 'FOUNDER':
      return '/dashboard/founder';
    case 'DIRECTOR':
      return '/dashboard/director';
    case 'MANAGER':
      return '/dashboard/manager';
    case 'FINANCE_MANAGER':
      return '/dashboard/finance';
    case 'CASHIER':
      return '/dashboard/pos';
    case 'STAFF':
      return '/dashboard/station/bar';
  }
}

export type NavItem = { href: string; label: string };

export function navFor(role: RoleName): NavItem[] {
  const account = { href: '/dashboard/account', label: 'Akun saya' };
  const team = { href: '/dashboard/team', label: 'Tim' };
  const menu = { href: '/dashboard/menu', label: 'Menu & Stok' };
  const tables = { href: '/dashboard/tables', label: 'Meja & QR' };
  const orders = { href: '/dashboard/orders', label: 'Pesanan' };
  const bar = { href: '/dashboard/station/bar', label: 'Bar' };
  const kitchen = { href: '/dashboard/station/kitchen', label: 'Kitchen' };
  switch (role) {
    case 'ADMIN':
      return [team, menu, tables, account];
    case 'FOUNDER':
      return [{ href: '/dashboard/founder', label: 'Ringkasan' }, orders, menu, tables, team, account];
    case 'DIRECTOR':
      return [{ href: '/dashboard/director', label: 'Ringkasan' }, orders, menu, tables, team, account];
    case 'MANAGER':
      return [
        { href: '/dashboard/manager', label: 'Ringkasan' },
        { href: '/dashboard/pos', label: 'Kasir' },
        orders,
        menu,
        tables,
        bar,
        kitchen,
        team,
        account,
      ];
    case 'FINANCE_MANAGER':
      return [{ href: '/dashboard/finance', label: 'Keuangan' }, orders, team, account];
    case 'CASHIER':
      return [{ href: '/dashboard/pos', label: 'Kasir' }, orders, menu, team, account];
    case 'STAFF':
      return [bar, kitchen, account];
  }
}
