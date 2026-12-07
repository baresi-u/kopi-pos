import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { hasGlobalScope } from '@/lib/roles';
import { AutoPrint, PrintButton } from '@/components/AutoPrint';
import { PAYMENT_LABEL, fmtDateTime, rupiah } from '@/lib/format';

export const dynamic = 'force-dynamic';

type Type = 'customer' | 'bar' | 'kitchen';

export default async function PrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; type: string }>;
  searchParams: Promise<{ auto?: string }>;
}) {
  const { code, type } = await params;
  const { auto } = await searchParams;
  if (type !== 'customer' && type !== 'bar' && type !== 'kitchen') notFound();
  const t = type as Type;

  const order = await db.order.findUnique({
    where: { code },
    include: { items: { orderBy: { name: 'asc' } }, branch: true },
  });
  if (!order) notFound();

  // Struk customer boleh dibuka siapa pun yang punya kode pesanan (kode acak tak bisa ditebak).
  // Tiket bar & kitchen hanya untuk staf yang login di cabang tersebut.
  if (t !== 'customer') {
    const s = await getSession();
    if (!s || (!hasGlobalScope(s) && s.branchId !== order.branchId)) notFound();
  }

  const items =
    t === 'customer' ? order.items : order.items.filter((i) => i.station === (t === 'bar' ? 'BAR' : 'KITCHEN'));
  if (items.length === 0) notFound();

  const paid = order.paidAt !== null && order.status !== 'CANCELLED';
  const tableText = order.tableLabel ? `MEJA ${order.tableLabel}` : 'TAKE AWAY';
  const methodText = order.paymentMethod ? PAYMENT_LABEL[order.paymentMethod] : '';

  return (
    <main className="min-h-screen bg-stone-200 p-4 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-3 flex max-w-sm items-center justify-between">
        <span className="text-sm text-stone-600">
          Struk {t === 'customer' ? 'Customer' : t === 'bar' ? 'Bar' : 'Kitchen'}
        </span>
        <PrintButton />
      </div>
      <AutoPrint enabled={auto === '1'} />

      <div className="ticket">
        {t === 'customer' ? (
          <>
            <div className="center">
              <b>{order.branch.name.toUpperCase()}</b>
              <div>STRUK PEMBAYARAN</div>
            </div>
            <hr />
            <div className="table-no">{tableText}</div>
            <div className="center">Atas nama: {order.customerName}</div>
          </>
        ) : (
          <>
            <div className="center">
              <b>{t === 'bar' ? 'TIKET BAR' : 'TIKET KITCHEN'}</b>
              <div>{order.branch.name}</div>
            </div>
            <hr />
            <div className="table-no">{tableText}</div>
            <div className="center">
              <b>{order.customerName}</b>
            </div>
          </>
        )}
        <hr />
        <div>Kode : {order.code}</div>
        <div>Waktu: {fmtDateTime(order.paidAt ?? order.createdAt)}</div>
        <hr />

        {items.map((i) => (
          <div key={i.id} style={{ marginBottom: 4 }}>
            <div className="row">
              <span>
                {i.qty}x {i.name}
              </span>
              {t === 'customer' && <span>{rupiah(i.price * i.qty)}</span>}
            </div>
            {i.note && <div>&nbsp;&nbsp;* {i.note}</div>}
          </div>
        ))}

        {t === 'customer' && (
          <>
            <hr />
            <div className="row">
              <span>Subtotal</span>
              <span>{rupiah(order.subtotal)}</span>
            </div>
            {order.tax > 0 && (
              <div className="row">
                <span>Pajak</span>
                <span>{rupiah(order.tax)}</span>
              </div>
            )}
            <div className="row">
              <b>TOTAL</b>
              <b>{rupiah(order.total)}</b>
            </div>
          </>
        )}

        <div className="stamp">
          {order.status === 'CANCELLED'
            ? 'DIBATALKAN'
            : paid
              ? `SUDAH DIBAYAR - ${methodText.toUpperCase()}`
              : 'BELUM DIBAYAR'}
        </div>
        {t === 'customer' && <div className="center">Terima kasih ☕</div>}
      </div>
    </main>
  );
}
