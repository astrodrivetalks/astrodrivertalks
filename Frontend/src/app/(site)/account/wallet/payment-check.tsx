'use client';

import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui';
import { apiFetch, invalidate } from '@/lib/api/browser';
import { formatMoney } from '@/lib/format';

/** On opening the wallet, adds payments that were made but not reported yet: after Stripe's page, or when the page was closed too early. */
export function PaymentCheck() {
  const [addedMinor, setAdded] = useState(0);
  useEffect(() => {
    apiFetch<{ addedMinor: number }>('/me/wallet/sync', { method: 'POST' })
      .then((r) => { if (r.addedMinor > 0) { setAdded(r.addedMinor); invalidate(); } })
      .catch(() => undefined); // checked again on the next visit
  }, []);
  return addedMinor > 0 ? <div className="mb-6" role="status"><Alert tone="success">{formatMoney(addedMinor)} added to your wallet.</Alert></div> : null;
}
