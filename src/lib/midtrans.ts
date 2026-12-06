import crypto from 'crypto';
import type { PaymentMethod } from '@prisma/client';
import { AppError } from './errors';

const serverKey = () => process.env.MIDTRANS_SERVER_KEY || '';
export const midtransEnabled = () => serverKey().length > 0;

const isProd = () => process.env.MIDTRANS_IS_PRODUCTION === 'true';
const snapBase = () => (isProd() ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com');
const apiBase = () => (isProd() ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com');
const authHeader = () => 'Basic ' + Buffer.from(serverKey() + ':').toString('base64');

export type MidtransNotification = {
  order_id: string;
  status_code: string;
  gross_amount: string;
  transaction_status: string;
  payment_type?: string;
  fraud_status?: string;
  signature_key?: string;
  bank?: string;
  issuer?: string;
  acquirer?: string;
  va_numbers?: { bank: string; va_number: string }[];
  permata_va_number?: string;
  biller_code?: string;
};

export async function createSnap(args: {
  orderId: string;
  amount: number;
  customerName: string;
  items: { id: string; name: string; price: number; qty: number }[];
  finishUrl: string;
}): Promise<{ token: string; redirectUrl: string }> {
  const res = await fetch(`${snapBase()}/snap/v1/transactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: authHeader(),
    },
    body: JSON.stringify({
      transaction_details: { order_id: args.orderId, gross_amount: args.amount },
      item_details: args.items.map((i) => ({
        id: i.id.slice(0, 50),
        name: i.name.slice(0, 50),
        price: i.price,
        quantity: i.qty,
      })),
      customer_details: { first_name: args.customerName.slice(0, 50) },
      callbacks: { finish: args.finishUrl },
      expiry: { unit: 'minutes', duration: 30 },
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    redirect_url?: string;
    error_messages?: string[];
  };
  if (!res.ok || !data.token || !data.redirect_url) {
    console.error('Midtrans Snap error', res.status, data);
    throw new AppError('Gagal membuat pembayaran online, coba lagi atau bayar di kasir', 502);
  }
  return { token: data.token, redirectUrl: data.redirect_url };
}

export async function fetchTransactionStatus(orderId: string): Promise<MidtransNotification | null> {
  const res = await fetch(`${apiBase()}/v2/${encodeURIComponent(orderId)}/status`, {
    headers: { Accept: 'application/json', Authorization: authHeader() },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = (await res.json()) as MidtransNotification & { status_code?: string };
  // 404 dibungkus sebagai 200 dengan status_code 404 oleh Midtrans
  if (!data || data.status_code === '404' || !data.transaction_status) return null;
  return data;
}

export function verifySignature(n: MidtransNotification): boolean {
  if (!n.signature_key || !n.order_id || !n.status_code || !n.gross_amount) return false;
  const expected = crypto
    .createHash('sha512')
    .update(n.order_id + n.status_code + n.gross_amount + serverKey())
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(n.signature_key);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function mapPaymentType(t?: string): PaymentMethod {
  switch (t) {
    case 'qris':
      return 'QRIS';
    case 'gopay':
      return 'GOPAY';
    case 'shopeepay':
    case 'dana':
    case 'ovo':
      return 'EWALLET';
    case 'bank_transfer':
    case 'echannel':
    case 'permata':
    case 'bca_klikpay':
    case 'bca_klikbca':
    case 'bri_epay':
    case 'cimb_clicks':
    case 'danamon_online':
      return 'BANK_TRANSFER';
    case 'credit_card':
      return 'CARD';
    default:
      return 'OTHER';
  }
}

export function paymentDetailOf(n: MidtransNotification): string | undefined {
  const bank = n.va_numbers?.[0]?.bank || n.bank || (n.permata_va_number ? 'permata' : undefined);
  const parts = [n.payment_type, bank, n.issuer && `issuer ${n.issuer}`].filter(Boolean);
  return parts.length ? parts.join(' / ') : undefined;
}
