# Kopi POS — Aplikasi Kasir 4 Cabang Coffee Shop

Cabang: **Jakarta, Bandung, Surabaya, Bengkulu** (1 aplikasi, 1 database, data tiap cabang terpisah).
Stack: Next.js 15 (App Router) · PostgreSQL · Prisma · Tailwind · Midtrans.

> Bengkel custom (Jakarta) belum termasuk — sengaja ditunda sesuai permintaan. Struktur cabang/role sudah siap untuk dikembangkan ke sana.

## Fitur

| Fitur | Keterangan |
|---|---|
| Kasir | Pilih menu, nama customer, meja/take away, bayar **Tunai / Kartu (EDC) / QRIS-GoPay-Transfer Bank**, kembalian otomatis |
| Menu | Tambah, ubah harga, **hapus**; status stok **Tersedia / Menipis / Habis** (menu "Habis" otomatis tidak bisa dipesan) |
| QR per meja | Tiap meja punya QR unik yang terhubung ke menu **cabang & meja itu**. Customer scan → pesan → bayar |
| Pembayaran | QRIS / GoPay / Transfer Bank lewat Midtrans. **Pesanan baru masuk Bar & Kitchen setelah pembayaran terkonfirmasi** (webhook + verifikasi signature + cek nominal) |
| Struk | Struk customer, tiket Bar, tiket Kitchen (80mm). Berisi menu, nama customer, **nomor meja**, status **SUDAH DIBAYAR – metode** / BELUM DIBAYAR |
| Layar Bar / Kitchen | Hanya menampilkan pesanan yang sudah lunas, cetak manual atau otomatis, tombol "Selesai" |
| Akun | Tambah **dan hapus** anggota sesuai hierarki (lihat bawah) |
| Dashboard | Beda tiap role (lihat bawah) |

### Hak tambah / hapus akun

| Login sebagai | Boleh menambah & menghapus |
|---|---|
| Admin | Founder, Direktur, Manager, Manager Keuangan, Kasir, Karyawan |
| Founder | Direktur, Manager, Manager Keuangan, Kasir, Karyawan |
| Direktur | Manager, Manager Keuangan, Kasir, Karyawan |
| Manager | Manager Keuangan, Kasir, Karyawan (cabangnya sendiri) |
| Manager Keuangan | Kasir, Karyawan (cabangnya sendiri) |
| Kasir | Karyawan (cabangnya sendiri) |

Aturan dipaksa di server (bukan cuma disembunyikan di tampilan), dan akun cabang tidak bisa menyentuh data cabang lain.
Founder kedua hanya bisa dibuat oleh **Admin** (sesuai permintaan: "admin bisa menambah founder kedua").

### Tampilan per role

- **Founder** — paling lengkap: kas **tunai & non-tunai** tiap cabang (sejak awal, bulan ini, hari ini), grafik penjualan **harian** & **bulanan** per cabang, **log harian** (rekap + aktivitas pengguna, bisa pilih tanggal), **log bulanan**, kelola tim, menu, meja.
- **Direktur** — ringkas: penjualan hari ini/bulan ini per cabang, grafik bulanan, menu terlaris. Tanpa rincian kas & log.
- **Manager** — satu cabang: penjualan, pesanan berjalan, menu terlaris, stok menipis/habis, plus akses kasir, bar, kitchen.
- **Manager Keuangan** — satu cabang: tunai vs non-tunai, per metode pembayaran, 7 hari terakhir.
- **Kasir** — layar kasir, daftar pesanan "bayar di kasir", menu & stok, pesanan.
- **Karyawan** — layar Bar / Kitchen.
- **Admin** — paling lengkap: semua yang dilihat Founder, ditambah Analitik Produk (grafik per produk, menu paling sering/jarang dibeli), kelola Cabang (tambah/ubah nama/hapus, termasuk unit Pusat), Rekening Pembayaran, Tim, menu, meja.

## Coba cepat lewat GitHub Codespaces
1. Di repo GitHub: **Code → Codespaces → Create codespace on main**. Tunggu sampai terminal selesai (database dan data contoh dibuat otomatis).
2. Di terminal Codespace: `npm run dev`
3. Buka tab **PORTS**, klik ikon browser di port 3000. Login: `founder` / `Ganti123!`.
4. Agar QR meja bisa di-scan dari HP: tab **PORTS** → klik kanan port 3000 → **Port Visibility → Public**, lalu cetak QR di menu *Meja & QR*.

Ini hanya untuk uji coba. Codespace berhenti sendiri kalau tidak dipakai, dan data ikut di dalamnya.

## Menjalankan

```bash
cp .env.example .env        # isi DATABASE_URL, AUTH_SECRET, APP_URL
npm install
npx prisma db push          # buat tabel
npm run db:seed             # 4 cabang, 10 meja/cabang, menu contoh, akun contoh
npm run dev                 # http://localhost:3000
```

Akun contoh (password awal dari `SEED_PASSWORD`, default `Ganti123!` — **ganti segera** lewat menu *Akun saya*):
`admin`, `founder`, `direktur`, dan per cabang `manager.jkt`, `keuangan.jkt`, `kasir.jkt`, `karyawan.jkt` (ganti `jkt` dengan `bdg` / `sby` / `bkl`). Akun Pusat (karyawan pusat, tidak di cabang): `manager.pst`, `keuangan.pst`, `karyawan.pst`.
Akun Bengkel: `manager.bgk`, `keuangan.bgk`, `kasir.bgk`, `mekanik.bgk`.

### Bengkel custom (unit terpisah, kode BGK)
- **Order kerja**: data pelanggan & kendaraan, keluhan/pekerjaan custom, estimasi, status Antri → Dikerjakan → Selesai → Diambil (atau Dibatalkan), mekanik penanggung jawab.
- **Jasa & sparepart** per order; sparepart otomatis mengurangi stok (dan mengembalikannya bila item dihapus / order dibatalkan).
- **DP & pelunasan**: bayar bertahap, sisa tagihan tercatat, kendaraan baru bisa diserahkan setelah lunas; invoice bisa dicetak.
- **Stok sparepart** (menipis/habis, koreksi stok) dan **Laporan Bengkel** (pemasukan, piutang, terlaris, kinerja mekanik).
- Role baru **Mekanik** (hanya di unit Bengkel): mengerjakan order & memakai sparepart. Kasir/Manager menerima order dan pembayaran; Manager mengelola sparepart.

### Fitur tambahan
- **Chat** untuk semua role (channel Semua, per unit, dan pesan pribadi).
- **Akun & Pengaturan**: ganti tema/warna, jam kerja unit, jumlah customer & penjualan hari ini (reset tiap hari, WIB), ganti password.
- **Tim**: setiap jabatan bisa ditempatkan di cabang atau Pusat; Direktur/Manager/Manager Keuangan di Pusat melihat semua cabang.
- **Rekening Pembayaran**: catatan internal tujuan pembayaran (GoPay, rekening bank, dll). Pencairan Midtrans tetap diatur di dashboard Midtrans.
- Jika memakai database lama, jalankan `npx prisma db push` lalu `npm run seed`.

### Production
1. Isi `APP_URL` dengan domain HTTPS asli — **ini yang masuk ke QR meja**. Setelah mengubahnya, cetak ulang QR (menu *Meja & QR*).
2. Isi `AUTH_SECRET` dengan string acak panjang.
3. Deploy (Vercel + Neon/Supabase, atau VPS dengan `npm run build && npm start`).

### Midtrans
1. Daftar di Midtrans, ambil **Server Key** → `MIDTRANS_SERVER_KEY` (`MIDTRANS_IS_PRODUCTION=true` untuk live).
2. Di dashboard Midtrans → Settings → Payment → **Notification URL**: `https://DOMAIN-ANDA/api/midtrans/notification`.
3. Aktifkan QRIS, GoPay, dan Virtual Account/transfer bank di akun Midtrans Anda.

Tanpa `MIDTRANS_SERVER_KEY`, aplikasi masuk **mode simulasi** (halaman tombol "anggap berhasil") agar bisa dicoba. Mode simulasi otomatis mati begitu Midtrans diaktifkan.

### Cetak otomatis ke printer Bar & Kitchen
Browser tidak boleh mencetak diam-diam tanpa izin. Cara paling mudah: siapkan 1 PC/tablet per station yang tersambung ke printer thermal 80mm, login sebagai Karyawan, buka layar Bar (atau Kitchen), centang **Cetak otomatis**, dan jalankan Chrome dengan:

```
chrome --kiosk-printing http://DOMAIN-ANDA/dashboard/station/bar
```

Printer default PC itu dipakai, jadi tiap station mencetak ke printernya sendiri. Tiket baru hanya muncul setelah pesanan lunas.

## Struktur
- `prisma/schema.prisma` — model data. `prisma/seed.ts` — data awal.
- `src/lib/roles.ts` — **semua aturan hak akses** ada di sini.
- `src/lib/orders.ts` — pembuatan pesanan, penguncian "baru diproses setelah lunas".
- `src/app/api/**` — API; `src/app/dashboard/**` — halaman per role.

## Catatan & batasan
- Sesi dicek ulang ke database tiap request: akun yang dihapus langsung tidak bisa masuk.
- Pembatas laju (login & pesanan publik) disimpan di memori server; jika nanti memakai banyak server, pindahkan ke Redis.
- Stok berupa status (Tersedia/Menipis/Habis), belum hitungan jumlah per bahan.
- Pajak: atur `TAX_RATE` (mis. `0.1`), default 0 (harga dianggap sudah termasuk).
- Semua laporan memakai waktu WIB (keempat kota berada di WIB).
