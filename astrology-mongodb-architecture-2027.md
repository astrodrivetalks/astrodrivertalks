# Astrology Platform — MongoDB Database Architecture (2027)

**Version:** 1.0  
**Architecture:** Modular, domain-oriented MongoDB design  
**Backend:** Node.js + Express.js  
**Database:** MongoDB Atlas  
**Clients:** Next.js Web, React Native iOS/Android, Admin Portal

> This document is an implementation blueprint. Example values are illustrative; validate astrology calculations, dates, scoring rules, and regional conventions with the selected calculation engine and domain experts before production.

## 1. Architecture overview

```text
Next.js Web / React Native / Admin Portal
                    |
             API Gateway / Express
                    |
       Authentication + Validation
                    |
          Domain Modules / Services
                    |
               MongoDB Atlas
        +-----------+------------+
        |           |            |
   User Domain  Astrology     Commerce
                Domain        Domain
```

Use a modular monolith initially. Each domain owns its schemas, services, validation, routes, and indexes. Split services only when scale or team ownership justifies it.

## 2. Database and collection catalogue

Suggested database name: `astrology_platform`.

| Domain | Collections |
|---|---|
| Authentication | `users`, `user_sessions`, `roles`, `permissions`, `user_devices` |
| User profile | `user_profiles`, `addresses`, `user_preferences` |
| Birth profiles | `birth_profiles`, `birth_places` |
| Astrology master data | `zodiac_signs`, `planets`, `nakshatras`, `houses`, `yogas`, `doshas`, `ayanamsa_systems`, `astrology_translations` |
| Kundli | `kundlis`, `planetary_positions`, `divisional_charts` |
| Horoscope | `horoscopes`, `horoscope_predictions` |
| Panchang | `panchang_daily`, `festivals`, `muhurthams`, `eclipses` |
| Dasha | `dasha_periods`, `bhukti_periods` |
| Compatibility | `compatibility_reports` |
| AI astrology | `ai_conversations`, `ai_messages`, `ai_usage_logs` |
| Consultation | `astrologers`, `astrologer_specializations`, `consultations`, `consultation_reviews` |
| Commerce | `subscriptions`, `user_subscriptions`, `payments`, `invoices`, `refunds` |
| Platform operations | `notifications`, `audit_logs`, `content_pages`, `feature_flags` |

The final collection count should be determined from actual module scope. Avoid creating collections simply to match a target count.

## 3. Core entity relationships

```text
users
 ├── user_profiles
 ├── user_preferences
 ├── user_devices
 ├── birth_profiles (one user → many profiles)
 │    └── kundlis (one profile → many chart versions)
 │         ├── planetary_positions
 │         ├── divisional_charts
 │         └── dasha_periods
 │              └── bhukti_periods
 ├── ai_conversations
 │    └── ai_messages
 ├── consultations
 ├── user_subscriptions
 ├── payments
 └── notifications

compatibility_reports
 ├── person A → birth_profiles
 └── person B → birth_profiles
```

Use BSON `ObjectId` references for independently managed or growing entities. Embed small, bounded data that is almost always read together.

## 4. Authentication module

### `users`

```json
{
  "_id": "ObjectId",
  "userCode": "USR000001",
  "name": "Example User",
  "email": "user@example.com",
  "mobile": "+919876543210",
  "passwordHash": "argon2id_hash",
  "authProvider": "email",
  "roleIds": ["ObjectId"],
  "status": "active",
  "isEmailVerified": true,
  "isMobileVerified": false,
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

Recommended supporting collections:

- `user_sessions`: refresh-token/session metadata; store token hashes, not raw tokens.
- `roles`: role names and descriptions.
- `permissions`: granular permission definitions.
- `user_devices`: device metadata and push-token references.

Do not store plaintext passwords, OTPs, refresh tokens, or payment-card details. Store password hashes using a suitable password hashing algorithm and protect secrets.

## 5. User and birth profiles

### `user_profiles`

Stores display name, avatar reference, locale, and non-sensitive profile settings. Keep authentication credentials in `users`.

### `birth_profiles`

A user may create profiles for self and family members.

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId",
  "profileName": "My Profile",
  "relationship": "self",
  "birthDetails": {
    "dateOfBirth": "1989-12-03",
    "localTime": "10:00:00",
    "timeZone": "Asia/Kolkata",
    "timeAccuracy": "known",
    "gender": "male"
  },
  "birthPlace": {
    "countryCode": "IN",
    "state": "Tamil Nadu",
    "city": "Coimbatore",
    "latitude": 11.0168,
    "longitude": 76.9558
  },
  "preferences": {
    "astrologySystem": "vedic",
    "chartStyle": "south_indian",
    "ayanamsa": "lahiri",
    "language": "ta"
  },
  "isDefault": true,
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Time handling:** preserve the original local birth date/time, IANA timezone, and location coordinates. Convert to UTC only as part of a documented calculation pipeline. Record uncertainty where birth time is approximate. Do not rely on server-local time.

## 6. Astrology master data

Keep reference data in managed collections and seed/version it.

| Collection | Suggested fields |
|---|---|
| `zodiac_signs` | `code`, `name`, `translations`, `order`, `symbol`, `element` |
| `planets` | `code`, `name`, `translations`, `order`, `abbreviation` |
| `nakshatras` | `code`, `name`, `translations`, `number`, `lord`, `rasiCode` |
| `houses` | `number`, `name`, `translations`, `meaning` |
| `yogas` | `code`, `name`, `description`, `ruleVersion` |
| `doshas` | `code`, `name`, `description`, `ruleVersion` |
| `ayanamsa_systems` | `code`, `name`, `implementationKey`, `version` |
| `astrology_translations` | `language`, `namespace`, `key`, `value` |

Example `nakshatras` document:

```json
{
  "_id": "ObjectId",
  "code": "ASHWINI",
  "number": 1,
  "name": "Ashwini",
  "translations": {
    "ta": "அசுவினி",
    "en": "Ashwini"
  },
  "lord": "KETU",
  "padaCount": 4,
  "isActive": true
}
```

Use stable codes for relationships rather than relying on translated display names.

## 7. Kundli and calculation results

### `kundlis`

One document represents a generated chart for a birth profile and a specific calculation configuration/version.

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId",
  "birthProfileId": "ObjectId",
  "chartName": "Birth Chart",
  "calculationSettings": {
    "system": "vedic",
    "zodiacType": "sidereal",
    "ayanamsa": "lahiri",
    "houseSystem": "whole_sign",
    "calculationEngine": "engine-name",
    "engineVersion": "1.0.0"
  },
  "birthInstantUtc": "Date",
  "birthPlaceSnapshot": {
    "latitude": 11.0168,
    "longitude": 76.9558,
    "timeZone": "Asia/Kolkata"
  },
  "summary": {
    "rasiCode": "MAKARA",
    "nakshatraCode": "SHRAVANA",
    "nakshatraPada": 2,
    "lagnaCode": "MAKARA"
  },
  "status": "completed",
  "createdAt": "Date"
}
```

Store a snapshot of calculation inputs so later edits to the birth profile do not silently change the meaning of an existing chart.

### `planetary_positions`

One document per planet per chart is useful for independent querying and indexing.

```json
{
  "_id": "ObjectId",
  "kundliId": "ObjectId",
  "planetCode": "SUN",
  "longitudeDegrees": 240.567,
  "latitudeDegrees": 0.001,
  "speedDegreesPerDay": 1.02,
  "rasiCode": "DHANUS",
  "houseNumber": 12,
  "nakshatraCode": "MOOLA",
  "nakshatraPada": 3,
  "isRetrograde": false,
  "createdAt": "Date"
}
```

Choose and document a numeric precision strategy. Keep the original calculation precision where needed; avoid rounding before downstream chart computations.

### `divisional_charts`

```json
{
  "_id": "ObjectId",
  "kundliId": "ObjectId",
  "chartCode": "D9",
  "chartName": "Navamsa",
  "placements": [
    {
      "planetCode": "SUN",
      "rasiCode": "MESHA",
      "houseNumber": 1
    }
  ],
  "calculationEngineVersion": "1.0.0",
  "createdAt": "Date"
}
```

Support D1, D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45, and D60 only where the selected calculation engine and product scope support them.

## 8. Dasha and Bhukti

Prefer a normalized period collection when users need to query periods, build timelines, or filter by date.

### `dasha_periods`

```json
{
  "_id": "ObjectId",
  "kundliId": "ObjectId",
  "systemCode": "VIMSHOTTARI",
  "level": "mahadasha",
  "planetCode": "SATURN",
  "startAt": "Date",
  "endAt": "Date",
  "calculationEngineVersion": "1.0.0",
  "createdAt": "Date"
}
```

### `bhukti_periods`

```json
{
  "_id": "ObjectId",
  "dashaPeriodId": "ObjectId",
  "kundliId": "ObjectId",
  "planetCode": "MERCURY",
  "startAt": "Date",
  "endAt": "Date",
  "sequence": 2
}
```

Use the same pattern for deeper sub-periods if required. Calculate exact periods using the chosen tradition and engine; do not use illustrative dates as real predictions.

## 9. Horoscope

### `horoscope_predictions`

```json
{
  "_id": "ObjectId",
  "signCode": "MAKARA",
  "period": "daily",
  "date": "2027-01-01",
  "language": "en",
  "content": {
    "overall": "Example general prediction.",
    "career": "Example career content.",
    "finance": "Example finance content.",
    "relationships": "Example relationship content.",
    "wellbeing": "Example wellbeing content."
  },
  "ratings": {
    "overall": 4,
    "career": 5,
    "finance": 3,
    "relationships": 4
  },
  "status": "draft",
  "publishedAt": null,
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

Use a unique compound index for sign, period, date, language, and content version where appropriate. Separate generic sign-based horoscope content from birth-chart-personalized predictions.

## 10. Panchang and calendar

Suggested collections:

- `panchang_daily`
- `festivals`
- `muhurthams`
- `eclipses`

### `panchang_daily`

```json
{
  "_id": "ObjectId",
  "dateLocal": "2027-01-01",
  "locationKey": "IN-TN-COIMBATORE",
  "location": {
    "city": "Coimbatore",
    "latitude": 11.0168,
    "longitude": 76.9558,
    "timeZone": "Asia/Kolkata"
  },
  "tithi": {
    "code": "SHUKLA_PRATIPADA",
    "number": 1,
    "endsAt": "Date"
  },
  "nakshatra": {
    "code": "ASHWINI",
    "endsAt": "Date"
  },
  "yoga": {
    "code": "VISHKUMBHA",
    "endsAt": "Date"
  },
  "karana": {
    "code": "BAVA",
    "endsAt": "Date"
  },
  "sunriseAt": "Date",
  "sunsetAt": "Date",
  "calculationEngineVersion": "1.0.0",
  "createdAt": "Date"
}
```

Panchang varies by location and convention. Define location granularity, ayanamsa, sunrise rules, and calendar conventions before generating records. Store actual instants as BSON dates and local date labels separately. Do not store times as unqualified strings if they represent calculated instants.

## 11. Compatibility reports

### `compatibility_reports`

```json
{
  "_id": "ObjectId",
  "requestedByUserId": "ObjectId",
  "personAProfileId": "ObjectId",
  "personBProfileId": "ObjectId",
  "methodCode": "ASHTAKOOTA",
  "methodVersion": "1.0.0",
  "score": {
    "earned": 28,
    "maximum": 36
  },
  "components": [
    {
      "code": "VARNA",
      "earned": 1,
      "maximum": 1
    },
    {
      "code": "NADI",
      "earned": 0,
      "maximum": 8
    }
  ],
  "result": {
    "summary": "Example result summary.",
    "details": []
  },
  "status": "completed",
  "createdAt": "Date"
}
```

Keep scoring rules configurable and versioned. Different traditions may use different methods; do not hardcode one universal interpretation.

## 12. AI astrology

Collections:

- `ai_conversations`
- `ai_messages`
- `ai_usage_logs`

### `ai_conversations`

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId",
  "birthProfileId": "ObjectId",
  "title": "Career discussion",
  "language": "en",
  "status": "active",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

### `ai_messages`

```json
{
  "_id": "ObjectId",
  "conversationId": "ObjectId",
  "userId": "ObjectId",
  "role": "user",
  "message": "How will my career be in 2027?",
  "context": {
    "kundliId": "ObjectId",
    "calculationEngineVersion": "1.0.0"
  },
  "createdAt": "Date"
}
```

Keep conversation metadata separate from messages. Add pagination and retention policies. AI responses should use verified chart calculations as context and clearly distinguish calculated chart facts from interpretive content.

## 13. Consultation and commerce

### `consultations`

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId",
  "astrologerId": "ObjectId",
  "consultationType": "video",
  "scheduledAt": "Date",
  "durationMinutes": 30,
  "pricing": {
    "amountMinor": 99900,
    "currency": "INR"
  },
  "status": "confirmed",
  "paymentStatus": "paid",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

Store money in the smallest currency unit (for INR, paise) as an integer, with currency code. Keep payment provider references and transaction state in `payments`; never store card numbers or CVV.

Commerce collections:

| Collection | Purpose |
|---|---|
| `astrologers` | Public astrologer profiles |
| `astrologer_specializations` | Expertise and categories |
| `consultations` | Booking lifecycle |
| `consultation_reviews` | Ratings and feedback |
| `subscriptions` | Product plan catalogue |
| `user_subscriptions` | User entitlements and periods |
| `payments` | Payment provider transactions |
| `invoices` | Billing records |
| `refunds` | Refund lifecycle |

## 14. Notifications, audit, and content

| Collection | Key fields |
|---|---|
| `notifications` | `userId`, `type`, `title`, `body`, `isRead`, `createdAt` |
| `audit_logs` | `actorId`, `action`, `resourceType`, `resourceId`, `createdAt` |
| `content_pages` | `slug`, `language`, `title`, `body`, `status` |
| `feature_flags` | `key`, `enabled`, `rules`, `updatedAt` |

Use object storage for images, audio, and generated PDF reports. Store only metadata and object references in MongoDB.

## 15. Indexing strategy

Create indexes based on actual query patterns and verify them with `explain()`.

```javascript
// One default profile per user can be enforced with a partial unique index.
db.birth_profiles.createIndex(
  { userId: 1 },
  {
    unique: true,
    partialFilterExpression: { isDefault: true }
  }
);

db.kundlis.createIndex({
  userId: 1,
  birthProfileId: 1,
  createdAt: -1
});

db.planetary_positions.createIndex(
  { kundliId: 1, planetCode: 1 },
  { unique: true }
);

db.divisional_charts.createIndex(
  { kundliId: 1, chartCode: 1 },
  { unique: true }
);

db.horoscope_predictions.createIndex(
  { signCode: 1, period: 1, date: 1, language: 1 },
  { unique: true }
);

db.panchang_daily.createIndex(
  { dateLocal: 1, locationKey: 1 },
  { unique: true }
);

db.ai_messages.createIndex({
  conversationId: 1,
  createdAt: 1,
  _id: 1
});

db.consultations.createIndex({
  astrologerId: 1,
  scheduledAt: 1,
  status: 1
});

db.payments.createIndex({
  userId: 1,
  createdAt: -1
});
```

Also consider unique indexes on normalized email/mobile where product rules require them. Define partial indexes carefully for optional fields. A unique `isDefault` index assumes one default profile per user; enforce the corresponding update atomically in application logic.

## 16. Backend folder structure

```text
astrology-platform/
└── src/
    ├── config/
    │   ├── database.js
    │   └── environment.js
    ├── modules/
    │   ├── auth/
    │   ├── users/
    │   ├── birth-profiles/
    │   ├── astrology-master/
    │   ├── kundli/
    │   ├── horoscope/
    │   ├── panchang/
    │   ├── dasha/
    │   ├── compatibility/
    │   ├── ai-astrology/
    │   ├── consultations/
    │   ├── subscriptions/
    │   ├── payments/
    │   ├── notifications/
    │   └── admin/
    ├── shared/
    │   ├── middleware/
    │   ├── validators/
    │   ├── utils/
    │   ├── errors/
    │   └── integrations/
    ├── jobs/
    │   ├── horoscope.job.js
    │   ├── panchang.job.js
    │   └── notification.job.js
    ├── scripts/
    │   ├── seed-master-data.js
    │   └── create-indexes.js
    ├── app.js
    └── server.js
```

Within each module, use a consistent pattern:

```text
module-name/
├── module.model.js
├── module.validation.js
├── module.repository.js
├── module.service.js
├── module.controller.js
└── module.routes.js
```

## 17. API endpoint map

| Module | Example endpoints |
|---|---|
| Auth | `POST /api/v1/auth/register`, `POST /api/v1/auth/login` |
| Birth profiles | `GET/POST /api/v1/birth-profiles` |
| Kundli | `POST /api/v1/kundlis/generate`, `GET /api/v1/kundlis/:id` |
| Horoscope | `GET /api/v1/horoscopes/daily` |
| Panchang | `GET /api/v1/panchang/daily` |
| Dasha | `GET /api/v1/kundlis/:id/dasha` |
| Compatibility | `POST /api/v1/compatibility/reports` |
| AI | `POST /api/v1/ai/conversations`, `POST /api/v1/ai/conversations/:id/messages` |
| Consultation | `POST /api/v1/consultations`, `GET /api/v1/consultations/:id` |
| Subscription | `GET /api/v1/subscriptions/plans` |
| Payments | `POST /api/v1/payments/checkout`, `POST /api/v1/payments/webhooks/:provider` |

Validate ownership and permissions on every resource access. Use idempotency keys for payment and booking operations.

## 18. Production engineering guidelines

1. **Calculation reproducibility:** persist calculation inputs, engine name/version, ayanamsa, timezone database version where relevant, and output version.
2. **Caching:** cache generated chart results and frequently requested public calendar data. Invalidate when calculation settings or engine versions change.
3. **Data integrity:** use schema validation, unique indexes, and transactions for workflows that update multiple documents.
4. **Privacy:** birth details are personal data. Apply least-privilege access, encryption in transit and at rest, retention rules, and audit trails.
5. **Scalability:** paginate messages and reports; avoid unbounded arrays in user documents.
6. **Files:** use object storage for PDFs and media, not large binary fields in MongoDB.
7. **Monitoring:** track query latency, index usage, connection pool saturation, slow queries, and cache hit rates.
8. **Backups:** configure Atlas backups and test restore procedures.
9. **Localization:** store stable codes and translated content separately from calculation values.
10. **Payments:** verify provider webhooks, use idempotency, and keep an immutable transaction history.

## 19. Suggested implementation phases

| Phase | Scope |
|---|---|
| 1 | Authentication, users, birth profiles, master data |
| 2 | Calculation engine integration, Kundli, planetary positions, divisional charts |
| 3 | Dasha, horoscope, Panchang |
| 4 | Compatibility, AI astrology |
| 5 | Astrologers, consultation, subscription, payments |
| 6 | Admin, CMS, analytics, audit, optimisation |

## 20. Core architectural recommendation

The central data relationship is:

```text
users
  → birth_profiles
      → kundlis
          → planetary_positions
          → divisional_charts
          → dasha_periods
```

Treat the birth profile as the source of birth inputs and each Kundli as an immutable, versioned calculation result. Horoscope, Dasha, compatibility, and AI features should reference these records rather than duplicating birth information.

### Before production sign-off

- Confirm the selected Vedic calculation engine and licensing.
- Confirm supported ayanamsa and house-system options.
- Validate timezone and historical daylight-saving handling.
- Validate South Indian and North Indian chart rendering.
- Agree on compatibility and Dasha calculation conventions.
- Review privacy, consent, retention, and account-deletion requirements.
- Review indexes against real API query patterns.
