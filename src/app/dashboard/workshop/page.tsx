import Link from 'next/link';
import { Suspense } from 'react';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { WORKSHOP_INTAKE_ROLES } from '@/lib/roles';
import { BranchPicker } from '@/components/Nav';
import { NewJobForm } from '@/components/Workshop';
import { Stat } from '@/components/Ui';
import { fmtDateTime, rupiah } from '@/lib/format';
import { JOB_STATUSES, JOB_STATUS_COLOR, JOB_STATUS_LABEL, JobStatusName, PAY_STATE_LABEL, jobTotals, scopeWorkshop } from '@/lib/workshop';

export const dynamic = 'force-dynamic';

const ACTIVE: JobStatusName[] = ['QUEUE', 'IN_PROGRESS', 'DONE'];

export default async function WorkshopPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; status?: string; q?: string; mine?: string }>;
}) {
  const s = await requireSession();
  const sp = await searchParams;
  const { units, current, canPick } = await scopeWorkshop(s, sp.branch);
  if (!current) {
    return (
      <p className="card">
        Belum ada unit Bengkel. {s.role === 'ADMIN' ? 'Tambahkan lewat menu Cabang (jenis: Bengkel).' : 'Hubungi Admin.'}
      </p>
    );
  }

  const status = sp.status && (JOB_STATUSES as readonly string[]).includes(sp.status) ? (sp.status as JobStatusName) : null;
  const showAll = sp.status === 'all';
  const q = (sp.q ?? '').trim().slice(0, 40);
  const mine = sp.mine === '1';

  const [jobs, counts, mechanics] = await Promise.all([
    db.workshopJob.findMany({
      where: {
        branchId: current.id,
        ...(status ? { status } : showAll ? {} : { status: { in: ACTIVE } }),
        ...(mine ? { mechanicId: s.id } : {}),
        ...(q
          ? {
              OR: [
                { customerName: { contains: q, mode: 'insensitive' } },
                { vehicle: { contains: q, mode: 'insensitive' } },
                { code: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { items: true, payments: true, mechanic: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    db.workshopJob.groupBy({ by: ['status'], where: { branchId: current.id }, _count: true }),
    db.user.findMany({ where: { branchId: current.id, role: 'MECHANIC' }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);
  const cnt = (st: JobStatusName) => counts.find((c) => c.status === st)?._count ?? 0;
  const canIntake = WORKSHOP_INTAKE_ROLES.includes(s.role);

  const href = (o: Record<string, string>) => {
    const p = new URLSearchParams({ branch: current.id, ...(mine ? { mine: '1' } : {}), ...(q ? { q } : {}), ...o });
    return `/dashboard/workshop?${p.toString()}`;
  };
  const tab = (label: string, active: boolean, to: string) => (
    <Link key={label} href={to} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${active ? 'bg-brand-600 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`}>
      {label}
    </Link>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Order Bengkel Custom</h1>
          <p className="text-sm text-stone-500">{current.name}</p>
        </div>
        <div className="flex items-center gap-2">
          {canPick && (
            <Suspense fallback={null}>
              <BranchPicker branches={units} current={current.id} />
            </Suspense>
          )}
          {canIntake && <NewJobForm branchId={current.id} mechanics={mechanics} />}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Antri" value={String(cnt('QUEUE'))} />
        <Stat label="Dikerjakan" value={String(cnt('IN_PROGRESS'))} />
        <Stat label="Selesai (belum diambil)" value={String(cnt('DONE'))} />
        <Stat label="Sudah diambil" value={String(cnt('PICKED_UP'))} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {tab('Aktif', !status && !showAll, href({}))}
        {JOB_STATUSES.map((st) => tab(JOB_STATUS_LABEL[st], status === st, href({ status: st })))}
        {tab('Semua', showAll, href({ status: 'all' }))}
        {s.role === 'MECHANIC' && (
          <Link
            href={`/dashboard/workshop?${new URLSearchParams({ branch: current.id, ...(mine ? {} : { mine: '1' }) }).toString()}`}
            className="ml-auto rounded-lg border px-3 py-1.5 text-sm"
          >
            {mine ? '✓ Hanya order saya' : 'Hanya order saya'}
          </Link>
        )}
        <form className="ml-auto flex gap-2" action="/dashboard/workshop">
          <input type="hidden" name="branch" value={current.id} />
          {status && <input type="hidden" name="status" value={status} />}
          <input className="input w-48" name="q" defaultValue={q} placeholder="Cari nama / kendaraan / kode" />
          <button className="btn-secondary">Cari</button>
        </form>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="th">Order</th>
              <th className="th">Pelanggan</th>
              <th className="th">Kendaraan / barang</th>
              <th className="th">Mekanik</th>
              <th className="th">Status</th>
              <th className="th text-right">Tagihan</th>
              <th className="th">Pembayaran</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {jobs.map((j) => {
              const t = jobTotals(j);
              return (
                <tr key={j.id}>
                  <td className="td">
                    <Link className="font-medium text-brand-700 underline" href={`/dashboard/workshop/${j.id}`}>
                      {j.code}
                    </Link>
                    <div className="text-xs text-stone-500">{fmtDateTime(j.createdAt)}</div>
                  </td>
                  <td className="td">{j.customerName}</td>
                  <td className="td">
                    <div>{j.vehicle}</div>
                    <div className="max-w-xs truncate text-xs text-stone-500">{j.complaint}</div>
                  </td>
                  <td className="td">{j.mechanic?.name ?? '—'}</td>
                  <td className="td">
                    <span className={`badge ${JOB_STATUS_COLOR[j.status as JobStatusName]}`}>{JOB_STATUS_LABEL[j.status as JobStatusName]}</span>
                  </td>
                  <td className="td text-right">{t.total > 0 ? rupiah(t.total) : j.estimate ? `~${rupiah(j.estimate)}` : '—'}</td>
                  <td className="td">
                    {t.total > 0 ? (
                      <>
                        {PAY_STATE_LABEL[t.payState]}
                        {t.due > 0 && t.paid > 0 && <div className="text-xs text-stone-500">sisa {rupiah(t.due)}</div>}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              );
            })}
            {jobs.length === 0 && (
              <tr>
                <td className="td text-center text-stone-500" colSpan={7}>
                  Tidak ada order.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
