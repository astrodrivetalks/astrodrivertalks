export interface WalletSummary { currency: string; balanceMinor: number; bonusMinor: number; totalMinor: number }
export interface LedgerEntry { _id: string; direction: 'credit' | 'debit'; category: string; balanceType: 'cash' | 'bonus'; amountMinor: number; balanceAfterMinor: number; description?: string; createdAt: string }
export interface MyConsultation {
  _id: string; code: string; type: 'chat' | 'audio' | 'video'; mode: 'instant' | 'scheduled'; scheduledAt?: string; durationMinutes: number;
  ratePerMinuteMinor: number; amountMinor: number; status: string; paymentStatus: string; notes?: string; createdAt: string; reviewed?: boolean;
  astrologerId?: { _id: string; displayName: string; slug: string } | null;
}
export interface BirthProfile {
  _id: string; profileName: string; relationship: string; isDefault: boolean;
  birthDetails: { dateOfBirth: string; localTime?: string; timeZone: string; timeAccuracy: string; gender: string };
  birthPlace: { countryCode: string; state?: string; city: string; latitude: number; longitude: number };
  preferences?: { astrologySystem?: string; chartStyle?: string; language?: string };
}
export interface Ticket {
  _id: string; code: string; subject: string; category?: string; status: string; priority?: string; createdAt: string; updatedAt: string;
  messages: { _id: string; authorType: string; body: string; createdAt: string }[];
}
