'use client';

import { useEffect } from 'react';

export function PrintButton() {
  return (
    <button className="btn-primary" onClick={() => window.print()}>
      Cetak
    </button>
  );
}

export function AutoPrint({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (enabled) {
      const t = setTimeout(() => window.print(), 300);
      return () => clearTimeout(t);
    }
  }, [enabled]);
  return null;
}
