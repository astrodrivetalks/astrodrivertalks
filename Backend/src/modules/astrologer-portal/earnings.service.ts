import type { Types } from 'mongoose';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { PayoutModel } from '../commerce/commerce.models.js';
import { ConsultationModel } from '../consultations/consultation.model.js';
import { completeOverdue } from '../consultations/session.service.js';

const ZONE = 'Asia/Kolkata';
const MONTHS = 6;
const UNPAID = ['pending', 'approved', 'processing', 'on_hold'];

interface Totals { sessions: number; grossMinor: number; commissionMinor: number; netMinor: number }
const empty = (): Totals => ({ sessions: 0, grossMinor: 0, commissionMinor: 0, netMinor: 0 });

/** The last months as YYYY-MM in India time, newest first. */
function lastMonths(now = new Date()) {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit' }).format(now).split('-').map(Number) as [number, number];
  return Array.from({ length: MONTHS }, (_, i) => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
}

/**
 * Earnings from completed, paid sessions. The commission uses the astrologer's current percentage, because sessions don't
 * store the one they were booked at, so this is an estimate: payouts made by Finance are the final amounts.
 */
export async function earningsOf({ tenantId, userId }: { tenantId: Types.ObjectId; userId: string }) {
  const profiles = await AstrologerModel.find({ tenantId, userId }, { commissionPercent: 1 }).lean();
  const ids = profiles.map((p) => p._id);
  await completeOverdue({ tenantId, astrologerId: { $in: ids } });
  const [sessions, payouts] = await Promise.all([
    ConsultationModel.aggregate<{ _id: { month: string; astrologerId: Types.ObjectId }; sessions: number; grossMinor: number }>([
      { $match: { tenantId, astrologerId: { $in: ids }, status: 'completed', paymentStatus: 'paid' } },
      { $group: {
        _id: { month: { $dateToString: { format: '%Y-%m', date: { $ifNull: ['$endedAt', '$createdAt'] }, timezone: ZONE } }, astrologerId: '$astrologerId' },
        sessions: { $sum: 1 }, grossMinor: { $sum: '$amountMinor' },
      } },
    ]),
    PayoutModel.aggregate<{ _id: string; netMinor: number }>([
      { $match: { tenantId, astrologerId: { $in: ids } } }, { $group: { _id: '$status', netMinor: { $sum: '$netMinor' } } },
    ]),
  ]);

  const total = empty();
  const byMonth = new Map(lastMonths().map((m) => [m, empty()]));
  for (const s of sessions) {
    const percent = profiles.find((p) => p._id.equals(s._id.astrologerId))?.commissionPercent ?? 0;
    const commissionMinor = Math.round((s.grossMinor * percent) / 100);
    for (const t of [total, byMonth.get(s._id.month)]) {
      if (!t) continue; // older than the months shown
      t.sessions += s.sessions; t.grossMinor += s.grossMinor; t.commissionMinor += commissionMinor; t.netMinor += s.grossMinor - commissionMinor;
    }
  }
  const payoutSum = (statuses: string[]) => payouts.filter((p) => statuses.includes(p._id)).reduce((sum, p) => sum + p.netMinor, 0);
  const months = [...byMonth].map(([month, t]) => ({ month, ...t }));
  return { currency: 'INR', thisMonth: months[0], total, months, paidMinor: payoutSum(['paid']), pendingMinor: payoutSum(UNPAID) };
}
