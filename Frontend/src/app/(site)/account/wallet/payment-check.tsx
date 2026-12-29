'use client';

import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui';
import { apiFetch, invalidate } from '@/lib/api/browser';
import { formatMoney } from '@/lib/format';
import { go } from '@/lib/nav';

/** On opening the wallet, opens the session or adds the money of payments that were made but not reported yet: after Stripe's page, or when the page was closed too early. */
export function PaymentCheck() {
  const [{ addedMinor, message }, setResult] = useState<{ addedMinor: number; message?: string }>({ addedMinor: 0 });
  useEffect(() => {
    apiFetch<{ addedMinor: number; message?: string; consultationId?: string }>('/me/wallet/sync', { method: 'POST' })
      .then((r) => { if (r.consultationId) { invalidate(); go(`/account/consultations/${r.consultationId}`, { replace: true }); } else if (r.addedMinor > 0) { setResult(r); invalidate(); } })
      .catch(() => undefined); // checked again on the next visit
  }, []);
  return addedMinor > 0 ? <div className="mb-6" role="status"><Alert tone={message ? 'warning' : 'success'}>{formatMoney(addedMinor)} added to your wallet. {message}</Alert></div> : null;
}
