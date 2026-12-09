import { PrismaClient, Role, Station } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const PASSWORD = process.env.SEED_PASSWORD || 'Ganti123!';

const BRANCHES = [
  { code: 'JKT', name: 'Cabang Jakarta', city: 'Jakarta' },
  { code: 'BDG', name: 'Cabang Bandung', city: 'Bandung' },
  { code: 'SBY', name: 'Cabang Surabaya', city: 'Surabaya' },
  { code: 'BKL', name: 'Cabang Bengkulu', city: 'Bengkulu' },
];

const MENU: { name: string; category: string; price: number; station: Station }[] = [
  { name: 'Espresso', category: 'Kopi', price: 18000, station: 'BAR' },
  { name: 'Americano', category: 'Kopi', price: 22000, station: 'BAR' },
  { name: 'Cafe Latte', category: 'Kopi', price: 28000, station: 'BAR' },
  { name: 'Cappuccino', category: 'Kopi', price: 28000, station: 'BAR' },
  { name: 'Kopi Susu Gula Aren', category: 'Kopi', price: 25000, station: 'BAR' },
  { name: 'V60 Manual Brew', category: 'Kopi', price: 32000, station: 'BAR' },
  { name: 'Matcha Latte', category: 'Non-Kopi', price: 30000, station: 'BAR' },
  { name: 'Chocolate', category: 'Non-Kopi', price: 27000, station: 'BAR' },
  { name: 'Lemon Tea', category: 'Non-Kopi', price: 20000, station: 'BAR' },
  { name: 'Croissant', category: 'Makanan', price: 24000, station: 'KITCHEN' },
  { name: 'Nasi Goreng Kampung', category: 'Makanan', price: 35000, station: 'KITCHEN' },
  { name: 'Mie Goreng Spesial', category: 'Makanan', price: 33000, station: 'KITCHEN' },
  { name: 'French Fries', category: 'Snack', price: 22000, station: 'KITCHEN' },
  { name: 'Roti Bakar Coklat Keju', category: 'Snack', price: 21000, station: 'KITCHEN' },
];

type SeedUser = { name: string; username: string; role: Role; branch?: string };

const GLOBAL_USERS: SeedUser[] = [
  { name: 'Admin Sistem', username: 'admin', role: 'ADMIN' },
  { name: 'Founder', username: 'founder', role: 'FOUNDER' },
  { name: 'Direktur', username: 'direktur', role: 'DIRECTOR' },
];

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  for (const b of BRANCHES) {
    const branch = await db.branch.upsert({ where: { code: b.code }, update: {}, create: b });

    // Meja 1-10 (QR token dibuat otomatis, unik per meja)
    for (let n = 1; n <= 10; n++) {
      await db.table.upsert({
        where: { branchId_number: { branchId: branch.id, number: String(n) } },
        update: {},
        create: { branchId: branch.id, number: String(n) },
      });
    }

    // Menu awal
    if ((await db.menuItem.count({ where: { branchId: branch.id } })) === 0) {
      await db.menuItem.createMany({ data: MENU.map((m) => ({ ...m, branchId: branch.id })) });
    }

    // Akun per cabang
    const code = b.code.toLowerCase();
    const users: SeedUser[] = [
      { name: `Manager ${b.city}`, username: `manager.${code}`, role: 'MANAGER', branch: b.code },
      { name: `Keuangan ${b.city}`, username: `keuangan.${code}`, role: 'FINANCE_MANAGER', branch: b.code },
      { name: `Kasir ${b.city}`, username: `kasir.${code}`, role: 'CASHIER', branch: b.code },
      { name: `Karyawan ${b.city}`, username: `karyawan.${code}`, role: 'STAFF', branch: b.code },
    ];
    for (const u of users) {
      await db.user.upsert({
        where: { username: u.username },
        update: {},
        create: { name: u.name, username: u.username, role: u.role, passwordHash, branchId: branch.id },
      });
    }
  }

  // Pusat (kantor pusat): karyawan pusat tidak bekerja di cabang
  const hq = await db.branch.upsert({
    where: { code: 'PST' },
    update: {},
    create: { code: 'PST', name: 'Pusat', city: 'Jakarta', type: 'HQ' },
  });
  const hqUsers: SeedUser[] = [
    { name: 'Manager Pusat', username: 'manager.pst', role: 'MANAGER' },
    { name: 'Keuangan Pusat', username: 'keuangan.pst', role: 'FINANCE_MANAGER' },
    { name: 'Karyawan Pusat', username: 'karyawan.pst', role: 'STAFF' },
  ];
  for (const u of hqUsers) {
    await db.user.upsert({
      where: { username: u.username },
      update: {},
      create: { name: u.name, username: u.username, role: u.role, passwordHash, branchId: hq.id },
    });
  }

  // Bengkel custom (satu lokasi dengan coffee shop Jakarta, tapi unit sendiri)
  const ws = await db.branch.upsert({
    where: { code: 'BGK' },
    update: {},
    create: { code: 'BGK', name: 'Bengkel Custom Jakarta', city: 'Jakarta', type: 'WORKSHOP', openTime: '09:00', closeTime: '18:00' },
  });
  const wsUsers: SeedUser[] = [
    { name: 'Manager Bengkel', username: 'manager.bgk', role: 'MANAGER' },
    { name: 'Keuangan Bengkel', username: 'keuangan.bgk', role: 'FINANCE_MANAGER' },
    { name: 'Kasir Bengkel', username: 'kasir.bgk', role: 'CASHIER' },
    { name: 'Mekanik Bengkel', username: 'mekanik.bgk', role: 'MECHANIC' },
  ];
  for (const u of wsUsers) {
    await db.user.upsert({
      where: { username: u.username },
      update: {},
      create: { name: u.name, username: u.username, role: u.role, passwordHash, branchId: ws.id },
    });
  }
  const PARTS = [
    { name: 'Cat Epoxy 1L', unit: 'kaleng', price: 185000, stock: 12, minStock: 3 },
    { name: 'Velg Racing 17"', unit: 'pcs', price: 1250000, stock: 6, minStock: 2 },
    { name: 'Knalpot Custom', unit: 'pcs', price: 950000, stock: 4, minStock: 2 },
    { name: 'Lampu LED Projector', unit: 'set', price: 450000, stock: 8, minStock: 3 },
    { name: 'Jok Kulit Custom', unit: 'pcs', price: 650000, stock: 5, minStock: 2 },
  ];
  for (const p of PARTS) {
    await db.sparePart.upsert({
      where: { branchId_name: { branchId: ws.id, name: p.name } },
      update: {},
      create: { ...p, branchId: ws.id },
    });
  }

  for (const u of GLOBAL_USERS) {
    await db.user.upsert({
      where: { username: u.username },
      update: {},
      create: { name: u.name, username: u.username, role: u.role, passwordHash },
    });
  }

  console.log('Seed selesai. Password awal semua akun:', PASSWORD);
  console.log('Akun: admin, founder, direktur, manager.jkt, keuangan.jkt, kasir.jkt, karyawan.jkt (dst. bdg/sby/bkl)');
  console.log('Akun Pusat: manager.pst, keuangan.pst, karyawan.pst');
  console.log('Akun Bengkel: manager.bgk, keuangan.bgk, kasir.bgk, mekanik.bgk');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
