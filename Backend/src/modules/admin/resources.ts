import { z } from "zod";
import type { CrudResource } from "../../shared/crud/crud.js";
import { AppError } from "../../shared/errors/AppError.js";
import {
  code,
  dateTime,
  isoDate,
  money,
  objectId,
  tags,
} from "../../shared/utils/zod.js";
import { TenantModel } from "../tenants/tenant.model.js";
import { RoleModel } from "../roles/role.model.js";
import {
  beforeCreateRole,
  beforeDeleteRole,
  beforeUpdateRole,
  roleCreateSchema,
  roleScope,
  roleUpdateSchema,
  visibleRoles,
} from "../roles/role.admin.js";
import { UserModel, USER_TYPES } from "../users/user.model.js";
import { visibleUserTypes } from "../users/user.access.js";
import { accountSearch } from "../users/contact-privacy.js";
import {
  assertNoAstrologerHistory,
  syncProfileContact,
} from "./astrologer-contact.js";
import {
  beforeCreateNewUser,
  beforeEditUser,
  removeUser,
} from "../users/user.admin.js";
import { clearAccessCache } from "../auth/access.service.js";
import {
  CountryModel,
  CurrencyModel,
  LanguageModel,
  RegionModel,
} from "../geography/geography.models.js";
import {
  FeatureFlagModel,
  SubscriptionPlanModel,
} from "../platform/platform.models.js";
import {
  AstrologerModel,
  AstrologyServiceModel,
  ReviewModel,
} from "../catalog/catalog.models.js";
import {
  ConsultationModel,
  CONSULTATION_STATUSES,
} from "../consultations/consultation.model.js";
import {
  PaymentProviderModel,
  PayoutModel,
  RefundModel,
  TaxRuleModel,
  TransactionModel,
  TRANSACTION_STATUSES,
  WalletAccountModel,
  WalletLedgerModel,
} from "../commerce/commerce.models.js";
import { checkProvider } from "../commerce/provider.service.js";
import { checkNewRefund, saveRefund } from "../commerce/refund.service.js";
import { credit, withTransaction } from "../commerce/wallet.service.js";
import {
  CampaignModel,
  CancellationPolicyModel,
  LoyaltyTierModel,
  PromoCodeModel,
} from "../growth/growth.models.js";
import {
  BannerModel,
  ContentPageModel,
  FaqModel,
  HoroscopeModel,
  NotificationTemplateModel,
} from "../content/content.models.js";
import { SupportTicketModel } from "../support/ticket.model.js";
import { AuditLogModel } from "../audit/audit.model.js";
import { periodFilter } from "../audit/audit.service.js";

const s = z.string().trim();
const opt = (t: z.ZodType) => t.optional();
const userRef = {
  path: "userId",
  select: "name photoUrl email mobile userCode userType",
};
const customerRef = {
  path: "customerId",
  select: "name photoUrl email mobile userCode userType",
};
const astrologerRef = {
  path: "astrologerId",
  select: "displayName photoUrl slug code",
};
const checkPercent = (d: Record<string, unknown>) => {
  if (d.discountType === "percent" && Number(d.value) > 100)
    throw AppError.badRequest("Validation failed", {
      value: ["Percent must be 0–100"],
    });
  return d;
};
const checkFee = (d: Record<string, unknown>) => {
  if (Number(d.feeValue) < 0)
    throw AppError.badRequest("Validation failed", {
      feeValue: ["Must be 0 or more"],
    });
  if (d.feeType === "percent" && Number(d.feeValue) > 100)
    throw AppError.badRequest("Validation failed", {
      feeValue: ["Percent must be 0–100"],
    });
  return d;
};
const PUBLISH = z.enum(["draft", "in_review", "published", "archived"]);

export const resources: CrudResource[] = [
  // ───────── Platform (Super Admin) ─────────
  {
    name: "tenants",
    model: TenantModel,
    scope: "platform",
    allowDelete: false,
    searchFields: ["name", "slug"],
    filterFields: ["status"],
    create: z.object({
      slug: s
        .toLowerCase()
        .regex(/^[a-z0-9-]{3,40}$/, "Lowercase letters, numbers and dashes"),
      name: s.min(2),
      status: opt(z.enum(["trial", "active", "suspended", "closed"])),
      domains: opt(tags),
      defaults: opt(
        z.object({
          countryCode: opt(s.length(2)),
          language: opt(s),
          currency: opt(s.length(3)),
          timeZone: opt(s),
        }),
      ),
      supportedLanguages: opt(tags),
      branding: opt(
        z.object({
          primaryColor: opt(s),
          accentColor: opt(s),
          logoUrl: opt(s),
        }),
      ),
    }),
  },
  {
    name: "subscription-plans",
    model: SubscriptionPlanModel,
    scope: "platform",
    searchFields: ["name", "code"],
    filterFields: ["status", "interval"],
    defaultSort: { priceMinor: 1 },
    create: z.object({
      code,
      name: s.min(2),
      description: opt(s),
      priceMinor: money,
      currency: opt(s.length(3)),
      interval: opt(z.enum(["monthly", "annual"])),
      trialDays: opt(z.number().int().min(0)),
      features: opt(tags),
      limits: opt(
        z.object({
          astrologers: opt(z.number().int().min(0)),
          staffUsers: opt(z.number().int().min(0)),
          storageGb: opt(z.number().min(0)),
        }),
      ),
      status: opt(z.enum(["draft", "active", "retired"])),
    }),
  },
  {
    name: "feature-flags",
    model: FeatureFlagModel,
    scope: "platform",
    searchFields: ["key", "name"],
    filterFields: ["enabled"],
    defaultSort: { key: 1 },
    create: z.object({
      key: code,
      name: s.min(2),
      description: opt(s),
      enabled: opt(z.boolean()),
      plans: opt(tags),
      countries: opt(tags),
    }),
  },
  {
    name: "regions",
    model: RegionModel,
    scope: "platform",
    searchFields: ["name", "code"],
    defaultSort: { name: 1 },
    create: z.object({
      code,
      name: s.min(2),
      status: opt(z.enum(["draft", "active", "inactive"])),
    }),
  },
  {
    name: "countries",
    model: CountryModel,
    scope: "platform",
    searchFields: ["name", "isoCode"],
    filterFields: ["status", "launchStatus", "regionCode"],
    defaultSort: { name: 1 },
    create: z.object({
      isoCode: s.length(2).toUpperCase(),
      name: s.min(2),
      regionCode: opt(s),
      callingCode: opt(s),
      currencyCode: opt(s.length(3)),
      languages: opt(tags),
      timeZones: opt(tags),
      launchStatus: opt(z.enum(["planned", "configuring", "live", "paused"])),
      status: opt(z.enum(["draft", "active", "inactive"])),
    }),
  },
  {
    name: "currencies",
    model: CurrencyModel,
    scope: "platform",
    searchFields: ["name", "code"],
    defaultSort: { code: 1 },
    create: z.object({
      code: s.length(3).toUpperCase(),
      name: s.min(2),
      symbol: opt(s),
      decimals: opt(z.number().int().min(0).max(4)),
      status: opt(z.enum(["draft", "active", "inactive"])),
    }),
  },
  {
    name: "languages",
    model: LanguageModel,
    scope: "platform",
    searchFields: ["name", "code"],
    defaultSort: { name: 1 },
    create: z.object({
      code: s.min(2).max(8).toLowerCase(),
      name: s.min(2),
      nativeName: opt(s),
      rtl: opt(z.boolean()),
      status: opt(z.enum(["draft", "active", "inactive"])),
    }),
  },

  // ───────── Access ─────────
  {
    name: "users",
    model: UserModel,
    scope: "tenant",
    searchCondition: accountSearch,
    remove: removeUser,
    visibleWhen: (req) => ({ userType: { $in: visibleUserTypes(req) } }),
    listFilter: () => ({ status: { $ne: "deleted" } }), // unless the Deleted filter is chosen
    searchFields: ["name", "email", "mobile", "userCode"],
    filterFields: ["userType", "status"],
    create: z.object({
      name: s.min(2),
      email: opt(z.email().toLowerCase()),
      mobile: opt(s.regex(/^\+[1-9]\d{7,14}$/, "Use +countrycode format")),
      password: opt(s.min(10, "At least 10 characters")),
      userType: opt(z.enum(USER_TYPES)),
      roleIds: opt(z.array(objectId)),
      status: opt(z.enum(["active", "pending", "suspended", "deleted"])),
    }),
    beforeCreate: beforeCreateNewUser,
    beforeUpdate: beforeEditUser,
    afterUpdate: async () => clearAccessCache(),
  },
  {
    name: "roles",
    model: RoleModel,
    scope: "tenant",
    searchFields: ["name", "code"],
    filterFields: ["app", "isSystem"],
    defaultSort: { isSystem: -1, name: 1 },
    create: roleCreateSchema,
    update: roleUpdateSchema,
    readScope: roleScope,
    visibleWhen: visibleRoles,
    beforeCreate: beforeCreateRole,
    beforeUpdate: beforeUpdateRole,
    beforeDelete: beforeDeleteRole,
    afterUpdate: async () => clearAccessCache(),
  },
  {
    name: "audit-logs",
    model: AuditLogModel,
    scope: "tenant",
    readOnly: true,
    searchFields: [
      "action",
      "actorName",
      "resourceType",
      "resourceId",
      "resourceLabel",
    ],
    filterFields: [
      "resourceType",
      "actorType",
      "group",
      "module",
      "crud",
      "source",
      "platform",
      "outcome",
    ],
    listFilter: periodFilter,
    create: z.object({}),
    populate: [
      { path: "actorId", select: "name photoUrl email userCode userType" },
    ],
  },

  // ───────── Business ─────────
  {
    name: "astrologers",
    model: AstrologerModel,
    scope: "tenant",
    autoCode: { field: "code", prefix: "AST" },
    superAdminFields: ["phone", "email"],
    beforeCreate: syncProfileContact,
    beforeUpdate: syncProfileContact,
    beforeDelete: assertNoAstrologerHistory,
    populate: [{ path: "userId", select: "name photoUrl userCode" }], // not the account's email or mobile: those need access to User Management
    searchFields: [
      "displayName",
      "code",
      "city",
      "specializations",
      "languages",
    ],
    filterFields: ["status", "kycStatus", "isOnline", "featured"],
    create: z.object({
      displayName: s.min(2),
      slug: s
        .toLowerCase()
        .regex(/^[a-z0-9-]{3,60}$/, "Lowercase letters, numbers and dashes"),
      // null clears the field
      phone: opt(
        s.regex(/^\+[1-9]\d{7,14}$/, "Use +countrycode format").nullable(),
      ),
      email: opt(z.email().toLowerCase().nullable()),
      userId: opt(objectId.nullable()),
      photoUrl: opt(s),
      headline: opt(s.max(140)),
      bio: opt(s.max(4000)),
      gender: opt(z.enum(["male", "female", "other", "undisclosed"])),
      experienceYears: opt(z.number().int().min(0).max(80)),
      languages: opt(tags),
      specializations: opt(tags),
      city: opt(s),
      countryCode: opt(s.length(2)),
      rates: opt(
        z.object({ chat: opt(money), audio: opt(money), video: opt(money) }),
      ),
      currency: opt(s.length(3)),
      availability: opt(
        z.object({
          chat: opt(z.boolean()),
          audio: opt(z.boolean()),
          video: opt(z.boolean()),
        }),
      ),
      freeChat: opt(z.boolean()),
      featured: opt(z.boolean()),
      commissionPercent: opt(z.number().min(0).max(100)),
      status: opt(z.enum(["pending", "approved", "rejected", "suspended"])),
      kycStatus: opt(
        z.enum([
          "not_submitted",
          "submitted",
          "verified",
          "rejected",
          "expired",
        ]),
      ),
      kycNotes: opt(s),
    }),
  },
  {
    name: "services",
    model: AstrologyServiceModel,
    scope: "tenant",
    searchFields: ["name", "code"],
    filterFields: ["status", "category"],
    create: z.object({
      code,
      name: s.min(2),
      description: opt(s),
      category: opt(
        z.enum([
          "consultation",
          "report",
          "kundli",
          "matching",
          "remedy",
          "other",
        ]),
      ),
      priceMinor: money,
      currency: opt(s.length(3)),
      durationMinutes: opt(z.number().int().min(1)),
      status: opt(z.enum(["draft", "active", "inactive"])),
    }),
  },
  {
    name: "consultations",
    model: ConsultationModel,
    scope: "tenant",
    allowCreate: false,
    deletableWhen: {
      filter: {
        status: { $in: ["cancelled", "missed", "refunded"] },
        paymentStatus: { $in: ["unpaid", "refunded"] },
      },
      message:
        "Only cancelled or missed bookings without a payment, or with it fully refunded, can be deleted.",
    },
    searchFields: ["code", "notes"],
    filterFields: [
      "status",
      "type",
      "mode",
      "paymentStatus",
      "astrologerId",
      "customerId",
    ],
    populate: [customerRef, astrologerRef],
    create: z.object({}),
    update: z.object({
      status: opt(z.enum(CONSULTATION_STATUSES)),
      notes: opt(s),
      cancellationReason: opt(s),
      scheduledAt: opt(dateTime),
    }),
    afterUpdate: async (prev, next) => {
      if (prev?.status !== "completed" && next.status === "completed") {
        await AstrologerModel.updateOne(
          { _id: next.astrologerId },
          { $inc: { consultationCount: 1 } },
        );
      }
    },
  },
  {
    name: "reviews",
    model: ReviewModel,
    scope: "tenant",
    allowCreate: false,
    searchFields: ["comment", "customerName"],
    filterFields: ["status", "astrologerId", "rating"],
    populate: [astrologerRef, { path: "customerId", select: "photoUrl" }],
    create: z.object({}),
    update: z.object({
      status: opt(z.enum(["published", "hidden", "flagged"])),
    }),
  },

  // ───────── Finance ─────────
  {
    name: "transactions",
    model: TransactionModel,
    scope: "tenant",
    allowCreate: false,
    deletableWhen: {
      filter: { status: { $in: ["failed", "cancelled"] } },
      message:
        "Only failed or cancelled transactions can be deleted. The others are payment records.",
    },
    searchFields: ["code", "providerRef", "promoCode"],
    filterFields: ["status", "type", "provider", "userId"],
    populate: [userRef, astrologerRef],
    create: z.object({}),
    update: z.object({
      status: opt(z.enum(TRANSACTION_STATUSES)),
      failureReason: opt(s),
    }),
  },
  {
    name: "wallets",
    model: WalletAccountModel,
    scope: "tenant",
    readOnly: true,
    filterFields: ["status", "userId"],
    defaultSort: { updatedAt: -1 },
    populate: [userRef],
    create: z.object({}),
  },
  {
    name: "wallet-ledger",
    model: WalletLedgerModel,
    scope: "tenant",
    readOnly: true,
    searchFields: ["description", "referenceId"],
    filterFields: ["direction", "category", "balanceType", "userId"],
    populate: [userRef],
    create: z.object({}),
  },
  {
    name: "refunds",
    model: RefundModel,
    scope: "tenant",
    autoCode: { field: "code", prefix: "RFD" },
    deletableWhen: {
      filter: { status: { $in: ["requested", "under_review", "rejected"] } },
      message: "This refund was approved or paid, so its record must be kept.",
    },
    searchFields: ["code", "notes"],
    filterFields: ["status", "reason", "destination"],
    populate: [userRef],
    create: z.object({
      userId: objectId,
      transactionId: opt(objectId),
      transactionCode: opt(s),
      consultationId: opt(objectId),
      amountMinor: money.min(1),
      reason: opt(
        z.enum([
          "astrologer_unavailable",
          "astrologer_no_show",
          "technical_failure",
          "duplicate_payment",
          "incorrect_charge",
          "service_not_delivered",
          "complaint_upheld",
          "other",
        ]),
      ),
      destination: opt(z.enum(["wallet", "original_method"])),
      notes: opt(s),
    }),
    update: z.object({
      status: opt(
        z.enum([
          "requested",
          "under_review",
          "approved",
          "rejected",
          "processing",
          "completed",
          "failed",
        ]),
      ),
      notes: opt(s),
    }),
    beforeCreate: checkNewRefund,
    beforeUpdate: saveRefund,
    afterUpdate: async (prev, next, req) => {
      // Completing a wallet refund credits the customer once (idempotent by refund id).
      if (
        prev?.status !== "completed" &&
        next.status === "completed" &&
        next.destination === "wallet"
      ) {
        await withTransaction((session) =>
          credit({
            tenantId: req.tenant!.id,
            userId: next.userId,
            amountMinor: next.amountMinor,
            category: "refund",
            session,
            reference: { type: "refund", id: String(next._id) },
            description: `Refund ${next.code}`,
            idempotencyKey: `refund:${next._id}`,
          }),
        );
        if (next.transactionId)
          await TransactionModel.updateOne(
            { _id: next.transactionId },
            { $set: { status: "refunded" } },
          );
      }
    },
  },
  {
    name: "payouts",
    model: PayoutModel,
    scope: "tenant",
    autoCode: { field: "code", prefix: "PAY" },
    deletableWhen: {
      filter: { status: { $in: ["pending", "on_hold"] } },
      message:
        "Only pending or on-hold payouts can be deleted. This one is a payment record.",
    },
    searchFields: ["code", "reference"],
    filterFields: ["status", "astrologerId"],
    populate: [astrologerRef],
    create: z.object({
      astrologerId: objectId,
      periodFrom: opt(isoDate),
      periodTo: opt(isoDate),
      grossMinor: money,
      commissionMinor: opt(money),
      taxWithheldMinor: opt(money),
      currency: opt(s.length(3)),
      reference: opt(s),
      status: opt(
        z.enum([
          "pending",
          "approved",
          "processing",
          "paid",
          "failed",
          "on_hold",
        ]),
      ),
    }),
    beforeCreate: (d) => ({
      ...d,
      netMinor:
        Number(d.grossMinor ?? 0) -
        Number(d.commissionMinor ?? 0) -
        Number(d.taxWithheldMinor ?? 0),
    }),
  },
  {
    name: "payment-providers",
    model: PaymentProviderModel,
    scope: "tenant",
    searchFields: ["name"],
    filterFields: ["status", "provider", "environment"],
    defaultSort: { priority: 1 },
    beforeCreate: checkProvider,
    beforeUpdate: checkProvider,
    create: z.object({
      name: s.min(2),
      provider: z.enum(["razorpay", "cashfree", "stripe", "paypal", "other"]),
      environment: opt(z.enum(["sandbox", "production"])),
      countries: opt(tags),
      currencies: opt(tags),
      methods: opt(tags),
      priority: opt(z.number().int().min(1)),
      merchantId: opt(s),
      secretRef: opt(
        s.regex(
          /^projects\/.+\/secrets\/.+/,
          "Use a Secret Manager path: projects/<p>/secrets/<name>",
        ),
      ),
      supportsRefunds: opt(z.boolean()),
      supportsRecurring: opt(z.boolean()),
      status: opt(z.enum(["draft", "active", "paused", "disabled"])),
    }),
  },
  {
    name: "tax-rules",
    model: TaxRuleModel,
    scope: "tenant",
    searchFields: ["name", "countryCode", "jurisdiction"],
    filterFields: ["status", "countryCode", "taxType"],
    create: z.object({
      name: s.min(2),
      countryCode: s.length(2).toUpperCase(),
      jurisdiction: opt(s),
      taxType: opt(z.enum(["GST", "VAT", "SALES_TAX", "WITHHOLDING", "OTHER"])),
      ratePercent: z.number().min(0).max(100),
      inclusive: opt(z.boolean()),
      serviceCategory: opt(s),
      effectiveFrom: opt(isoDate),
      effectiveTo: opt(isoDate),
      status: opt(z.enum(["draft", "pending_review", "active", "retired"])),
    }),
  },

  // ───────── Growth ─────────
  {
    name: "promo-codes",
    model: PromoCodeModel,
    scope: "tenant",
    searchFields: ["code", "description"],
    filterFields: ["status", "discountType"],
    create: z.object({
      code: s.toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/),
      description: opt(s),
      discountType: z.enum(["percent", "fixed"]),
      value: z.number().min(0),
      maxDiscountMinor: opt(money),
      minOrderMinor: opt(money),
      appliesTo: opt(tags),
      newCustomersOnly: opt(z.boolean()),
      startsAt: opt(dateTime),
      endsAt: opt(dateTime),
      totalLimit: opt(z.number().int().min(1)),
      perCustomerLimit: opt(z.number().int().min(1)),
      fundedBy: opt(z.enum(["platform", "tenant", "shared"])),
      status: opt(
        z.enum([
          "draft",
          "scheduled",
          "active",
          "paused",
          "expired",
          "exhausted",
          "revoked",
        ]),
      ),
    }),
    beforeCreate: (d) => checkPercent(d),
    beforeUpdate: (d) => checkPercent(d),
  },
  {
    name: "campaigns",
    model: CampaignModel,
    scope: "tenant",
    searchFields: ["name", "audience"],
    filterFields: ["status", "objective"],
    create: z.object({
      name: s.min(2),
      objective: opt(
        z.enum([
          "welcome",
          "first_consultation",
          "festival",
          "recharge",
          "win_back",
          "referral",
          "astrologer_promotion",
          "other",
        ]),
      ),
      channels: opt(tags),
      audience: opt(s),
      promoCode: opt(s),
      startsAt: opt(dateTime),
      endsAt: opt(dateTime),
      budgetMinor: opt(money),
      status: opt(z.enum(["draft", "scheduled", "active", "paused", "ended"])),
    }),
  },
  {
    name: "cancellation-policies",
    model: CancellationPolicyModel,
    scope: "tenant",
    searchFields: ["name"],
    filterFields: ["status"],
    beforeCreate: checkFee,
    beforeUpdate: checkFee,
    create: z.object({
      name: s.min(2),
      description: opt(s),
      appliesTo: opt(tags),
      freeCancellationMinutes: opt(z.number().int().min(0)),
      feeType: opt(z.enum(["none", "percent", "fixed"])),
      feeValue: opt(z.number().min(0)),
      astrologerNoShowRemedy: opt(
        z.enum(["full_refund", "wallet_credit", "reschedule"]),
      ),
      refundDestination: opt(z.enum(["wallet", "original_method"])),
      effectiveFrom: opt(isoDate),
      status: opt(z.enum(["draft", "active", "retired"])),
    }),
  },
  {
    name: "loyalty-tiers",
    model: LoyaltyTierModel,
    scope: "tenant",
    searchFields: ["name"],
    defaultSort: { order: 1 },
    create: z.object({
      name: s.min(2),
      order: opt(z.number().int().min(1)),
      minPoints: opt(z.number().int().min(0)),
      earnRatePerHundredMinor: opt(z.number().min(0)),
      benefits: opt(tags),
      status: opt(z.enum(["active", "inactive"])),
    }),
  },

  // ───────── Content ─────────
  {
    name: "horoscopes",
    model: HoroscopeModel,
    scope: "tenant",
    searchFields: ["signCode", "date"],
    filterFields: ["status", "period", "signCode", "language", "date"],
    defaultSort: { date: -1, signCode: 1 },
    create: z.object({
      signCode: s.toUpperCase(),
      period: opt(z.enum(["daily", "weekly", "monthly", "yearly"])),
      date: isoDate,
      language: opt(s),
      content: opt(
        z.object({
          overall: opt(s),
          career: opt(s),
          finance: opt(s),
          relationships: opt(s),
          wellbeing: opt(s),
        }),
      ),
      ratings: opt(
        z.object({
          overall: opt(z.number().min(1).max(5)),
          career: opt(z.number().min(1).max(5)),
          finance: opt(z.number().min(1).max(5)),
          relationships: opt(z.number().min(1).max(5)),
        }),
      ),
      luckyColor: opt(s),
      luckyNumber: opt(z.number().int()),
      status: opt(PUBLISH),
    }),
  },
  {
    name: "banners",
    model: BannerModel,
    scope: "tenant",
    searchFields: ["title"],
    filterFields: ["status", "placement"],
    defaultSort: { order: 1 },
    create: z.object({
      title: s.min(2),
      subtitle: opt(s),
      imageUrl: opt(s),
      ctaLabel: opt(s),
      ctaUrl: opt(s),
      placement: opt(
        z.enum(["home_hero", "home_strip", "wallet", "astrologers"]),
      ),
      order: opt(z.number().int()),
      language: opt(s),
      startsAt: opt(dateTime),
      endsAt: opt(dateTime),
      status: opt(PUBLISH),
    }),
  },
  {
    name: "pages",
    model: ContentPageModel,
    scope: "tenant",
    searchFields: ["title", "slug"],
    filterFields: ["status", "language"],
    create: z.object({
      slug: s.toLowerCase().regex(/^[a-z0-9-]+$/),
      title: s.min(2),
      language: opt(s),
      body: opt(s),
      seoTitle: opt(s),
      seoDescription: opt(s),
      status: opt(PUBLISH),
    }),
  },
  {
    name: "faqs",
    model: FaqModel,
    scope: "tenant",
    searchFields: ["question", "answer"],
    filterFields: ["status", "category", "language"],
    defaultSort: { order: 1 },
    create: z.object({
      question: s.min(5),
      answer: s.min(2),
      category: opt(s),
      language: opt(s),
      order: opt(z.number().int()),
      status: opt(PUBLISH),
    }),
  },
  {
    name: "notification-templates",
    model: NotificationTemplateModel,
    scope: "tenant",
    searchFields: ["code", "name"],
    filterFields: ["status", "channel", "language"],
    create: z.object({
      code,
      name: s.min(2),
      channel: z.enum(["email", "sms", "whatsapp", "push", "in_app"]),
      language: opt(s),
      subject: opt(s),
      body: s.min(2),
      version: opt(z.number().int().min(1)),
      status: opt(z.enum(["draft", "pending_approval", "active", "retired"])),
    }),
  },

  // ───────── Support ─────────
  {
    name: "tickets",
    model: SupportTicketModel,
    scope: "tenant",
    autoCode: { field: "code", prefix: "TKT" },
    searchFields: ["code", "subject", "customerName"],
    filterFields: ["status", "priority", "category"],
    populate: [userRef],
    create: z.object({
      subject: s.min(3),
      userId: opt(objectId),
      customerName: opt(s),
      category: opt(
        z.enum([
          "payment",
          "refund",
          "consultation",
          "account",
          "privacy",
          "technical",
          "other",
        ]),
      ),
      priority: opt(z.enum(["low", "normal", "high", "urgent"])),
      status: opt(
        z.enum([
          "open",
          "pending_customer",
          "in_progress",
          "resolved",
          "closed",
        ]),
      ),
      assignedTo: opt(objectId),
    }),
  },
];
