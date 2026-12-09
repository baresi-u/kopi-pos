// Aman dipakai di server maupun client component (tidak mengimpor Prisma).

export const ROLES = [
  'ADMIN',
  'FOUNDER',
  'DIRECTOR',
  'MANAGER',
  'FINANCE_MANAGER',
  'CASHIER',
  'STAFF',
  'MECHANIC',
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
  MECHANIC: 'Mekanik',
};

/** Siapa boleh menambah (dan menghapus) akun role apa. */
export const CAN_CREATE: Record<RoleName, RoleName[]> = {
  ADMIN: ['FOUNDER', 'DIRECTOR', 'MANAGER', 'FINANCE_MANAGER', 'CASHIER', 'STAFF', 'MECHANIC'],
  FOUNDER: ['DIRECTOR', 'MANAGER', 'FINANCE_MANAGER', 'CASHIER', 'STAFF', 'MECHANIC'],
  DIRECTOR: ['MANAGER', 'FINANCE_MANAGER', 'CASHIER', 'STAFF', 'MECHANIC'],
  MANAGER: ['FINANCE_MANAGER', 'CASHIER', 'STAFF', 'MECHANIC'],
  FINANCE_MANAGER: ['CASHIER', 'STAFF', 'MECHANIC'],
  CASHIER: ['STAFF', 'MECHANIC'],
  STAFF: [],
  MECHANIC: [],
};

export type UnitTypeName = 'COFFEE_SHOP' | 'HQ' | 'WORKSHOP';

export const UNIT_TYPE_LABEL: Record<UnitTypeName, string> = {
  COFFEE_SHOP: 'Cabang coffee shop',
  HQ: 'Pusat',
  WORKSHOP: 'Bengkel',
};

/** Role yang selalu melihat semua cabang. */
export const GLOBAL_ROLES: RoleName[] = ['ADMIN', 'FOUNDER', 'DIRECTOR'];

/** Role yang boleh dibiarkan tanpa penempatan (akses ke semua cabang). */
export const OPTIONAL_UNIT_ROLES: RoleName[] = ['ADMIN', 'FOUNDER', 'DIRECTOR'];

type ScopeLike = { role: RoleName; unitType?: string | null };

/**
 * Cakupan data: global (semua cabang) atau terbatas pada satu unit.
 * Admin/Founder/Direktur selalu global. Manager & Manager Keuangan yang ditempatkan
 * di Pusat juga melihat semua cabang. Kasir/Karyawan selalu terikat pada unitnya.
 */
export const hasGlobalScope = (s: ScopeLike) =>
  GLOBAL_ROLES.includes(s.role) ||
  (s.unitType === 'HQ' && (s.role === 'MANAGER' || s.role === 'FINANCE_MANAGER'));

export const ACCENTS = ['brown', 'green', 'blue', 'rose'] as const;
export type AccentName = (typeof ACCENTS)[number];
export const ACCENT_LABEL: Record<AccentName, string> = {
  brown: 'Cokelat',
  green: 'Hijau',
  blue: 'Biru',
  rose: 'Mawar',
};
export const THEMES = ['light', 'dark'] as const;
export type ThemeName = (typeof THEMES)[number];
export const THEME_LABEL: Record<ThemeName, string> = { light: 'Terang', dark: 'Gelap' };

export const MENU_ROLES: RoleName[] = ['ADMIN', 'FOUNDER', 'DIRECTOR', 'MANAGER', 'CASHIER'];
export const TABLE_ROLES: RoleName[] = ['ADMIN', 'FOUNDER', 'DIRECTOR', 'MANAGER'];
export const POS_ROLES: RoleName[] = ['CASHIER', 'MANAGER'];
export const ORDER_VIEW_ROLES: RoleName[] = [
  'ADMIN',
  'FOUNDER',
  'DIRECTOR',
  'MANAGER',
  'FINANCE_MANAGER',
  'CASHIER',
];

/** Hak di modul Bengkel. */
export const WORKSHOP_INTAKE_ROLES: RoleName[] = ['ADMIN', 'MANAGER', 'CASHIER']; // terima order & pembayaran
export const WORKSHOP_WORK_ROLES: RoleName[] = ['ADMIN', 'MANAGER', 'CASHIER', 'MECHANIC']; // status & item pekerjaan
export const WORKSHOP_PARTS_ROLES: RoleName[] = ['ADMIN', 'MANAGER']; // kelola stok sparepart
export const WORKSHOP_REPORT_ROLES: RoleName[] = ['ADMIN', 'FOUNDER', 'DIRECTOR', 'MANAGER', 'FINANCE_MANAGER'];

export function homeFor(role: RoleName, unitType?: string | null): string {
  if (role === 'MECHANIC') return '/dashboard/workshop';
  if (unitType === 'WORKSHOP' && !GLOBAL_ROLES.includes(role)) {
    return role === 'FINANCE_MANAGER' ? '/dashboard/workshop/report' : '/dashboard/workshop';
  }
  switch (role) {
    case 'ADMIN':
      return '/dashboard/founder';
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
    default:
      return '/dashboard/station/bar';
  }
}

export type NavItem = { href: string; label: string };

export function navFor(role: RoleName, unitType?: string | null): NavItem[] {
  const ws = {
    jobs: { href: '/dashboard/workshop', label: 'Order Bengkel' },
    parts: { href: '/dashboard/workshop/parts', label: 'Sparepart' },
    report: { href: '/dashboard/workshop/report', label: 'Laporan Bengkel' },
  };
  const tail = [
    { href: '/dashboard/chat', label: 'Chat' },
    { href: '/dashboard/account', label: 'Akun & Pengaturan' },
  ];
  const teamLink = { href: '/dashboard/team', label: 'Tim' };
  const payLink = { href: '/dashboard/payment-accounts', label: 'Rekening Pembayaran' };
  if (role === 'MECHANIC') return [ws.jobs, ws.parts, ...tail];
  if (unitType === 'WORKSHOP' && !GLOBAL_ROLES.includes(role)) {
    switch (role) {
      case 'MANAGER':
        return [ws.jobs, ws.parts, ws.report, teamLink, ...tail];
      case 'FINANCE_MANAGER':
        return [ws.report, ws.jobs, payLink, teamLink, ...tail];
      case 'CASHIER':
        return [ws.jobs, ws.parts, teamLink, ...tail];
      default:
        return [ws.jobs, ...tail];
    }
  }
  const base = navForCoffee(role);
  const extra: NavItem[] =
    role === 'ADMIN'
      ? [ws.jobs, ws.parts, ws.report]
      : role === 'FOUNDER' || role === 'DIRECTOR'
        ? [ws.jobs, ws.report]
        : unitType === 'HQ' && (role === 'MANAGER' || role === 'FINANCE_MANAGER')
          ? [ws.report]
          : [];
  if (!extra.length) return base;
  const i = base.findIndex((x) => x.href === '/dashboard/chat');
  return [...base.slice(0, i), ...extra, ...base.slice(i)];
}

function navForCoffee(role: RoleName): NavItem[] {
  const account = { href: '/dashboard/account', label: 'Akun & Pengaturan' };
  const chat = { href: '/dashboard/chat', label: 'Chat' };
  const team = { href: '/dashboard/team', label: 'Tim' };
  const menu = { href: '/dashboard/menu', label: 'Menu & Stok' };
  const tables = { href: '/dashboard/tables', label: 'Meja & QR' };
  const orders = { href: '/dashboard/orders', label: 'Pesanan' };
  const bar = { href: '/dashboard/station/bar', label: 'Bar' };
  const kitchen = { href: '/dashboard/station/kitchen', label: 'Kitchen' };
  const pay = { href: '/dashboard/payment-accounts', label: 'Rekening Pembayaran' };
  switch (role) {
    case 'ADMIN':
      return [
        { href: '/dashboard/founder', label: 'Ringkasan' },
        { href: '/dashboard/analytics', label: 'Analitik Produk' },
        orders,
        menu,
        tables,
        { href: '/dashboard/branches', label: 'Cabang' },
        team,
        pay,
        chat,
        account,
      ];
    case 'FOUNDER':
      return [{ href: '/dashboard/founder', label: 'Ringkasan' }, orders, menu, tables, team, pay, chat, account];
    case 'DIRECTOR':
      return [{ href: '/dashboard/director', label: 'Ringkasan' }, orders, menu, tables, team, chat, account];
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
        chat,
        account,
      ];
    case 'FINANCE_MANAGER':
      return [{ href: '/dashboard/finance', label: 'Keuangan' }, orders, pay, team, chat, account];
    case 'CASHIER':
      return [{ href: '/dashboard/pos', label: 'Kasir' }, orders, menu, team, chat, account];
    default:
      return [bar, kitchen, chat, account];
  }
}
