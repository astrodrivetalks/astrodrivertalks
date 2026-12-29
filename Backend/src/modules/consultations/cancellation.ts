import type { Types } from 'mongoose';
import { TaxRuleModel } from '../commerce/commerce.models.js';
import { CancellationPolicyModel } from '../growth/growth.models.js';

/** What a customer agrees to when booking. It is stored on the booking, so a later change of policy or tax doesn't apply to it. */
export interface CancellationTerms {
  feeType: 'none' | 'percent' | 'fixed';
  feeValue: number; // a percentage, or rupees
  freeMinutes: number; // free until this long before the start
  taxType?: string;
  taxPercent: number;
}
export interface Refund { paidMinor: number; feeMinor: number; taxMinor: number; refundMinor: number; taxType?: string; taxPercent: number }

/** Nobody pays for cancelling when the astrologer hasn't come this long after the start. */
export const NO_SHOW_MINUTES = 5;
const FREE: CancellationTerms = { feeType: 'none', feeValue: 0, freeMinutes: 0, taxPercent: 0 };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

/** Today's terms, from Admin → Cancellation policies and Tax rules. Only active ones count, the latest first. */
export async function currentTerms(tenantId: Types.ObjectId, type: 'chat' | 'audio' | 'video', mode: 'instant' | 'scheduled'): Promise<CancellationTerms> {
  const now = today();
  const started = <T extends { effectiveFrom?: string | null }>(rows: T[]) => rows.filter((r) => !r.effectiveFrom || r.effectiveFrom <= now).sort((a, b) => (b.effectiveFrom ?? '').localeCompare(a.effectiveFrom ?? ''));
  const policies = started(await CancellationPolicyModel.find({ tenantId, status: 'active' }).sort({ updatedAt: -1 }).lean());
  const covers = (p: { appliesTo: string[] }) => { const to = p.appliesTo.map((x) => x.trim().toLowerCase()); return !to.length || to.includes(type) || (mode === 'scheduled' && to.includes('scheduled')); };
  const policy = policies.find(covers);
  if (!policy || policy.feeType === 'none' || policy.feeValue <= 0) return FREE;
  const rules = started(await TaxRuleModel.find({ tenantId, status: 'active', countryCode: 'IN', taxType: { $ne: 'WITHHOLDING' }, serviceCategory: { $in: [null, '', 'consultation'] } }).sort({ updatedAt: -1 }).lean());
  const tax = rules.find((r) => !r.effectiveTo || r.effectiveTo >= now);
  return { feeType: policy.feeType, feeValue: policy.feeValue, freeMinutes: policy.freeCancellationMinutes, taxPercent: tax?.ratePercent ?? 0, ...(tax ? { taxType: tax.taxType } : {}) };
}

interface Booking { cancellationTerms?: CancellationTerms | null; scheduledAt?: Date | null; createdAt: Date; astrologerSeenAt?: Date | null }

/** How much of what was paid goes back when the booking is cancelled now. The tax is on the charge only: the rest is refunded with its tax. */
export function refundNow(c: Booking, paidMinor: number, now = Date.now()): Refund {
  const terms = c.cancellationTerms ?? FREE; // bookings from before had free cancellation
  const start = (c.scheduledAt ?? c.createdAt).getTime();
  const noShow = !c.astrologerSeenAt && now > start + NO_SHOW_MINUTES * 60_000;
  if (terms.feeType === 'none' || noShow || now < start - terms.freeMinutes * 60_000) return { paidMinor, feeMinor: 0, taxMinor: 0, refundMinor: paidMinor, taxPercent: 0 };
  const feeMinor = Math.min(paidMinor, Math.round(terms.feeType === 'percent' ? (paidMinor * terms.feeValue) / 100 : terms.feeValue * 100));
  const taxMinor = Math.min(paidMinor - feeMinor, Math.round((feeMinor * terms.taxPercent) / 100));
  return { paidMinor, feeMinor, taxMinor, refundMinor: paidMinor - feeMinor - taxMinor, taxType: terms.taxType, taxPercent: terms.taxPercent };
}
