export interface WalletSummary { currency: string; balanceMinor: number; bonusMinor: number; totalMinor: number; payment?: { state: 'on' | 'demo' | 'off'; options: PaymentOption[] } }
export interface PaymentOption { provider: 'razorpay' | 'stripe'; test: boolean }
export interface LedgerEntry { _id: string; direction: 'credit' | 'debit'; category: string; balanceType: 'cash' | 'bonus'; amountMinor: number; balanceAfterMinor: number; description?: string; createdAt: string }
export interface MyConsultation {
  _id: string; code: string; type: 'chat' | 'audio' | 'video'; mode: 'instant' | 'scheduled'; scheduledAt?: string; durationMinutes: number;
  ratePerMinuteMinor: number; peopleCount?: number; amountMinor: number; status: string; paymentStatus: string; notes?: string; createdAt: string; reviewed?: boolean; refund?: CancelRefund;
  astrologerId?: { _id: string; displayName: string; slug: string; photoUrl?: string } | null;
  customerId?: { _id: string; name: string; photoUrl?: string } | null;
}
/** What was, or would be, paid back for a cancelled booking: paid − charge − tax on the charge. */
export interface CancelRefund { payBack?: 'razorpay' | 'stripe'; destination?: 'wallet' | 'original_method'; returned?: boolean; paidMinor: number; feeMinor: number; taxMinor: number; refundMinor: number; taxType?: string; taxPercent: number }
export interface CancellationTerms { feeType: 'none' | 'percent' | 'fixed'; feeValue: number; freeMinutes: number; taxType?: string; taxPercent: number; noShowMinutes: number }
export type SessionRole = 'customer' | 'astrologer';
/** A live session as the API reports it. remainingMs is missing until both people have joined. */
export interface SessionState {
  _id: string; code: string; type: 'chat' | 'audio' | 'video'; status: string; role: SessionRole; durationMinutes: number;
  scheduledAt?: string; opensAt?: string | null; startedAt?: string; endedAt?: string; remainingMs?: number; otherPresent: boolean;
  /** The astrologer is AstroBot, an AI. `typing`: it is writing a reply. */
  ai?: boolean; typing?: boolean;
  /** Free messages left in a free chat. Missing in a paid one. */
  freeLeft?: number;
}
export interface SessionDetails extends SessionState {
  otherName: string; otherPhotoUrl?: string; notes?: string; callsReady: boolean;
  /** Customer only: the price of a minute more (per person, times people), when it can be bought now. */
  more?: { rateMinor: number; people: number } | null;
  /** The new session in which the customer continues this ended one. */
  nextId?: string | null;
  birthProfiles: Pick<BirthProfile, '_id' | 'profileName' | 'relationship' | 'birthDetails' | 'birthPlace'>[];
}
export interface ChatMessage { _id: string; senderRole: SessionRole; body: string; createdAt: string }
export interface BirthProfile {
  _id: string; profileName: string; relationship: string; isDefault: boolean; shareInBookings?: boolean;
  birthDetails: { dateOfBirth: string; localTime?: string; timeZone?: string; timeAccuracy: string; gender: string };
  birthPlace: { countryCode?: string; state?: string; city: string; latitude?: number; longitude?: number };
  preferences?: { astrologySystem?: string; chartStyle?: string; language?: string };
}
export interface Ticket {
  _id: string; code: string; subject: string; category?: string; status: string; priority?: string; createdAt: string; updatedAt: string;
  messages: { _id: string; authorType: string; body: string; createdAt: string }[];
}

// ---- Astrologer's own area (/me/astrologer) ----
type Mode = 'chat' | 'audio' | 'video';
export interface AstrologerProfile {
  _id: string; displayName: string; slug: string; photoUrl?: string; headline?: string; bio?: string; gender?: string; experienceYears?: number;
  languages: string[]; specializations: string[]; city?: string; rates?: Partial<Record<Mode, number>>; availability?: Partial<Record<Mode, boolean>>;
  isOnline: boolean; status: 'pending' | 'approved' | 'rejected' | 'suspended'; kycStatus: string; rating: number; reviewCount: number;
  consultationCount: number; commissionPercent?: number;
}
export interface EarningTotals { sessions: number; grossMinor: number; commissionMinor: number; netMinor: number }
export interface Earnings {
  currency: string; thisMonth: EarningTotals & { month: string }; total: EarningTotals; months: (EarningTotals & { month: string })[]; paidMinor: number; pendingMinor: number;
}
export interface Payout {
  _id: string; code: string; periodFrom?: string; periodTo?: string; grossMinor: number; commissionMinor?: number; taxWithheldMinor?: number; netMinor: number;
  status: string; reference?: string; createdAt: string;
}
export interface MyReview { _id: string; rating: number; comment?: string; customerName?: string; customerPhotoUrl?: string; createdAt: string }
export interface MyReviews { items: MyReview[]; total: number; page: number; limit: number; average: number; counts: { rating: number; count: number }[] }
