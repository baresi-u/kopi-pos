import { notFound, redirect } from 'next/navigation';
import { requireSession } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { PrintButton } from '@/components/AutoPrint';
import { PAYMENT_LABEL, fmtDateTime, rupiah } from '@/lib/format';
import { JOB_STATUS_LABEL, JobStatusName, PAY_STATE_LABEL, jobTotals, loadJob } from '@/lib/workshop';

export const dynamic = 'force-dynamic';

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  const { id } = await params;
  let job;
  try {
    job = await loadJob(s, id);
  } catch (e) {
    if (e instanceof AppError && e.status === 403) redirect('/dashboard/workshop');
    notFound();
  }
  const t = jobTotals(job);
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="no-print flex justify-end">
        <PrintButton />
      </div>
      <div className="card space-y-4 text-sm print:border-0 print:shadow-none">
        <div className="text-center">
          <div className="text-lg font-bold">{job.branch.name.toUpperCase()}</div>
          <div>INVOICE BENGKEL CUSTOM</div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div>Kode: <b>{job.code}</b></div>
            <div>Tanggal masuk: {fmtDateTime(job.createdAt)}</div>
            <div>Status: {JOB_STATUS_LABEL[job.status as JobStatusName]}</div>
          </div>
          <div className="text-right">
            <div>Pelanggan: <b>{job.customerName}</b></div>
            {job.customerPhone && <div>HP: {job.customerPhone}</div>}
            <div>Kendaraan/barang: {job.vehicle}</div>
          </div>
        </div>
        <div>
          <b>Pekerjaan:</b> {job.complaint}
        </div>
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="py-1 text-left">Item</th>
              <th className="py-1 text-right">Qty</th>
              <th className="py-1 text-right">Harga</th>
              <th className="py-1 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {job.items.map((i) => (
              <tr key={i.id} className="border-b">
                <td className="py-1">{i.name}</td>
                <td className="py-1 text-right">{i.qty}</td>
                <td className="py-1 text-right">{rupiah(i.price)}</td>
                <td className="py-1 text-right">{rupiah(i.qty * i.price)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={3} className="py-1 text-right font-bold">Total</td>
              <td className="py-1 text-right font-bold">{rupiah(t.total)}</td>
            </tr>
          </tbody>
        </table>
        {job.payments.length > 0 && (
          <div>
            <b>Pembayaran diterima:</b>
            {job.payments.map((p) => (
              <div key={p.id} className="flex justify-between">
                <span>
                  {fmtDateTime(p.createdAt)} · {PAYMENT_LABEL[p.method]}
                  {p.note ? ` (${p.note})` : ''}
                </span>
                <span>{rupiah(p.amount)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-between border-t pt-2 text-base font-bold">
          <span>{PAY_STATE_LABEL[t.payState].toUpperCase()}</span>
          <span>Sisa: {rupiah(t.due)}</span>
        </div>
        <p className="text-center text-xs text-stone-500">Terima kasih atas kepercayaan Anda.</p>
      </div>
    </div>
  );
}
