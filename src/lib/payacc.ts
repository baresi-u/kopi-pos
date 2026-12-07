export const ACCOUNT_TYPES = ['GOPAY', 'DANA', 'OVO', 'SHOPEEPAY', 'QRIS', 'BANK_TRANSFER', 'OTHER'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  GOPAY: 'GoPay',
  DANA: 'DANA',
  OVO: 'OVO',
  SHOPEEPAY: 'ShopeePay',
  QRIS: 'QRIS',
  BANK_TRANSFER: 'Rekening Bank',
  OTHER: 'Lainnya',
};
