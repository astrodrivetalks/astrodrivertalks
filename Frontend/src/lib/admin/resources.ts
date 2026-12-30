// Plain data (no functions) so it can be shared by Server Components, Server Actions and Client Components.

export type FieldType = 'text' | 'textarea' | 'number' | 'money' | 'select' | 'tags' | 'boolean' | 'date' | 'datetime' | 'email' | 'password' | 'ref' | 'refs' | 'flags';
export interface Field {
  name: string; // dot paths allowed, e.g. rates.chat
  label: string;
  type: FieldType;
  options?: string[]; // for flags: the keys of an object of yes/no values, shown as one multi-select
  optionLabels?: Record<string, string>;
  required?: boolean;
  help?: string;
  placeholder?: string;
  createOnly?: boolean;
  auto?: boolean; // set by the system: shown on existing records, never saved from the form
  hidden?: boolean; // not on screen, but its value is still saved
  rolesField?: string; // account type: the refs field with its roles, shown together with this one
  superAdminOnly?: boolean; // the API also hides the value from everyone else
  clearable?: boolean; // saving it empty removes the value (other fields stay unchanged when left empty)
  wide?: boolean;
  /** For refs: while `field` has the value `equals`, the option with this code is always ticked and the others are hidden. */
  /** Only shown, checked and saved while `field` has the value `equals`. */
  showWhen?: { field: string; equals: string };
  /** While `field` has the value `equals`, only a Super Admin sees this field on an existing record. The API hides it too. */
  privateWhen?: { field: string; equals: string; help: string };
  section?: string; // fields with the same section are grouped under this heading
  fixedWhen?: { field: string; equals: string; code: string };
  /** For refs on a new record: the option (by code) ticked at first for each value of `field`, and again when that value changes. */
  defaultBy?: { field: string; codes: Record<string, string> };
  lookup?: 'customers' | 'astrologers' | 'astrologer-accounts' | 'roles'; // for ref/refs: /admin/lookups list to load options from
}
export type ColumnType = 'text' | 'strong' | 'money' | 'status' | 'date' | 'datetime' | 'boolean' | 'tags' | 'rating' | 'ref' | 'mono' | 'percent' | 'number' | 'person' | 'account';
export interface Column { key: string; label: string; type?: ColumnType; refLabel?: string; photoKey?: string; align?: 'right'; showWhen?: Field['showWhen'] } // photoKey: for a person, where their photo is (photoUrl by default). showWhen: only on that tab, and in the details of those records
export interface Filter { key: string; label: string; options: string[]; roles?: boolean } // roles: the account types, shown with all other roles as one dropdown that applies at once
export interface ResourceConfig {
  slug: string;
  api: string;
  listApi?: string; // when the list comes from another endpoint than the records
  label: string;
  singular: string;
  group: string;
  icon: string;
  description: string;
  columns: Column[];
  fields?: Field[];
  filters?: Filter[];
  fixedQuery?: Record<string, string>;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  superAdminOnly?: boolean;
  titleKey: string;
  searchPlaceholder?: string;
}

const ASTROLOGER_CONTACT = { field: 'userType', equals: 'astrologer', help: 'Used to sign in and as the private contact on the astrologer profile. Only Super Admins can see it.' };
const PUBLISH = ['draft', 'in_review', 'published', 'archived'];
const LANGS = ['en', 'ta', 'hi', 'te', 'ml', 'kn'];
const SIGNS = ['MESHA', 'VRISHABHA', 'MITHUNA', 'KARKA', 'SIMHA', 'KANYA', 'TULA', 'VRISCHIKA', 'DHANUS', 'MAKARA', 'KUMBHA', 'MEENA'];
const USER_STATUS = ['active', 'pending', 'suspended', 'deleted'];

/** The built-in role that stands for each account type (MAIN_ROLES in the backend). */
const ACCOUNT_ROLES = { super_admin: 'SUPER_ADMIN', tenant_admin: 'TENANT_ADMIN', tenant_staff: 'TENANT_STAFF', astrologer: 'ASTROLOGER', customer: 'CUSTOMER' };

const ASTROLOGER_ONLY = { field: 'userType', equals: 'astrologer' };

export const RESOURCES: ResourceConfig[] = [
  // ───────── Operations ─────────
  {
    slug: 'consultations', api: 'consultations', label: 'Consultations', singular: 'Consultation', group: 'Operations', icon: 'MessagesSquare',
    description: 'Chat, audio and video sessions with their payment status.', titleKey: 'code', canCreate: false, searchPlaceholder: 'Search by code',
    columns: [
      { key: 'code', label: 'Code', type: 'mono' }, { key: 'customerId', label: 'Customer', type: 'ref', refLabel: 'name' },
      { key: 'astrologerId', label: 'Astrologer', type: 'ref', refLabel: 'displayName' }, { key: 'type', label: 'Type', type: 'status' },
      { key: 'durationMinutes', label: 'Min', type: 'number', align: 'right' }, { key: 'amountMinor', label: 'Amount', type: 'money', align: 'right' },
      { key: 'status', label: 'Status', type: 'status' }, { key: 'createdAt', label: 'Created', type: 'datetime' },
    ],
    filters: [
      { key: 'status', label: 'Status', options: ['requested', 'confirmed', 'in_progress', 'completed', 'cancelled', 'missed', 'refunded'] },
      { key: 'type', label: 'Type', options: ['chat', 'audio', 'video'] },
      { key: 'paymentStatus', label: 'Payment', options: ['unpaid', 'paid', 'refunded', 'partially_refunded'] },
    ],
    fields: [
      { name: 'status', label: 'Status', type: 'select', options: ['requested', 'confirmed', 'in_progress', 'completed', 'cancelled', 'missed', 'refunded'] },
      { name: 'scheduledAt', label: 'Scheduled at', type: 'datetime' },
      { name: 'cancellationReason', label: 'Cancellation reason', type: 'text', wide: true },
      { name: 'notes', label: 'Internal notes', type: 'textarea', wide: true },
    ],
  },
  {
    slug: 'astrologers', api: 'astrologers', label: 'Astrologers', singular: 'Astrologer', group: 'Operations', icon: 'Sparkles',
    description: 'Profiles, KYC verification, rates and availability.', titleKey: 'displayName', canDelete: false, searchPlaceholder: 'Search name, city, skill…',
    columns: [
      { key: 'displayName', label: 'Astrologer', type: 'person' }, { key: 'specializations', label: 'Specializations', type: 'tags' },
      { key: 'rates.chat', label: 'Chat / min', type: 'money', align: 'right' }, { key: 'rating', label: 'Rating', type: 'rating' },
      { key: 'consultationCount', label: 'Sessions', type: 'number', align: 'right' }, { key: 'kycStatus', label: 'KYC', type: 'status' },
      { key: 'status', label: 'Status', type: 'status' }, { key: 'isOnline', label: 'Online', type: 'boolean' }, { key: 'userId', label: 'Sign-in account', type: 'ref', refLabel: 'name' },
    ],
    filters: [
      { key: 'status', label: 'Status', options: ['pending', 'approved', 'rejected', 'suspended'] },
      { key: 'kycStatus', label: 'KYC', options: ['not_submitted', 'submitted', 'verified', 'rejected', 'expired'] },
      { key: 'isOnline', label: 'Online', options: ['true', 'false'] },
    ],
    fields: [
      { name: 'displayName', label: 'Display name', type: 'text', required: true },
      { name: 'slug', label: 'Profile URL slug', type: 'text', required: true, help: 'Lowercase, e.g. ravi-kumar' },
      { name: 'phone', label: 'Phone number (private)', type: 'text', placeholder: '+919876543210', superAdminOnly: true, clearable: true, help: 'Only Super Admins can see this. Also changes the mobile of the sign-in account, if there is one.' },
      { name: 'email', label: 'Email (private)', type: 'email', superAdminOnly: true, clearable: true, help: 'Only Super Admins can see this. The astrologer can sign in with Google or an email code using this address. Also changes the email of the sign-in account, if there is one.' },
      { name: 'userId', label: 'Sign-in account', type: 'ref', lookup: 'astrologer-accounts', clearable: true, wide: true, help: 'The account this astrologer signs in with to answer chats and calls. Leave it empty to link it automatically the first time they sign in with the private email above. An account chosen here is never replaced.' },
      { name: 'headline', label: 'Headline', type: 'text', wide: true },
      { name: 'bio', label: 'Biography', type: 'textarea', wide: true },
      { name: 'gender', label: 'Gender', type: 'select', options: ['male', 'female', 'other', 'undisclosed'] },
      { name: 'experienceYears', label: 'Experience (years)', type: 'number' },
      { name: 'languages', label: 'Languages', type: 'tags', placeholder: 'ta, en' },
      { name: 'specializations', label: 'Specializations', type: 'tags', placeholder: 'vedic, kp, tarot' },
      { name: 'city', label: 'City', type: 'text' },
      { name: 'countryCode', label: 'Country', type: 'text', placeholder: 'IN' },
      { name: 'rates.chat', label: 'Chat rate / min (₹)', type: 'money', help: 'AstroBot is shown per 10 minutes: 0.90 here is ₹9 for 10 minutes.' },
      { name: 'rates.audio', label: 'Audio rate / min (₹)', type: 'money' },
      { name: 'rates.video', label: 'Video rate / min (₹)', type: 'money' },
      { name: 'freeMinutes', label: 'Free minutes (AI only)', type: 'number', help: 'AstroBot only: the first session of each customer is free for this long. 0 turns it off.' },
      { name: 'commissionPercent', label: 'Platform commission (%)', type: 'number' },
      { name: 'availability', label: 'Consultation modes', type: 'flags', options: ['chat', 'audio', 'video'], optionLabels: { audio: 'Call' }, wide: true, help: 'Choose one or more. A mode also needs a rate before customers can book it.' },
      { name: 'isOnline', label: 'Online now', type: 'boolean', auto: true, help: 'Set automatically: online after the astrologer logs in, offline after they log out. They can also go offline themselves for a break.' },
      { name: 'featured', label: 'Featured on home page', type: 'boolean' },
      { name: 'status', label: 'Profile status', type: 'select', options: ['pending', 'approved', 'rejected', 'suspended'] },
      { name: 'kycStatus', label: 'KYC status', type: 'select', options: ['not_submitted', 'submitted', 'verified', 'rejected', 'expired'] },
      { name: 'kycNotes', label: 'KYC review notes', type: 'textarea', wide: true },
    ],
  },
  {
    slug: 'customers', api: 'users', label: 'Customers', singular: 'Customer', group: 'Operations', icon: 'Users', fixedQuery: { userType: 'customer' },
    description: 'Customer accounts and their status.', titleKey: 'name', searchPlaceholder: 'Search name, email, mobile…',
    columns: [
      { key: 'name', label: 'Name', type: 'person' }, { key: 'userCode', label: 'Code', type: 'mono' }, { key: 'email', label: 'Email' },
      { key: 'mobile', label: 'Mobile' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'createdAt', label: 'Joined', type: 'date' },
    ],
    filters: [{ key: 'status', label: 'Status', options: USER_STATUS }],
    fields: [
      { name: 'name', label: 'Full name', type: 'text', required: true }, { name: 'email', label: 'Email', type: 'email' },
      { name: 'mobile', label: 'Mobile', type: 'text', placeholder: '+919876543210' }, { name: 'status', label: 'Status', type: 'select', options: USER_STATUS },
    ],
  },
  {
    slug: 'reviews', api: 'reviews', label: 'Reviews', singular: 'Review', group: 'Operations', icon: 'Star',
    description: 'Moderate customer ratings and comments.', titleKey: 'customerName', canCreate: false,
    columns: [
      { key: 'astrologerId', label: 'Astrologer', type: 'ref', refLabel: 'displayName' }, { key: 'customerName', label: 'Customer', type: 'person', photoKey: 'customerId.photoUrl' },
      { key: 'rating', label: 'Rating', type: 'rating' }, { key: 'comment', label: 'Comment' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'createdAt', label: 'Date', type: 'date' },
    ],
    filters: [{ key: 'status', label: 'Status', options: ['published', 'hidden', 'flagged'] }],
    fields: [{ name: 'status', label: 'Status', type: 'select', options: ['published', 'hidden', 'flagged'] }],
  },
  {
    slug: 'tickets', api: 'tickets', label: 'Support tickets', singular: 'Ticket', group: 'Operations', icon: 'LifeBuoy',
    description: 'Customer complaints, payment issues and privacy requests.', titleKey: 'subject',
    columns: [
      { key: 'code', label: 'Code', type: 'mono' }, { key: 'subject', label: 'Subject', type: 'strong' }, { key: 'customerName', label: 'Customer', type: 'person', photoKey: 'userId.photoUrl' },
      { key: 'category', label: 'Category', type: 'status' }, { key: 'priority', label: 'Priority', type: 'status' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'createdAt', label: 'Opened', type: 'datetime' },
    ],
    filters: [
      { key: 'status', label: 'Status', options: ['open', 'pending_customer', 'in_progress', 'resolved', 'closed'] },
      { key: 'priority', label: 'Priority', options: ['low', 'normal', 'high', 'urgent'] },
      { key: 'category', label: 'Category', options: ['payment', 'refund', 'consultation', 'account', 'privacy', 'technical', 'other'] },
    ],
    fields: [
      { name: 'subject', label: 'Subject', type: 'text', required: true, wide: true }, { name: 'customerName', label: 'Customer name', type: 'text' },
      { name: 'category', label: 'Category', type: 'select', options: ['payment', 'refund', 'consultation', 'account', 'privacy', 'technical', 'other'] },
      { name: 'priority', label: 'Priority', type: 'select', options: ['low', 'normal', 'high', 'urgent'] },
      { name: 'status', label: 'Status', type: 'select', options: ['open', 'pending_customer', 'in_progress', 'resolved', 'closed'] },
    ],
  },

  // ───────── Finance ─────────
  {
    slug: 'transactions', api: 'transactions', label: 'Transactions', singular: 'Transaction', group: 'Finance', icon: 'ArrowLeftRight',
    description: 'Every payment, wallet recharge, consultation charge and refund.', titleKey: 'code', canCreate: false, searchPlaceholder: 'Search code or provider ref',
    columns: [
      { key: 'code', label: 'Code', type: 'mono' }, { key: 'userId', label: 'Customer', type: 'ref', refLabel: 'name' }, { key: 'type', label: 'Type', type: 'status' },
      { key: 'provider', label: 'Provider' }, { key: 'netMinor', label: 'Amount', type: 'money', align: 'right' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'createdAt', label: 'Date', type: 'datetime' },
    ],
    filters: [
      { key: 'status', label: 'Status', options: ['created', 'pending', 'successful', 'failed', 'cancelled', 'refund_pending', 'refunded', 'partially_refunded', 'disputed', 'reconciliation_required'] },
      { key: 'type', label: 'Type', options: ['wallet_recharge', 'consultation_payment', 'subscription_payment', 'refund', 'payout', 'adjustment'] },
      { key: 'provider', label: 'Provider', options: ['wallet', 'demo', 'razorpay', 'stripe'] },
    ],
    fields: [
      { name: 'status', label: 'Status', type: 'select', options: ['created', 'pending', 'successful', 'failed', 'cancelled', 'refund_pending', 'refunded', 'partially_refunded', 'disputed', 'reconciliation_required'], help: 'Prefer refunds over manual status changes.' },
      { name: 'failureReason', label: 'Failure / review note', type: 'text', wide: true },
    ],
  },
  {
    slug: 'wallets', api: 'wallets', label: 'Wallets', singular: 'Wallet', group: 'Finance', icon: 'Wallet', canCreate: false, canEdit: false,
    description: 'Customer wallet balances (cash and bonus).', titleKey: 'currency',
    columns: [
      { key: 'userId', label: 'Customer', type: 'ref', refLabel: 'name' }, { key: 'balanceMinor', label: 'Cash', type: 'money', align: 'right' },
      { key: 'bonusMinor', label: 'Bonus', type: 'money', align: 'right' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'updatedAt', label: 'Updated', type: 'datetime' },
    ],
  },
  {
    slug: 'wallet-ledger', api: 'wallet-ledger', label: 'Wallet ledger', singular: 'Ledger entry', group: 'Finance', icon: 'BookOpenText', canCreate: false, canEdit: false,
    description: 'Immutable record of every wallet credit and debit.', titleKey: 'description',
    columns: [
      { key: 'createdAt', label: 'Date', type: 'datetime' }, { key: 'userId', label: 'Customer', type: 'ref', refLabel: 'name' }, { key: 'description', label: 'Description' },
      { key: 'category', label: 'Category', type: 'status' }, { key: 'balanceType', label: 'Balance' }, { key: 'direction', label: 'Dir', type: 'status' },
      { key: 'amountMinor', label: 'Amount', type: 'money', align: 'right' }, { key: 'balanceAfterMinor', label: 'Balance after', type: 'money', align: 'right' },
    ],
    filters: [
      { key: 'direction', label: 'Direction', options: ['credit', 'debit'] },
      { key: 'category', label: 'Category', options: ['recharge', 'consultation', 'refund', 'bonus', 'adjustment', 'reversal'] },
    ],
  },
  {
    slug: 'refunds', api: 'refunds', label: 'Refunds', singular: 'Refund', group: 'Finance', icon: 'Undo2',
    description: 'Review and approve refund requests. Completing a refund sends the money.', titleKey: 'code',
    columns: [
      { key: 'code', label: 'Code', type: 'mono' }, { key: 'userId', label: 'Customer', type: 'ref', refLabel: 'name' }, { key: 'reason', label: 'Reason', type: 'status' },
      { key: 'amountMinor', label: 'Amount', type: 'money', align: 'right' }, { key: 'destination', label: 'To' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'createdAt', label: 'Requested', type: 'date' },
    ],
    filters: [{ key: 'status', label: 'Status', options: ['requested', 'under_review', 'approved', 'rejected', 'processing', 'completed', 'failed'] }],
    fields: [
      { name: 'userId', label: 'Customer', type: 'ref', lookup: 'customers', required: true, createOnly: true },
      { name: 'amountMinor', label: 'Amount (₹)', type: 'money', required: true, createOnly: true },
      { name: 'reason', label: 'Reason', type: 'select', createOnly: true, options: ['astrologer_unavailable', 'astrologer_no_show', 'technical_failure', 'duplicate_payment', 'incorrect_charge', 'service_not_delivered', 'complaint_upheld', 'other'] },
      { name: 'destination', label: 'Refund to', type: 'select', options: ['wallet', 'original_method'], createOnly: true, help: 'Original method sends it back through Razorpay or Stripe.' },
      { name: 'transactionCode', label: 'Wallet recharge code', type: 'text', createOnly: true, placeholder: 'TXN000123', help: 'Needed for a refund to the original method.' },
      { name: 'status', label: 'Status', type: 'select', options: ['requested', 'under_review', 'approved', 'rejected', 'processing', 'completed', 'failed'] },
      { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
    ],
  },
  {
    slug: 'payouts', api: 'payouts', label: 'Astrologer payouts', singular: 'Payout', group: 'Finance', icon: 'Banknote',
    description: 'Astrologer earnings settlements after commission and tax.', titleKey: 'code',
    columns: [
      { key: 'code', label: 'Code', type: 'mono' }, { key: 'astrologerId', label: 'Astrologer', type: 'ref', refLabel: 'displayName' }, { key: 'periodFrom', label: 'From' }, { key: 'periodTo', label: 'To' },
      { key: 'grossMinor', label: 'Gross', type: 'money', align: 'right' }, { key: 'netMinor', label: 'Net', type: 'money', align: 'right' }, { key: 'status', label: 'Status', type: 'status' },
    ],
    filters: [{ key: 'status', label: 'Status', options: ['pending', 'approved', 'processing', 'paid', 'failed', 'on_hold'] }],
    fields: [
      { name: 'astrologerId', label: 'Astrologer', type: 'ref', lookup: 'astrologers', required: true, createOnly: true },
      { name: 'periodFrom', label: 'Period from', type: 'date' }, { name: 'periodTo', label: 'Period to', type: 'date' },
      { name: 'grossMinor', label: 'Gross earnings (₹)', type: 'money', required: true, createOnly: true },
      { name: 'commissionMinor', label: 'Platform commission (₹)', type: 'money', createOnly: true },
      { name: 'taxWithheldMinor', label: 'Tax withheld (₹)', type: 'money', createOnly: true },
      { name: 'status', label: 'Status', type: 'select', options: ['pending', 'approved', 'processing', 'paid', 'failed', 'on_hold'] },
      { name: 'reference', label: 'Bank reference', type: 'text' },
    ],
  },
  {
    slug: 'payment-providers', api: 'payment-providers', label: 'Payment providers', singular: 'Payment provider', group: 'Finance', icon: 'CreditCard',
    description: 'The active provider with the lowest priority number is the default. Saving checks the connection and updates Health. Keys are kept in the backend’s settings, never here.', titleKey: 'name',
    columns: [
      { key: 'name', label: 'Name', type: 'strong' }, { key: 'provider', label: 'Provider', type: 'status' }, { key: 'environment', label: 'Env', type: 'status' },
      { key: 'currencies', label: 'Currencies', type: 'tags' }, { key: 'priority', label: 'Priority', type: 'number' }, { key: 'health', label: 'Health', type: 'status' }, { key: 'status', label: 'Status', type: 'status' },
    ],
    filters: [{ key: 'status', label: 'Status', options: ['draft', 'active', 'paused', 'disabled'] }],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'provider', label: 'Provider', type: 'select', options: ['razorpay', 'cashfree', 'stripe', 'paypal', 'other'], required: true },
      { name: 'environment', label: 'Environment', type: 'select', options: ['sandbox', 'production'], help: 'Production takes real money, with the live keys.' }, { name: 'priority', label: 'Routing priority', type: 'number' },
      { name: 'countries', label: 'Countries', type: 'tags', placeholder: 'IN, SG' }, { name: 'currencies', label: 'Currencies', type: 'tags', placeholder: 'INR' },
      { name: 'methods', label: 'Payment methods', type: 'tags', placeholder: 'upi, card, netbanking' }, { name: 'merchantId', label: 'Merchant / account ID', type: 'text' },
      { name: 'secretRef', label: 'Secret Manager reference', type: 'text', wide: true, placeholder: 'projects/<project>/secrets/<name>', help: 'Never paste API secrets here.' },
      { name: 'supportsRefunds', label: 'Supports refunds', type: 'boolean' }, { name: 'supportsRecurring', label: 'Supports recurring', type: 'boolean' },
      { name: 'status', label: 'Status', type: 'select', options: ['draft', 'active', 'paused', 'disabled'], help: 'Customers can pay with it only while it is active.' },
    ],
  },
  {
    slug: 'tax-rules', api: 'tax-rules', label: 'Tax rules', singular: 'Tax rule', group: 'Finance', icon: 'Receipt',
    description: 'Country tax packs. Validate with a tax professional before activation.', titleKey: 'name',
    columns: [
      { key: 'name', label: 'Rule', type: 'strong' }, { key: 'countryCode', label: 'Country' }, { key: 'taxType', label: 'Type', type: 'status' },
      { key: 'ratePercent', label: 'Rate', type: 'percent', align: 'right' }, { key: 'inclusive', label: 'Inclusive', type: 'boolean' }, { key: 'effectiveFrom', label: 'Effective' }, { key: 'status', label: 'Status', type: 'status' },
    ],
    filters: [{ key: 'status', label: 'Status', options: ['draft', 'pending_review', 'active', 'retired'] }],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, wide: true }, { name: 'countryCode', label: 'Country code', type: 'text', required: true, placeholder: 'IN' },
      { name: 'jurisdiction', label: 'State / jurisdiction', type: 'text' }, { name: 'taxType', label: 'Tax type', type: 'select', options: ['GST', 'VAT', 'SALES_TAX', 'WITHHOLDING', 'OTHER'] },
      { name: 'ratePercent', label: 'Rate (%)', type: 'number', required: true }, { name: 'inclusive', label: 'Prices include tax', type: 'boolean' },
      { name: 'serviceCategory', label: 'Service category', type: 'text' }, { name: 'effectiveFrom', label: 'Effective from', type: 'date' }, { name: 'effectiveTo', label: 'Effective to', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['draft', 'pending_review', 'active', 'retired'] },
    ],
  },

  // ───────── Growth ─────────
  {
    slug: 'promo-codes', api: 'promo-codes', label: 'Promo codes', singular: 'Promo code', group: 'Growth', icon: 'TicketPercent',
    description: 'Discount and bonus codes with limits and schedules.', titleKey: 'code',
    columns: [
      { key: 'code', label: 'Code', type: 'mono' }, { key: 'description', label: 'Description' }, { key: 'discountType', label: 'Type', type: 'status' },
      { key: 'value', label: 'Value', type: 'number', align: 'right' }, { key: 'usedCount', label: 'Used', type: 'number', align: 'right' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'endsAt', label: 'Ends', type: 'date' },
    ],
    filters: [{ key: 'status', label: 'Status', options: ['draft', 'scheduled', 'active', 'paused', 'expired', 'exhausted', 'revoked'] }],
    fields: [
      { name: 'code', label: 'Code', type: 'text', required: true, placeholder: 'WELCOME20' }, { name: 'description', label: 'Description', type: 'text' },
      { name: 'discountType', label: 'Discount type', type: 'select', options: ['percent', 'fixed'], required: true },
      { name: 'value', label: 'Value', type: 'number', required: true, help: 'Percent (0–100), or amount in paise for fixed' },
      { name: 'maxDiscountMinor', label: 'Max discount (₹)', type: 'money' }, { name: 'minOrderMinor', label: 'Minimum order (₹)', type: 'money' },
      { name: 'appliesTo', label: 'Applies to', type: 'tags', placeholder: 'wallet_recharge' }, { name: 'newCustomersOnly', label: 'New customers only', type: 'boolean' },
      { name: 'startsAt', label: 'Starts', type: 'datetime' }, { name: 'endsAt', label: 'Ends', type: 'datetime' },
      { name: 'totalLimit', label: 'Total redemptions', type: 'number' }, { name: 'perCustomerLimit', label: 'Per customer', type: 'number' },
      { name: 'fundedBy', label: 'Funded by', type: 'select', options: ['platform', 'tenant', 'shared'] },
      { name: 'status', label: 'Status', type: 'select', options: ['draft', 'scheduled', 'active', 'paused', 'expired', 'exhausted', 'revoked'] },
    ],
  },
  {
    slug: 'campaigns', api: 'campaigns', label: 'Campaigns', singular: 'Campaign', group: 'Growth', icon: 'Megaphone',
    description: 'Marketing campaigns across channels with budgets.', titleKey: 'name',
    columns: [
      { key: 'name', label: 'Campaign', type: 'strong' }, { key: 'objective', label: 'Objective', type: 'status' }, { key: 'channels', label: 'Channels', type: 'tags' },
      { key: 'budgetMinor', label: 'Budget', type: 'money', align: 'right' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'startsAt', label: 'Starts', type: 'date' },
    ],
    filters: [{ key: 'status', label: 'Status', options: ['draft', 'scheduled', 'active', 'paused', 'ended'] }],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, wide: true },
      { name: 'objective', label: 'Objective', type: 'select', options: ['welcome', 'first_consultation', 'festival', 'recharge', 'win_back', 'referral', 'astrologer_promotion', 'other'] },
      { name: 'channels', label: 'Channels', type: 'tags', placeholder: 'email, push, sms' }, { name: 'audience', label: 'Audience', type: 'text', wide: true },
      { name: 'promoCode', label: 'Promo code', type: 'text' }, { name: 'budgetMinor', label: 'Budget (₹)', type: 'money' },
      { name: 'startsAt', label: 'Starts', type: 'datetime' }, { name: 'endsAt', label: 'Ends', type: 'datetime' },
      { name: 'status', label: 'Status', type: 'select', options: ['draft', 'scheduled', 'active', 'paused', 'ended'] },
    ],
  },
  {
    slug: 'cancellation-policies', api: 'cancellation-policies', label: 'Cancellation policies', singular: 'Cancellation policy', group: 'Growth', icon: 'CalendarX',
    description: 'What is kept when a customer cancels. A new booking gets the active policy of that day; earlier bookings keep theirs. The active tax rule is added to the fee.', titleKey: 'name',
    columns: [
      { key: 'name', label: 'Policy', type: 'strong' }, { key: 'appliesTo', label: 'Applies to', type: 'tags' }, { key: 'freeCancellationMinutes', label: 'Free window (min)', type: 'number' },
      { key: 'feeType', label: 'Fee', type: 'status' }, { key: 'astrologerNoShowRemedy', label: 'No-show remedy', type: 'status' }, { key: 'status', label: 'Status', type: 'status' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, wide: true }, { name: 'description', label: 'Description', type: 'textarea', wide: true },
      { name: 'appliesTo', label: 'Applies to', type: 'tags', placeholder: 'chat, audio, video, scheduled' }, { name: 'freeCancellationMinutes', label: 'Free cancellation (minutes before)', type: 'number', help: 'Scheduled sessions: free until this long before the start. 0 = until the start. Sessions started at once have no free time.' },
      { name: 'feeType', label: 'Fee type', type: 'select', options: ['none', 'percent', 'fixed'] }, { name: 'feeValue', label: 'Fee value', type: 'number', help: 'Percent of the amount paid, or rupees for a fixed fee.' },
      { name: 'astrologerNoShowRemedy', label: 'Astrologer no-show', type: 'select', options: ['full_refund', 'wallet_credit', 'reschedule'] },
      { name: 'refundDestination', label: 'Refund to', type: 'select', options: ['wallet', 'original_method'] }, { name: 'effectiveFrom', label: 'Effective from', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['draft', 'active', 'retired'] },
    ],
  },
  {
    slug: 'loyalty-tiers', api: 'loyalty-tiers', label: 'Loyalty tiers', singular: 'Loyalty tier', group: 'Growth', icon: 'Crown',
    description: 'Points thresholds and benefits per tier.', titleKey: 'name',
    columns: [
      { key: 'order', label: '#', type: 'number' }, { key: 'name', label: 'Tier', type: 'strong' }, { key: 'minPoints', label: 'Min points', type: 'number', align: 'right' },
      { key: 'earnRatePerHundredMinor', label: 'Points / ₹1', type: 'number', align: 'right' }, { key: 'benefits', label: 'Benefits', type: 'tags' }, { key: 'status', label: 'Status', type: 'status' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'order', label: 'Order', type: 'number' }, { name: 'minPoints', label: 'Minimum points', type: 'number' },
      { name: 'earnRatePerHundredMinor', label: 'Points per ₹1', type: 'number' }, { name: 'benefits', label: 'Benefits', type: 'tags', wide: true },
      { name: 'status', label: 'Status', type: 'select', options: ['active', 'inactive'] },
    ],
  },
  {
    slug: 'services', api: 'services', label: 'Services & pricing', singular: 'Service', group: 'Growth', icon: 'ShoppingBag',
    description: 'Astrology services catalogue and prices.', titleKey: 'name',
    columns: [
      { key: 'code', label: 'Code', type: 'mono' }, { key: 'name', label: 'Service', type: 'strong' }, { key: 'category', label: 'Category', type: 'status' },
      { key: 'priceMinor', label: 'Price', type: 'money', align: 'right' }, { key: 'durationMinutes', label: 'Minutes', type: 'number' }, { key: 'status', label: 'Status', type: 'status' },
    ],
    fields: [
      { name: 'code', label: 'Code', type: 'text', required: true }, { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'description', label: 'Description', type: 'textarea', wide: true }, { name: 'category', label: 'Category', type: 'select', options: ['consultation', 'report', 'kundli', 'matching', 'remedy', 'other'] },
      { name: 'priceMinor', label: 'Price (₹)', type: 'money', required: true }, { name: 'durationMinutes', label: 'Duration (minutes)', type: 'number' },
      { name: 'status', label: 'Status', type: 'select', options: ['draft', 'active', 'inactive'] },
    ],
  },

  // ───────── Content ─────────
  {
    slug: 'horoscopes', api: 'horoscopes', label: 'Horoscopes', singular: 'Horoscope', group: 'Content', icon: 'Sun',
    description: 'Daily, weekly, monthly and yearly predictions by sign.', titleKey: 'signCode',
    columns: [
      { key: 'date', label: 'Date' }, { key: 'signCode', label: 'Sign', type: 'strong' }, { key: 'period', label: 'Period', type: 'status' },
      { key: 'language', label: 'Lang' }, { key: 'ratings.overall', label: 'Overall', type: 'rating' }, { key: 'status', label: 'Status', type: 'status' },
    ],
    filters: [
      { key: 'status', label: 'Status', options: PUBLISH }, { key: 'period', label: 'Period', options: ['daily', 'weekly', 'monthly', 'yearly'] },
      { key: 'signCode', label: 'Sign', options: SIGNS }, { key: 'language', label: 'Language', options: LANGS },
    ],
    fields: [
      { name: 'signCode', label: 'Sign', type: 'select', options: SIGNS, required: true }, { name: 'period', label: 'Period', type: 'select', options: ['daily', 'weekly', 'monthly', 'yearly'] },
      { name: 'date', label: 'Date (period start)', type: 'date', required: true }, { name: 'language', label: 'Language', type: 'select', options: LANGS },
      { name: 'content.overall', label: 'Overall', type: 'textarea', wide: true }, { name: 'content.career', label: 'Career', type: 'textarea', wide: true },
      { name: 'content.finance', label: 'Finance', type: 'textarea', wide: true }, { name: 'content.relationships', label: 'Relationships', type: 'textarea', wide: true },
      { name: 'content.wellbeing', label: 'Wellbeing', type: 'textarea', wide: true },
      { name: 'ratings.overall', label: 'Overall rating (1–5)', type: 'number' }, { name: 'ratings.career', label: 'Career rating', type: 'number' },
      { name: 'ratings.finance', label: 'Finance rating', type: 'number' }, { name: 'ratings.relationships', label: 'Relationships rating', type: 'number' },
      { name: 'luckyColor', label: 'Lucky colour', type: 'text' }, { name: 'luckyNumber', label: 'Lucky number', type: 'number' },
      { name: 'status', label: 'Status', type: 'select', options: PUBLISH },
    ],
  },
  {
    slug: 'banners', api: 'banners', label: 'Banners', singular: 'Banner', group: 'Content', icon: 'Image',
    description: 'Home page hero and promotional strips.', titleKey: 'title',
    columns: [
      { key: 'order', label: '#', type: 'number' }, { key: 'title', label: 'Title', type: 'strong' }, { key: 'placement', label: 'Placement', type: 'status' },
      { key: 'ctaLabel', label: 'CTA' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'endsAt', label: 'Ends', type: 'date' },
    ],
    filters: [{ key: 'status', label: 'Status', options: PUBLISH }, { key: 'placement', label: 'Placement', options: ['home_hero', 'home_strip', 'wallet', 'astrologers'] }],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, wide: true }, { name: 'subtitle', label: 'Subtitle', type: 'textarea', wide: true },
      { name: 'ctaLabel', label: 'Button label', type: 'text' }, { name: 'ctaUrl', label: 'Button link', type: 'text', placeholder: '/astrologers' },
      { name: 'imageUrl', label: 'Image URL', type: 'text', wide: true }, { name: 'placement', label: 'Placement', type: 'select', options: ['home_hero', 'home_strip', 'wallet', 'astrologers'] },
      { name: 'order', label: 'Order', type: 'number' }, { name: 'language', label: 'Language', type: 'select', options: LANGS },
      { name: 'startsAt', label: 'Starts', type: 'datetime' }, { name: 'endsAt', label: 'Ends', type: 'datetime' }, { name: 'status', label: 'Status', type: 'select', options: PUBLISH },
    ],
  },
  {
    slug: 'pages', api: 'pages', label: 'CMS pages', singular: 'Page', group: 'Content', icon: 'FileText',
    description: 'Legal and informational pages.', titleKey: 'title',
    columns: [{ key: 'title', label: 'Title', type: 'strong' }, { key: 'slug', label: 'Slug', type: 'mono' }, { key: 'language', label: 'Lang' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'updatedAt', label: 'Updated', type: 'date' }],
    filters: [{ key: 'status', label: 'Status', options: PUBLISH }],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'text', required: true },
      { name: 'language', label: 'Language', type: 'select', options: LANGS }, { name: 'status', label: 'Status', type: 'select', options: PUBLISH },
      { name: 'body', label: 'Body', type: 'textarea', wide: true }, { name: 'seoTitle', label: 'SEO title', type: 'text', wide: true }, { name: 'seoDescription', label: 'SEO description', type: 'textarea', wide: true },
    ],
  },
  {
    slug: 'faqs', api: 'faqs', label: 'FAQs', singular: 'FAQ', group: 'Content', icon: 'CircleHelp',
    description: 'Help centre questions and answers.', titleKey: 'question',
    columns: [{ key: 'order', label: '#', type: 'number' }, { key: 'question', label: 'Question', type: 'strong' }, { key: 'category', label: 'Category' }, { key: 'language', label: 'Lang' }, { key: 'status', label: 'Status', type: 'status' }],
    filters: [{ key: 'status', label: 'Status', options: PUBLISH }],
    fields: [
      { name: 'question', label: 'Question', type: 'text', required: true, wide: true }, { name: 'answer', label: 'Answer', type: 'textarea', required: true, wide: true },
      { name: 'category', label: 'Category', type: 'text' }, { name: 'order', label: 'Order', type: 'number' }, { name: 'language', label: 'Language', type: 'select', options: LANGS },
      { name: 'status', label: 'Status', type: 'select', options: PUBLISH },
    ],
  },
  {
    slug: 'notification-templates', api: 'notification-templates', label: 'Notification templates', singular: 'Template', group: 'Content', icon: 'BellRing',
    description: 'Email, SMS, WhatsApp and push templates with {{variables}}.', titleKey: 'name',
    columns: [{ key: 'code', label: 'Code', type: 'mono' }, { key: 'name', label: 'Name', type: 'strong' }, { key: 'channel', label: 'Channel', type: 'status' }, { key: 'language', label: 'Lang' }, { key: 'version', label: 'v', type: 'number' }, { key: 'status', label: 'Status', type: 'status' }],
    filters: [{ key: 'channel', label: 'Channel', options: ['email', 'sms', 'whatsapp', 'push', 'in_app'] }, { key: 'status', label: 'Status', options: ['draft', 'pending_approval', 'active', 'retired'] }],
    fields: [
      { name: 'code', label: 'Code', type: 'text', required: true, placeholder: 'BOOKING_CONFIRMED' }, { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'channel', label: 'Channel', type: 'select', options: ['email', 'sms', 'whatsapp', 'push', 'in_app'], required: true }, { name: 'language', label: 'Language', type: 'select', options: LANGS },
      { name: 'subject', label: 'Subject (email)', type: 'text', wide: true }, { name: 'body', label: 'Body', type: 'textarea', required: true, wide: true, help: 'Use {{name}}, {{amount}}, {{time}} …' },
      { name: 'version', label: 'Version', type: 'number' }, { name: 'status', label: 'Status', type: 'select', options: ['draft', 'pending_approval', 'active', 'retired'] },
    ],
  },

  // ───────── Access ─────────
  {
    slug: 'staff', api: 'users', listApi: 'user-directory', label: 'User Management', singular: 'User', group: 'Access', icon: 'UserCog',
    description: 'Accounts and astrologers, by role. An astrologer without a sign-in account shows “No account”.', titleKey: 'name', 
    searchPlaceholder: 'Search name, email, mobile, astrologer…',
    columns: [{ key: 'name', label: 'Name', type: 'person' }, { key: 'email', label: 'Email' }, { key: 'userType', label: 'Role', type: 'account' },
      { key: 'astrologer.displayName', label: 'Astrologer profile', showWhen: ASTROLOGER_ONLY }, { key: 'astrologer.specializations', label: 'Specializations', type: 'tags', showWhen: ASTROLOGER_ONLY }, { key: 'astrologer.status', label: 'Profile status', type: 'status', showWhen: ASTROLOGER_ONLY },
      { key: 'status', label: 'Account', type: 'status' }, { key: 'lastLoginAt', label: 'Last login', type: 'datetime' }],
    filters: [{ key: 'userType', label: 'Role', options: ['tenant_staff', 'tenant_admin', 'super_admin', 'astrologer', 'customer'], roles: true }, { key: 'status', label: 'Account', options: [...USER_STATUS, 'no_account'] }],
    fields: [
      { name: 'userType', label: 'Role', type: 'select', options: ['tenant_staff', 'tenant_admin', 'astrologer', 'super_admin'], required: true, rolesField: 'roleIds' },
      { name: 'name', label: 'Full name', type: 'text', required: true }, { name: 'email', label: 'Email', type: 'email', required: true, privateWhen: ASTROLOGER_CONTACT },
      { name: 'mobile', label: 'Mobile', type: 'text', required: true, placeholder: '+91…', privateWhen: ASTROLOGER_CONTACT },
      { name: 'roleIds', label: 'Roles', type: 'refs', lookup: 'roles', wide: true, fixedWhen: { field: 'userType', equals: 'astrologer', code: 'ASTROLOGER' }, defaultBy: { field: 'userType', codes: ACCOUNT_ROLES } },
      { name: 'password', label: 'Password', type: 'password', help: 'At least 10 characters. Leave blank to keep the current password.' },
      { name: 'status', label: 'Account status', type: 'select', options: USER_STATUS },
    ],
  },
  {
    slug: 'roles', api: 'roles', label: 'Roles & permissions', singular: 'Role', group: 'Access', icon: 'ShieldCheck',
    description: 'Built-in and custom roles. Each role sets Show, Read, Write and Delete for every menu.', titleKey: 'name', searchPlaceholder: 'Search role name or code',
    columns: [
      { key: 'name', label: 'Role', type: 'strong' }, { key: 'code', label: 'Code', type: 'mono' }, { key: 'app', label: 'Applies to', type: 'status' },
      { key: 'isSystem', label: 'Built-in', type: 'boolean' }, { key: 'description', label: 'Description' }, { key: 'updatedAt', label: 'Updated', type: 'date' },
    ],
    filters: [{ key: 'app', label: 'Applies to', options: ['admin', 'app'] }, { key: 'isSystem', label: 'Built-in', options: ['true', 'false'] }],
    fields: [
      { name: 'code', label: 'Code', type: 'text', required: true, createOnly: true }, { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'description', label: 'Description', type: 'text', wide: true },
      { name: 'permissionCodes', label: 'Permission codes', type: 'tags', wide: true, placeholder: 'ASTROLOGER.VIEW, CONSULTATION.EDIT' },
    ],
  },
  {
    slug: 'audit-logs', api: 'audit-logs', label: 'Audit logs', singular: 'Audit entry', group: 'Access', icon: 'History', canCreate: false, canEdit: false,
    description: 'Who created, updated or deleted what, in the portal and the mobile app.', titleKey: 'action', searchPlaceholder: 'Search action or resource',
    columns: [{ key: 'createdAt', label: 'Time', type: 'datetime' }, { key: 'actorId', label: 'Actor', type: 'ref', refLabel: 'name' }, { key: 'action', label: 'Action', type: 'mono' }, { key: 'resourceType', label: 'Resource' }, { key: 'resourceId', label: 'Record', type: 'mono' }, { key: 'changes', label: 'Fields', type: 'tags' }],
  },

  // ───────── Platform (Super Admin) ─────────
  {
    slug: 'tenants', api: 'tenants', label: 'Tenants', singular: 'Tenant', group: 'Platform', icon: 'Building2', superAdminOnly: true, canDelete: false,
    description: 'Astrology businesses on the platform.', titleKey: 'name',
    columns: [{ key: 'name', label: 'Business', type: 'strong' }, { key: 'slug', label: 'Slug', type: 'mono' }, { key: 'domains', label: 'Domains', type: 'tags' }, { key: 'defaults.currency', label: 'Currency' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'createdAt', label: 'Created', type: 'date' }],
    filters: [{ key: 'status', label: 'Status', options: ['trial', 'active', 'suspended', 'closed'] }],
    fields: [
      { name: 'name', label: 'Business name', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'text', required: true, createOnly: true },
      { name: 'status', label: 'Status', type: 'select', options: ['trial', 'active', 'suspended', 'closed'] }, { name: 'domains', label: 'Custom domains', type: 'tags' },
      { name: 'defaults.countryCode', label: 'Default country', type: 'text' }, { name: 'defaults.language', label: 'Default language', type: 'select', options: LANGS },
      { name: 'defaults.currency', label: 'Default currency', type: 'text' }, { name: 'defaults.timeZone', label: 'Time zone', type: 'text' },
      { name: 'supportedLanguages', label: 'Languages', type: 'tags' }, { name: 'branding.primaryColor', label: 'Primary colour', type: 'text' }, { name: 'branding.logoUrl', label: 'Logo URL', type: 'text', wide: true },
    ],
  },
  {
    slug: 'subscription-plans', api: 'subscription-plans', label: 'Subscription plans', singular: 'Plan', group: 'Platform', icon: 'Layers', superAdminOnly: true,
    description: 'SaaS plans that tenants subscribe to.', titleKey: 'name',
    columns: [{ key: 'name', label: 'Plan', type: 'strong' }, { key: 'code', label: 'Code', type: 'mono' }, { key: 'priceMinor', label: 'Price', type: 'money', align: 'right' }, { key: 'interval', label: 'Billing' }, { key: 'limits.astrologers', label: 'Astrologers', type: 'number', align: 'right' }, { key: 'features', label: 'Features', type: 'tags' }, { key: 'status', label: 'Status', type: 'status' }],
    fields: [
      { name: 'code', label: 'Code', type: 'text', required: true }, { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'description', label: 'Description', type: 'text', wide: true },
      { name: 'priceMinor', label: 'Price (₹)', type: 'money', required: true }, { name: 'interval', label: 'Billing interval', type: 'select', options: ['monthly', 'annual'] },
      { name: 'trialDays', label: 'Trial days', type: 'number' }, { name: 'features', label: 'Features', type: 'tags', wide: true },
      { name: 'limits.astrologers', label: 'Astrologer limit', type: 'number' }, { name: 'limits.staffUsers', label: 'Staff limit', type: 'number' }, { name: 'limits.storageGb', label: 'Storage (GB)', type: 'number' },
      { name: 'status', label: 'Status', type: 'select', options: ['draft', 'active', 'retired'] },
    ],
  },
  {
    slug: 'feature-flags', api: 'feature-flags', label: 'Feature flags', singular: 'Feature flag', group: 'Platform', icon: 'ToggleRight', superAdminOnly: true,
    description: 'Enable features by plan and country.', titleKey: 'name',
    columns: [{ key: 'key', label: 'Key', type: 'mono' }, { key: 'name', label: 'Feature', type: 'strong' }, { key: 'enabled', label: 'Enabled', type: 'boolean' }, { key: 'plans', label: 'Plans', type: 'tags' }],
    fields: [
      { name: 'key', label: 'Key', type: 'text', required: true, createOnly: true }, { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'description', label: 'Description', type: 'text', wide: true }, { name: 'enabled', label: 'Enabled', type: 'boolean' },
      { name: 'plans', label: 'Plans', type: 'tags' }, { name: 'countries', label: 'Countries', type: 'tags' },
    ],
  },
  {
    slug: 'countries', api: 'countries', label: 'Countries', singular: 'Country', group: 'Platform', icon: 'Globe', superAdminOnly: true,
    description: 'Markets, launch status and regional defaults.', titleKey: 'name',
    columns: [{ key: 'name', label: 'Country', type: 'strong' }, { key: 'isoCode', label: 'ISO', type: 'mono' }, { key: 'regionCode', label: 'Region' }, { key: 'currencyCode', label: 'Currency' }, { key: 'languages', label: 'Languages', type: 'tags' }, { key: 'launchStatus', label: 'Launch', type: 'status' }],
    filters: [{ key: 'launchStatus', label: 'Launch', options: ['planned', 'configuring', 'live', 'paused'] }],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'isoCode', label: 'ISO code', type: 'text', required: true, placeholder: 'IN' },
      { name: 'regionCode', label: 'Region code', type: 'text' }, { name: 'callingCode', label: 'Calling code', type: 'text', placeholder: '+91' },
      { name: 'currencyCode', label: 'Currency', type: 'text', placeholder: 'INR' }, { name: 'languages', label: 'Languages', type: 'tags' }, { name: 'timeZones', label: 'Time zones', type: 'tags', wide: true },
      { name: 'launchStatus', label: 'Launch status', type: 'select', options: ['planned', 'configuring', 'live', 'paused'] }, { name: 'status', label: 'Status', type: 'select', options: ['draft', 'active', 'inactive'] },
    ],
  },
  {
    slug: 'regions', api: 'regions', label: 'Regions', singular: 'Region', group: 'Platform', icon: 'Map', superAdminOnly: true, description: 'Geographic regions.', titleKey: 'name',
    columns: [{ key: 'name', label: 'Region', type: 'strong' }, { key: 'code', label: 'Code', type: 'mono' }, { key: 'status', label: 'Status', type: 'status' }],
    fields: [{ name: 'code', label: 'Code', type: 'text', required: true }, { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'status', label: 'Status', type: 'select', options: ['draft', 'active', 'inactive'] }],
  },
  {
    slug: 'currencies', api: 'currencies', label: 'Currencies', singular: 'Currency', group: 'Platform', icon: 'Coins', superAdminOnly: true, description: 'Supported currencies.', titleKey: 'name',
    columns: [{ key: 'code', label: 'Code', type: 'mono' }, { key: 'name', label: 'Currency', type: 'strong' }, { key: 'symbol', label: 'Symbol' }, { key: 'decimals', label: 'Decimals', type: 'number' }, { key: 'status', label: 'Status', type: 'status' }],
    fields: [{ name: 'code', label: 'Code', type: 'text', required: true }, { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'symbol', label: 'Symbol', type: 'text' }, { name: 'decimals', label: 'Decimals', type: 'number' }, { name: 'status', label: 'Status', type: 'select', options: ['draft', 'active', 'inactive'] }],
  },
  {
    slug: 'languages', api: 'languages', label: 'Languages', singular: 'Language', group: 'Platform', icon: 'Languages', superAdminOnly: true, description: 'Languages for content and UI.', titleKey: 'name',
    columns: [{ key: 'code', label: 'Code', type: 'mono' }, { key: 'name', label: 'Language', type: 'strong' }, { key: 'nativeName', label: 'Native' }, { key: 'rtl', label: 'RTL', type: 'boolean' }, { key: 'status', label: 'Status', type: 'status' }],
    fields: [{ name: 'code', label: 'Code', type: 'text', required: true }, { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'nativeName', label: 'Native name', type: 'text' }, { name: 'rtl', label: 'Right-to-left', type: 'boolean' }, { name: 'status', label: 'Status', type: 'select', options: ['draft', 'active', 'inactive'] }],
  },
];

export const GROUP_ORDER = ['Operations', 'Finance', 'Growth', 'Content', 'Access', 'Platform'];
export const getResource = (slug: string) => RESOURCES.find((r) => r.slug === slug);

/** The query params of the role dropdown in User Management: an account type for its built-in role, or the code of another role. */
export const ROLE_PARAMS = ['userType', 'role'];
/** User Management with only the account types this person may see. */
export const withVisibleRoles = (r: ResourceConfig, sees: (userType: string) => boolean): ResourceConfig => (
  r.slug === 'staff' ? { ...r, filters: r.filters?.map((f) => (f.key === 'userType' ? { ...f, options: f.options.filter(sees) } : f)) } : r);
/** The same for the choices of the Account type field. */
export const withVisibleTypes = (fields: Field[] | undefined, sees: (userType: string) => boolean) =>
  fields?.map((f) => (f.name === 'userType' ? { ...f, options: f.options?.filter(sees) } : f));

/** The values a `defaultBy` field starts with while its other field has this value. */
export function defaultRefs(f: Field, options: { value: string; code?: string }[], by: unknown): string[] {
  const code = f.defaultBy?.codes[String(by)];
  return code ? options.filter((o) => o.code === code).map((o) => o.value) : [];
}

export interface RoleOption { value: string; label: string; code?: string; app?: string }
const BUILT_IN = Object.values(ACCOUNT_ROLES);
/** The role an account type gets by itself, whatever it is named. */
export const autoRoleCode = (userType: string) => (ACCOUNT_ROLES as Record<string, string>)[userType];
export const isMainRole = (code: string) => BUILT_IN.includes(code);
/** The account type a role is meant for. Undefined for the roles that an account type gets by itself: the type stands for them. */
export const typeForRole = (o: RoleOption) => (BUILT_IN.includes(o.code ?? '') ? undefined : o.app === 'app' ? 'customer' : 'tenant_staff');
/** Customers are added and opened in User Management, which needs the same permissions as their own list. */
export const newHref = (slug: string) => (slug === 'customers' ? '/admin/staff/new?type=customer' : `/admin/${slug}/new`);
export const recordHref = (slug: string, id: unknown) => `/admin/${slug === 'customers' ? 'staff' : slug}/${id}`;

/** A module's list. User Management opens with the given account type chosen. */
export function listHref(slug: string, userType?: unknown, flag?: 'saved' | 'deleted') {
  const q = new URLSearchParams({ ...(slug === 'staff' && userType ? { userType: String(userType) } : {}), ...(flag ? { [flag]: '1' } : {}) });
  return `/admin/${slug}${q.size ? `?${q}` : ''}`;
}

/** The astrologer form as part of an account form: saved with the account, and using its email and mobile. */
const ASTROLOGER_PROFILE: Field[] = getResource('astrologers')!.fields!.filter((f) => !['userId', 'email', 'phone'].includes(f.name))
  .map((f) => ({ ...f, name: `astrologer.${f.name}`, section: 'Astrologer profile', showWhen: ASTROLOGER_ONLY }));
const ACCOUNT_AND_PROFILE = [...getResource('staff')!.fields!, ...ASTROLOGER_PROFILE];

/** User Management also edits the astrologer profile, for people who may change astrologers. */
export const formFields = (r: ResourceConfig, canEditAstrologers: boolean): Field[] | undefined =>
  (r.slug === 'staff' && canEditAstrologers ? ACCOUNT_AND_PROFILE : r.fields);
/** The same form for an astrologer who has no account yet: an email is optional and creates the account. */
export const UNLINKED_ASTROLOGER_FIELDS: Field[] = ACCOUNT_AND_PROFILE.map((f) => {
  if (f.name === 'email') return { ...f, required: false, privateWhen: undefined, help: 'Add their email to create the account. They can then sign in with Google or an email code.' };
  if (f.name === 'mobile') return { ...f, required: false, privateWhen: undefined };
  if (f.name === 'userType') return { ...f, options: ['astrologer'] };
  if (f.name === 'password') return { ...f, help: 'Optional. At least 10 characters.' };
  return f;
});
export const isShown = (f: Pick<Field, 'showWhen'>, valueOf: (field: string) => unknown) => !f.showWhen || valueOf(f.showWhen.field) === f.showWhen.equals;
