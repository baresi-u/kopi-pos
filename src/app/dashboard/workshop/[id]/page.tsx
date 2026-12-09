import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { WORKSHOP_INTAKE_ROLES, WORKSHOP_WORK_ROLES } from '@/lib/roles';
import { JobControls, RemoveItemButton } from '@/components/Workshop';
import { PAYMENT_LABEL, fmtDateTime, rupiah } from '@/lib/format';
import { JOB_STATUS_COLOR, JOB_STATUS_LABEL, JobStatusName, PAY_STATE_LABEL, isLocked, jobTotals, loadJob } from '@/lib/workshop';

export const dynamic = 'force-dynamic';

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  const { id } = await params;
  let job;
  try {
    job = await loadJob(s, id);
  } catch (e) {
    if (e instanceof AppError && e.status === 403) redirect('/dashboard/workshop');
    notFound();
  }
  const [mechanics, parts, receivers] = await Promise.all([
    db.user.findMany({ where: { branchId: job.branchId, role: 'MECHANIC' }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    db.sparePart.findMany({ where: { branchId: job.branchId, active: true }, orderBy: { name: 'asc' } }),
    db.user.findMany({ where: { id: { in: job.payments.map((p) => p.receivedById ?? '') } }, select: { id: true, name: true } }),
  ]);
  const t = jobTotals(job);
  const status = job.status as JobStatusName;
  const recvName = (uid: string | null) => receivers.find((r) => r.id === uid)?.name ?? '—';
  const canWork = WORKSHOP_WORK_ROLES.includes(s.role);
  const canIntake = WORKSHOP_INTAKE_ROLES.includes(s.role);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/dashboard/workshop" className="text-sm text-stone-500 underline">
            ← Semua order
          </Link>
          <h1 className="mt-1 text-xl font-bold">{job.code}</h1>
          <p className="text-sm text-stone-500">
            {job.branch.name} · masuk {fmtDateTime(job.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`badge ${JOB_STATUS_COLOR[status]}`}>{JOB_STATUS_LABEL[status]}</span>
          <span className="badge bg-stone-200 text-stone-700">{PAY_STATE_LABEL[t.payState]}</span>
          <Link className="btn-secondary" href={`/dashboard/workshop/${job.id}/invoice`}>
            Invoice / cetak
          </Link>
        </div>
      </div>

      <div className="card grid gap-3 sm:grid-cols-3">
        <Info label="Pelanggan" value={job.customerName} sub={job.customerPhone ?? undefined} />
        <Info label="Kendaraan / barang" value={job.vehicle} />
        <Info label="Mekanik" value={job.mechanic?.name ?? 'Belum ditentukan'} />
        <div className="sm:col-span-3">
          <div className="text-xs text-stone-500">Keluhan / pekerjaan</div>
          <p className="whitespace-pre-wrap text-sm">{job.complaint}</p>
        </div>
        {job.estimate > 0 && <Info label="Estimasi awal" value={rupiah(job.estimate)} />}
        {job.doneAt && <Info label="Selesai" value={fmtDateTime(job.doneAt)} />}
        {job.pickedUpAt && <Info label="Diambil" value={fmtDateTime(job.pickedUpAt)} />}
      </div>

      <JobControls
        id={job.id}
        status={status}
        mechanicId={job.mechanicId}
        mechanics={mechanics}
        parts={parts.map((p) => ({ id: p.id, name: p.name, price: p.price, stock: p.stock, unit: p.unit }))}
        canWork={canWork}
        canIntake={canIntake}
        isMechanic={s.role === 'MECHANIC'}
        meId={s.id}
        due={t.due}
        total={t.total}
        paid={t.paid}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="card overflow-x-auto p-0">
          <h3 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">Jasa &amp; sparepart</h3>
          <table className="w-full">
            <tbody className="divide-y">
              {job.items.map((i) => (
                <tr key={i.id}>
                  <td className="td">
                    <div className="font-medium">{i.name}</div>
                    <div className="text-xs text-stone-500">{i.kind === 'PART' ? 'Sparepart' : 'Jasa'}</div>
                  </td>
                  <td className="td text-right">
                    {i.qty} × {rupiah(i.price)}
                  </td>
                  <td className="td text-right font-semibold">{rupiah(i.qty * i.price)}</td>
                  <td className="td text-right">{canWork && !isLocked(status) && <RemoveItemButton jobId={job.id} itemId={i.id} />}</td>
                </tr>
              ))}
              {job.items.length === 0 && (
                <tr>
                  <td className="td text-center text-stone-500">Belum ada item.</td>
                </tr>
              )}
              <tr className="bg-stone-50 font-bold">
                <td className="td" colSpan={2}>
                  Total
                </td>
                <td className="td text-right">{rupiah(t.total)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card overflow-x-auto p-0">
          <h3 className="border-b bg-stone-50 px-4 py-2 text-sm font-semibold">Pembayaran</h3>
          <table className="w-full">
            <tbody className="divide-y">
              {job.payments.map((p) => (
                <tr key={p.id}>
                  <td className="td">
                    <div>{PAYMENT_LABEL[p.method]}</div>
                    <div className="text-xs text-stone-500">
                      {fmtDateTime(p.createdAt)} · {recvName(p.receivedById)}
                      {p.note ? ` · ${p.note}` : ''}
                    </div>
                  </td>
                  <td className="td text-right font-semibold">{rupiah(p.amount)}</td>
                </tr>
              ))}
              {job.payments.length === 0 && (
                <tr>
                  <td className="td text-center text-stone-500">Belum ada pembayaran.</td>
                </tr>
              )}
              <tr className="bg-stone-50">
                <td className="td font-bold">Sudah dibayar</td>
                <td className="td text-right font-bold">{rupiah(t.paid)}</td>
              </tr>
              <tr className="bg-stone-50">
                <td className="td font-bold">Sisa tagihan</td>
                <td className="td text-right font-bold">{rupiah(t.due)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-xs text-stone-500">{label}</div>
      <div className="font-medium">{value}</div>
      {sub && <div className="text-xs text-stone-500">{sub}</div>}
    </div>
  );
}
