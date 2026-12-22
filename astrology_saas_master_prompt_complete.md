# Astrology SaaS Platform --- Master Product, UX/UI & Technical Prompt

**Document type:** Product Requirements + UX/UI Wireframe Brief +
Solution Architecture Prompt\
**Product:** Configurable, Multi-Tenant Astrology Consultation SaaS\
**Platforms:** Super Admin Web, Tenant Admin Web, Customer Web, Customer
Android/iOS, Astrologer Web, Astrologer Android/iOS\
**Status:** Comprehensive discovery and design baseline

------------------------------------------------------------------------

## 1. Master Prompt

Act as a **Principal Product Architect, SaaS Solution Architect, UX/UI
Architect, Business Analyst, and Technical Product Manager**.

Design a complete, enterprise-ready, configurable, multi-tenant
Astrology SaaS platform. The product must support multiple astrology
businesses (tenants) operating across regions and countries. Each tenant
must be able to manage its customers, astrologers, consultations,
payments, content, subscriptions, languages, branding, policies,
notifications, reports, and operational settings independently.

Produce a complete product blueprint and detailed wireframe
specification for all applications. Cover the end-to-end customer,
astrologer, tenant administrator, and platform administrator journeys.
Identify missing workflows, edge cases, dependencies, business rules,
permissions, configuration requirements, analytics events, and
operational controls.

Do not treat this as a single astrology app with a basic admin panel.
Design it as a commercial white-label SaaS platform that can onboard and
operate multiple independent astrology businesses.

### Core design principles

1.  **Multi-tenant by design:** Tenant data, users, configuration,
    content, transactions, and reports must be isolated.
2.  **Configuration-driven:** Features, workflows, pricing, branding,
    languages, gateways, templates, policies, and regional settings
    should be configurable without code changes wherever practical.
3.  **White-label ready:** Each tenant can configure its brand identity,
    domain, application presentation, and customer experience.
4.  **Responsive and accessible:** Web experiences must support desktop,
    tablet, and mobile breakpoints; mobile apps must support Android and
    iOS.
5.  **Secure by default:** Apply least-privilege access, secure
    authentication, auditability, privacy controls, and appropriate
    payment security.
6.  **Regionalized:** Support country, region, currency, language, time
    zone, tax, payment, legal, and data-residency differences.
7.  **Observable:** Include product analytics, business analytics,
    technical monitoring, audit logs, and operational alerts.
8.  **Reusable platform services:** Customer Web, Customer Mobile,
    Astrologer Web, Astrologer Mobile, and Admin portals should use
    shared backend services and consistent business rules.

------------------------------------------------------------------------

## 2. Product and Application Ecosystem

Design the following applications as distinct experiences sharing a
common SaaS platform.

  -----------------------------------------------------------------------
  Application       Platform          Primary users     Main purpose
  ----------------- ----------------- ----------------- -----------------
  Super Admin       Web               SaaS platform     Global platform
  Portal                              owner             and tenant
                                                        governance

  Tenant Admin      Web               Astrology         Manage one
  Portal                              business owner    tenant's business
                                      and staff         

  Customer Portal   Web               Customers         Discover and
                                                        purchase
                                                        astrology
                                                        services

  Customer App      Android / iOS     Customers         Mobile astrology
                                                        experience

  Astrologer Portal Web               Astrologers and   Manage
                                      managers          availability and
                                                        consultations

  Astrologer App    Android / iOS     Astrologers       Receive and
                                                        deliver
                                                        consultations
  -----------------------------------------------------------------------

Also include shared backend services, integration services,
event/analytics pipeline, content management, and operational
monitoring.

------------------------------------------------------------------------

## 3. Global Region, Country and Localization Management

Create a configurable geographic hierarchy:

**Global → Region → Country → State/Province → City → Tenant → User**

Do not hardcode the hierarchy or assume every country has the same
administrative structure.

### 3.1 Region and country administration

-   Create, edit, activate, deactivate, and archive regions.
-   Create and manage countries.
-   Configure states, provinces, territories, districts, and cities
    where relevant.
-   Configure ISO country codes, calling codes, address formats,
    postal-code rules, and phone validation.
-   Configure country availability and tenant availability by market.
-   Configure supported languages, currencies, time zones, and
    date/number formats.
-   Configure country launch status and activation checklist.
-   Configure regional defaults with country-level overrides.
-   Support country-specific onboarding and service eligibility rules.

### 3.2 Currency and exchange rates

-   Support multiple currencies per country or tenant where required.
-   Configure base/reporting currency.
-   Maintain exchange-rate source, effective date, and rate history.
-   Store original transaction currency and amount.
-   Store the exchange rate used for reporting conversion.
-   Never silently rewrite historical transaction amounts when exchange
    rates change.
-   Support currency-specific rounding and decimal precision.
-   Show customers prices in their selected/eligible currency.

### 3.3 Country and region business settings

-   Consultation pricing by country, tenant, astrologer, and
    consultation type.
-   Country-specific payment gateway routing.
-   Country-specific taxes, invoices, and fiscal identifiers.
-   Country-specific promotions and subscription plans.
-   Regional language and content availability.
-   Country-specific legal documents, consent requirements, and age
    eligibility.
-   Data residency and retention configuration where applicable.
-   Regional customer support contact and business hours.

### 3.4 Country Activation Wizard

Create a guided wizard for launching a new market:

1.  Select region and country.
2.  Configure currencies and exchange rates.
3.  Configure languages and time zones.
4.  Configure phone and address validation.
5.  Configure tax and invoice rules.
6.  Configure payment gateways and settlement currencies.
7.  Configure consultation pricing and commissions.
8.  Configure legal documents, consent, and age requirements.
9.  Configure data residency and retention requirements.
10. Configure customer and astrologer availability.
11. Configure notifications and templates.
12. Validate settings and run readiness checks.
13. Activate the country with an audit record.

------------------------------------------------------------------------

## 4. Super Admin --- Global SaaS Management

Design a comprehensive Super Admin portal.

### 4.1 Global dashboard

Include configurable KPI cards, trends, charts, comparisons, alerts, and
drill-downs:

-   Total tenants, active tenants, suspended tenants, trial tenants.
-   Subscription plans and active subscriptions.
-   MRR, ARR, subscription revenue, churn, and renewals.
-   Total customers and astrologers.
-   Web visitors and mobile active users.
-   Daily, weekly, and monthly active users.
-   Consultations by chat, audio, and video.
-   Gross transaction value, platform revenue, commissions, refunds.
-   Payment success and failure rates.
-   Country and region performance.
-   Platform availability and technical health.
-   Pending approvals, unresolved disputes, and critical alerts.

### 4.2 Tenant management

-   Tenant onboarding, creation, editing, activation, suspension, and
    closure.
-   Tenant profile and business details.
-   Tenant owner and administrator assignment.
-   Tenant domain and subdomain configuration.
-   Branding, logo, favicon, colours, and theme.
-   Tenant-specific feature entitlements.
-   Tenant region and country availability.
-   Tenant language and currency configuration.
-   Tenant payment gateway configuration.
-   Tenant pricing, commission, and tax configuration.
-   Tenant storage and usage limits.
-   Tenant status, usage, billing, and audit history.
-   Tenant data export and controlled offboarding workflow.

### 4.3 Subscription and SaaS billing

-   Plan catalogue: Free Trial, Basic, Professional, Enterprise, and
    custom plans.
-   Monthly and annual billing.
-   Feature-based and usage-based entitlements.
-   Limits for users, astrologers, storage, API calls, and usage.
-   Trial duration and trial conversion.
-   Upgrade, downgrade, renewal, pause, cancellation, and expiry.
-   Proration and invoice handling.
-   Payment retries and dunning.
-   Tenant billing history and subscription status.
-   Country/currency-specific plan pricing.
-   Coupons and promotional subscription offers.
-   Plan comparison and entitlement matrix.

### 4.4 Feature and module management

-   Master feature catalogue.
-   Enable/disable features by plan, tenant, region, or country.
-   Feature dependencies and prerequisites.
-   Feature rollout and staged release.
-   Usage limits and quota configuration.
-   Feature availability dates.
-   Feature override approval and audit history.
-   Graceful handling when a feature is unavailable.

### 4.5 Platform user management

-   Super Admin users.
-   Tenant administrators.
-   Operations, finance, support, content, and audit users.
-   Customer and astrologer account oversight.
-   Account status and verification.
-   Login history and active sessions.
-   Device and session revocation.
-   Suspicious activity and lockout management.

### 4.6 Roles and permissions

Implement role-based access control (RBAC), with optional
attribute-based conditions for sensitive workflows.

Permission actions: - View - Create - Edit - Delete - Approve - Reject -
Export - Configure - Manage - Refund - Publish

Include: - Platform roles and tenant custom roles. - Module, page,
action, and data-scope permissions. - Country/region/tenant scope. -
Maker-checker approval for sensitive actions. - Role assignment
history. - Permission preview and effective-access view. - Read-only
auditor role. - Least-privilege defaults.

### 4.7 Astrologer registration and verification

-   Registration requests and application status.
-   Personal and professional details.
-   Specializations and services.
-   Languages and service regions.
-   Experience, education, certifications, and profile information.
-   Identity/KYC document collection and verification.
-   Bank and payout details with appropriate protection.
-   Review, approve, reject, request-more-information, suspend.
-   Verification expiry and renewal.
-   Astrologer rate and commission configuration.
-   Availability and consultation mode eligibility.
-   Duplicate application detection.
-   Full approval and change audit trail.

### 4.8 Global finance operations

-   Payments and transaction search.
-   Refund requests and approvals.
-   Full and partial refunds.
-   Chargeback/dispute tracking.
-   Gateway settlement reconciliation.
-   Tenant settlements and payouts.
-   Platform commission.
-   Tax and fee reporting.
-   Failed and pending payment queues.
-   Financial exports and reconciliation exceptions.
-   Maker-checker controls for refunds and payout changes.

### 4.9 Platform communication and content

-   Notification channels and providers.
-   Global and tenant notification templates.
-   Email, SMS, WhatsApp, push, and in-app notifications.
-   Campaign and announcement management.
-   Media and video library.
-   Banner and promotional content.
-   CMS pages, FAQs, blogs, and SEO content.
-   Content approval and publishing workflow.
-   Locale-specific content and scheduling.

### 4.10 Audit and platform settings

-   Immutable audit logs.
-   Login and access logs.
-   Configuration changes.
-   Before/after values for sensitive changes.
-   Payment, refund, payout, subscription, and approval events.
-   IP/device/session metadata where lawful and necessary.
-   Search, filters, retention, and export.
-   Global integrations, API keys, webhooks, feature flags, and system
    settings.

------------------------------------------------------------------------

## 5. Tenant Admin --- Business Management Portal

Each tenant must have an isolated administration portal.

### Main modules

1.  Tenant dashboard.
2.  Customer management.
3.  Astrologer management.
4.  Astrologer registration and KYC workflow.
5.  Staff and user management.
6.  Roles and permissions.
7.  Consultation management.
8.  Booking and scheduling.
9.  Chat, audio, and video operations.
10. Wallet and payments.
11. Refunds and disputes.
12. Commissions and settlements.
13. Subscription and tenant billing.
14. Notifications and alerts.
15. CMS and media management.
16. Multi-language and translations.
17. Country and regional settings available to the tenant.
18. Reports and analytics.
19. Audit logs.
20. Privacy, consent, and legal document settings.
21. Integrations and API settings.
22. Branding and white-label configuration.

Tenant users must only access data and settings within their authorized
tenant and assigned scope.

------------------------------------------------------------------------

## 6. Customer Web and Mobile Applications

Design Customer Web and Customer Mobile as complete customer products,
not merely responsive copies of one another. Keep shared functionality
and business rules consistent while adapting navigation and interaction
patterns to each platform.

### 6.1 Authentication and onboarding

-   Splash and onboarding.
-   Guest browsing where enabled.
-   Registration and login using phone/email.
-   OTP verification.
-   Password and account recovery.
-   Google and Apple sign-in where supported.
-   Country code and phone validation.
-   Country, language, currency, and time-zone preferences.
-   Terms, privacy, and consent capture with document version.
-   Profile setup.
-   Referral code.
-   First-time offers.
-   Duplicate account handling.
-   Device/session management.
-   Account recovery and account deletion request.

### 6.2 Customer home dashboard

Make the home page configurable by tenant, country, language, device,
and customer segment.

Possible sections: - Header, brand, language, location, wallet
balance. - Search. - Hero banners and campaigns. - Talk, chat, and video
consultation entry points. - Online and recommended astrologers. -
Top-rated and featured astrologers. - Recently viewed and recently
consulted astrologers. - Daily/weekly/monthly horoscope. - Panchang and
astrology calendar. - Kundli and matching. - Astrology services. -
Articles, blogs, and videos. - Offers, coupons, referral programme. -
Membership and subscription promotions. - Testimonials and FAQs. -
Support entry point.

Admin CMS must support adding, removing, reordering, targeting,
translating, and scheduling home sections.

### 6.3 Astrologer discovery

-   Search by name, keyword, specialization, language, and service.
-   Filters for experience, rating, price, language, gender where
    appropriate, availability, and consultation type.
-   Sort by recommendation, rating, price, experience, popularity, and
    availability.
-   Online, offline, busy, and available indicators.
-   Favourite and recently viewed lists.
-   Public/shareable astrologer profiles.
-   Recommendation and personalization controls.
-   Search history and empty-state suggestions.

### 6.4 Astrologer profile

-   Photo, name, verification badge, biography.
-   Experience, specialization, skills, languages.
-   Certifications and professional details.
-   Ratings, reviews, and consultation count.
-   Chat/audio/video rates and service availability.
-   Current availability and expected wait time.
-   Appointment calendar.
-   Chat, call, video, and booking actions.
-   Favourite and share.
-   Report profile and support escalation.

### 6.5 Consultation and booking

Support: - Instant consultation. - Scheduled appointment. - Chat
consultation. - Audio consultation. - Video consultation. - Availability
calendar and time-slot selection. - Customer-local time-zone display. -
Booking confirmation and reminders. - Reschedule and cancellation
rules. - Waitlist and busy-astrologer handling. - No-show and
missed-call handling. - Reconnection after network failure. - Session
completion and summary. - Rebooking.

### 6.6 Chat consultation

-   Real-time text messaging.
-   Image and permitted document attachments.
-   Voice messages if enabled.
-   Typing and delivery/read indicators.
-   Online status.
-   Session timer and billing transparency.
-   Current wallet balance.
-   Low-balance warning.
-   Configurable minimum balance.
-   Auto-end and grace-period rules.
-   Reconnection and session recovery.
-   Customer-visible support and dispute actions.
-   Chat history access according to tenant policy and privacy
    requirements.

### 6.7 Audio and video consultation

-   Incoming and outgoing call flows.
-   Accept, reject, cancel, and missed call.
-   Mute, speaker, camera on/off, camera switch.
-   Call duration and billing display.
-   Network-quality indicators.
-   Reconnect and fallback handling.
-   Picture-in-picture where supported.
-   Session end summary.
-   Recording disabled by default unless a lawful purpose, appropriate
    consent, and approved retention controls exist.
-   Call-quality and technical failure reporting.

### 6.8 Wallet and payments

-   Wallet balance.
-   Separate cash, promotional, and bonus balances where applicable.
-   Recharge packages and custom amount.
-   Payment methods supported in the selected market.
-   Payment gateway routing by country/currency.
-   Transaction history and receipts.
-   Payment success, failure, pending, and retry flows.
-   Refund credits and status.
-   Promotional credit expiry rules.
-   Clear display of consultation charges, fees, and applicable taxes.
-   Abandoned checkout recovery where consent and policy permit.

Maintain a reliable financial ledger. Do not treat a displayed wallet
balance as the only financial record.

### 6.9 Horoscope and astrology services

-   Daily, weekly, monthly, and yearly horoscope.
-   Zodiac selection.
-   Love, career, finance, and general horoscope categories.
-   Panchang.
-   Astrology calendar and muhurtham.
-   Birth details and Kundli creation.
-   Rasi and divisional charts.
-   Planetary positions and dasha information.
-   Kundli matching and compatibility.
-   Downloadable reports.
-   Numerology, tarot, vastu, palmistry, and other tenant-enabled
    services.

Make services, content, pricing, and availability configurable by tenant
and market.

### 6.10 Family profiles

Allow customers to maintain multiple profiles: - Self. -
Spouse/partner. - Children. - Parents. - Other family members.

Each profile can have separate birth details, Kundli, matching, and
saved reports. Apply appropriate consent, access, and child-data
safeguards.

### 6.11 Customer profile and preferences

-   Personal details and profile photo.
-   Email and mobile verification.
-   Address and country.
-   Birth details.
-   Preferred language, currency, and time zone.
-   Family profiles.
-   Communication preferences.
-   Privacy and consent settings.
-   Active sessions and devices.
-   Password/security settings.
-   Data access/export request.
-   Account deletion request.

### 6.12 Consultation history and customer feedback

-   Upcoming, active, completed, cancelled, and failed consultations.
-   Booking details and transaction details.
-   Astrologer and consultation type.
-   Duration, amount, and invoice.
-   Reconnect/rebook.
-   Rate and review.
-   Raise complaint or dispute.
-   Report inappropriate behaviour.
-   Review history and moderation status.

### 6.13 Customer support

-   Help centre and FAQs.
-   Live chat support where enabled.
-   Support tickets.
-   Payment and refund complaints.
-   Consultation complaints.
-   Account and privacy requests.
-   Attach evidence.
-   Ticket status, response history, and resolution.
-   Escalation and service-level tracking.

### 6.14 Customer Web-specific capabilities

-   SEO-friendly landing pages.
-   Public astrologer directory and profile URLs.
-   Public horoscope and content pages.
-   Desktop-first discovery and comparison.
-   Browser chat and WebRTC consultation.
-   Web checkout.
-   Rich Kundli/report viewing.
-   Downloadable invoices and reports.
-   Social sharing.
-   Responsive tablet and mobile layouts.

### 6.15 Customer Mobile-specific capabilities

-   Native Android and iOS navigation.
-   Push notifications and deep links.
-   Biometric authentication where supported.
-   Secure session handling.
-   App update/version prompts.
-   Permission education for microphone, camera, and notifications.
-   Network recovery and call handoff behaviour.
-   App links to consultation, booking, payment, and support screens.
-   Crash and performance monitoring.

### Suggested mobile navigation

-   Home
-   Consult
-   Astrologers
-   Horoscope
-   Profile

Wallet balance and notifications should remain easily accessible in the
app header.

------------------------------------------------------------------------

## 7. Astrologer Web and Mobile Applications

### 7.1 Registration and onboarding

-   Registration and OTP.
-   Personal and professional information.
-   Specializations and languages.
-   Experience and certificates.
-   KYC and identity verification.
-   Bank/payout information.
-   Terms and consent.
-   Application status and missing-document prompts.
-   Approval, rejection, and resubmission.

### 7.2 Astrologer dashboard

-   Today's earnings.
-   Total earnings.
-   Consultation count.
-   Online duration.
-   Acceptance and completion rates.
-   Average rating.
-   Pending payout.
-   Upcoming appointments.
-   Current availability.
-   Performance trends and alerts.

### 7.3 Astrologer operations

-   Online/offline toggle.
-   Chat/audio/video availability.
-   Working hours and calendar.
-   Breaks and leave.
-   Incoming requests.
-   Accept/reject with reason.
-   Queue and waitlist.
-   Customer consultation details as permitted.
-   Chat and call interfaces.
-   Session timer and earnings.
-   Consultation history.
-   Customer feedback.
-   Support and dispute handling.

### 7.4 Astrologer finance

-   Earnings by consultation type.
-   Commission breakdown.
-   Adjustments.
-   Payout requests.
-   Payout status.
-   Settlement history.
-   Tax statements and downloadable reports where applicable.

### 7.5 Astrologer mobile-specific capabilities

-   Push alerts for consultation requests.
-   Fast accept/reject interaction.
-   Background/foreground call handling.
-   Network-quality and reconnect flows.
-   Availability quick controls.
-   Secure profile and payout access.

------------------------------------------------------------------------

## 8. Payments, Wallet, Refunds, Commission and Settlement

Design an auditable financial subsystem.

### Payment management

-   Gateway/provider configuration.
-   Country and currency routing.
-   Payment methods.
-   Tokenized payment references.
-   Payment intent/order lifecycle.
-   Success, failure, pending, timeout, and retry.
-   Webhook validation and idempotency.
-   Reconciliation.
-   Gateway fees and settlement status.

### Wallet and ledger

-   Customer cash balance.
-   Promotional/bonus balance.
-   Credit and debit entries.
-   Consultation deductions.
-   Recharge credits.
-   Refund credits.
-   Expiry and reversal entries.
-   Immutable transaction ledger.
-   Balance reconciliation.

### Refunds and disputes

-   Full and partial refund.
-   Customer refund request.
-   Automatic eligibility rules.
-   Manual approval.
-   Maker-checker workflow.
-   Refund reason and evidence.
-   Gateway refund reference.
-   Refund status and customer notification.
-   Dispute/chargeback workflow.
-   Refund reporting.

### Commission and payout

-   Platform commission by tenant, country, astrologer, and service.
-   Fixed or percentage-based commission.
-   Effective dates and version history.
-   Astrologer payable calculation.
-   Payout approval and execution.
-   Settlement reconciliation.
-   Tax/fee handling.
-   Financial audit trail.

------------------------------------------------------------------------

## 9. Notifications, Alerts and Communication

Support: - Email. - SMS. - WhatsApp through approved providers. - Push
notifications. - In-app notifications.

### Event catalogue

-   Registration and OTP.
-   Login/security alerts.
-   Astrologer application status.
-   Booking created, confirmed, rescheduled, and cancelled.
-   Upcoming appointment.
-   Consultation request and missed request.
-   Consultation started and completed.
-   Wallet recharge.
-   Payment success/failure.
-   Refund initiated/completed/rejected.
-   Payout and settlement.
-   Subscription renewal/expiry.
-   Offers and campaigns.
-   Support ticket updates.

### Configuration

-   Templates by tenant, country, language, and channel.
-   Variables and personalization.
-   Consent and opt-out preferences.
-   Delivery status.
-   Retry and failure handling.
-   Quiet hours and frequency limits.
-   Scheduled campaigns.
-   Alert severity and escalation.
-   Template approval and versioning.

------------------------------------------------------------------------

## 10. CMS, Media and Video Management

-   Media library for images, banners, documents, and videos.
-   Video provider integration and playback configuration.
-   Homepage section management.
-   Promotional banners and campaigns.
-   Blog and article management.
-   Horoscope and educational content.
-   FAQ and testimonials.
-   SEO metadata and social previews.
-   Locale-specific content.
-   Draft, review, approve, publish, schedule, and archive.
-   Media access permissions and storage quotas.
-   Content moderation and reporting.

------------------------------------------------------------------------

## 11. Multi-Language and Regional Experience

-   Add, edit, enable, and disable languages.
-   Default language by tenant and country.
-   Translation management.
-   Missing-translation reports.
-   Translation import/export.
-   Dynamic UI strings.
-   CMS content translation.
-   Email/SMS/push template translation.
-   Search and SEO localization.
-   Right-to-left language support where required.
-   Locale-specific number, date, time, and currency formatting.
-   Customer language preference.
-   Astrologer language capabilities.

Do not assume that a country has only one language or one time zone.

------------------------------------------------------------------------

## 12. Compliance, Privacy and Security

Create a dedicated governance module. Requirements must be assessed for
each market and reviewed by qualified compliance/legal specialists.

### Privacy and PII

-   Data inventory and classification.
-   Purpose and lawful basis records where applicable.
-   Consent capture and version history.
-   Data minimization.
-   Encryption at rest and in transit.
-   Masking and restricted access.
-   Data access/export workflows.
-   Correction and deletion workflows.
-   Retention and deletion schedules.
-   Data processing and vendor records.
-   Privacy request tracking.

### PCI and payment security

-   Use PCI-compliant payment providers and hosted/tokenized payment
    flows.
-   Do not store raw card numbers or CVV.
-   Keep payment credentials in an appropriate secrets manager.
-   Restrict payment data access.
-   Maintain provider and compliance evidence.
-   Clearly define the platform's PCI scope with the acquiring/payment
    provider and assessor.

### Legal and regional policies

-   Terms and Conditions.
-   Privacy Policy.
-   Cookie Policy where applicable.
-   Refund and cancellation policy.
-   Astrologer/customer conduct policy.
-   Country-specific legal documents.
-   Versioning and effective dates.
-   Customer acceptance records.
-   Consent withdrawal where applicable.
-   Age eligibility and guardian workflows where required.
-   GDPR, India DPDP, and applicable state/country privacy requirements.
-   Data residency and cross-border transfer controls where required.

### Security controls

-   RBAC and least privilege.
-   MFA for privileged users.
-   Secure password and OTP policies.
-   Session expiry and revocation.
-   Rate limiting and abuse prevention.
-   Encryption and key management.
-   Secret management.
-   Secure API and webhook validation.
-   Vulnerability and dependency management.
-   Security event monitoring.
-   Backup, recovery, and incident response.

------------------------------------------------------------------------

## 13. Web, Mobile and Business Analytics

Build a unified analytics capability with separate **Product
Analytics**, **Business Analytics**, and **Technical Observability**
views.

### 13.1 Analytics dimensions and filters

-   Global, region, country, state, city.
-   Tenant.
-   Application and platform.
-   Customer vs astrologer.
-   Web vs Android vs iOS.
-   Device, OS, browser, and app version.
-   Language and currency.
-   Consultation type.
-   Payment provider.
-   Date range and cohort.

### 13.2 Customer Web analytics

-   Visitors, unique visitors, sessions, page views.
-   New vs returning visitors.
-   Traffic sources and campaigns.
-   Landing and exit pages.
-   Search queries and filter usage.
-   Astrologer profile views.
-   CTA and banner interactions.
-   Registration and login funnel.
-   Booking and payment conversion.
-   Checkout abandonment.
-   Web performance and errors.

### 13.3 Customer Mobile analytics

-   Downloads and first opens.
-   Active devices and users.
-   DAU, WAU, MAU.
-   Session count and duration.
-   Screen views and feature usage.
-   App version and OS distribution.
-   Push delivery/open/click rates.
-   Deep-link conversion.
-   Retention and cohorts.
-   Crash-free users and sessions.
-   Startup time, API latency, and network failures.

Distinguish downloads, installs, first opens, and active devices; these
are not interchangeable metrics.

### 13.4 Astrologer Web and Mobile analytics

-   Login frequency.
-   Online duration.
-   Availability.
-   Incoming requests.
-   Acceptance, rejection, and missed-request rates.
-   Average response time.
-   Consultation completion.
-   Earnings by service.
-   Payout status.
-   App and web usage.
-   Notification response.
-   Technical failures.

### 13.5 Customer behaviour and retention

-   Registration funnel.
-   Search-to-profile conversion.
-   Profile-to-booking conversion.
-   Booking-to-payment conversion.
-   Payment-to-consultation conversion.
-   First consultation conversion.
-   Repeat consultation rate.
-   Retention cohorts.
-   Customer lifetime value.
-   Customer acquisition cost where acquisition spend is available.
-   Referral and coupon performance.
-   Customer segmentation.

### 13.6 Business and financial analytics

-   Gross transaction value.
-   Gross and net revenue, with definitions.
-   Platform commission.
-   Astrologer earnings.
-   Subscription revenue, MRR, ARR.
-   Recharge and consultation revenue.
-   Payment success/failure.
-   Refunds and chargebacks.
-   Gateway fees.
-   Taxes and settlements.
-   Country/currency performance.

### 13.7 Geographic analytics

Support drill-down:

**Global → Region → Country → State → City → Tenant**

Show customer counts, astrologers, web traffic, mobile users,
consultations, conversion, revenue, refunds, and retention. Preserve
transaction currency and show reporting-currency conversions with the
recorded exchange rate.

### 13.8 Event tracking

Create a shared event taxonomy for Web and Mobile, including:

-   user_registered
-   user_login
-   astrologer_searched
-   astrologer_viewed
-   astrologer_favourited
-   booking_started
-   booking_confirmed
-   consultation_requested
-   consultation_started
-   consultation_completed
-   wallet_recharged
-   payment_success
-   payment_failed
-   refund_requested
-   refund_completed
-   notification_received
-   notification_clicked
-   app_opened
-   screen_viewed

Every event should have a documented owner, definition, allowed
properties, platform coverage, and privacy classification. Use
pseudonymous identifiers. Do not place phone numbers, email addresses,
birth details, raw payment information, or unnecessary PII in analytics
payloads.

### 13.9 Analytics dashboards and reports

-   Super Admin global analytics.
-   Tenant business analytics.
-   Customer web analytics.
-   Customer mobile analytics.
-   Astrologer web analytics.
-   Astrologer mobile analytics.
-   Product funnel and retention.
-   Financial analytics.
-   Geographic analytics.
-   Technical performance analytics.
-   Scheduled reports and saved views.
-   PDF, Excel, and CSV exports based on permissions.

------------------------------------------------------------------------

## 14. Audit Logs and Operational Monitoring

### Audit logs

Track: - Login/logout and authentication events. - User and role
changes. - Permission changes. - Tenant and subscription changes. -
Feature and configuration changes. - Astrologer KYC and approval
decisions. - Payment, refund, commission, and payout actions. - Legal
document and consent changes. - Data export/deletion requests. -
Administrative actions.

Record actor, tenant scope, action, target, timestamp, outcome, and
relevant before/after values. Avoid placing secrets or unnecessary PII
in logs. Protect audit records from unauthorized modification.

### Technical monitoring

-   API availability and latency.
-   Error rates.
-   Queue depth and processing failures.
-   Webhook delivery and retries.
-   Payment provider health.
-   Chat/call/video connection quality.
-   Media delivery.
-   Mobile crash rates.
-   Database health.
-   Storage and resource usage.
-   Alert routing and escalation.

------------------------------------------------------------------------

## 15. Reports and Exports

Provide: - Customer reports. - Astrologer reports. - Registration and
KYC reports. - Booking and consultation reports. - Payment and refund
reports. - Wallet and ledger reports. - Commission and payout reports. -
Subscription and billing reports. - Web and mobile usage reports. -
Product funnel and retention reports. - Country and region reports. -
Audit and compliance reports. - API and technical performance reports.

Support filters, saved views, scheduled delivery, access control, and
export history. Large exports should run asynchronously with status and
secure download expiry.

------------------------------------------------------------------------

## 16. Suggested Navigation

### Super Admin

``` text
Dashboard
Global Management
  Regions
  Countries
  States / Provinces
  Cities
  Currencies
  Exchange Rates
  Languages
  Time Zones
SaaS Management
  Tenants
  Subscription Plans
  Subscriptions
  Billing
  Feature Catalogue
User Management
  Platform Users
  Tenant Users
  Customers
  Astrologers
  Registration
  KYC
  Roles & Permissions
Business Operations
  Consultations
  Bookings
  Payments
  Refunds
  Disputes
  Commissions
  Settlements
Communication
  Notifications
  Templates
  Alerts
Content Management
  CMS
  Media Library
  Videos
  Banners
  Blogs
  FAQs
Localization
  Languages
  Translations
  Regional Formats
Compliance & Security
  PII
  PCI Governance
  Privacy Policy
  Terms & Conditions
  Consent
  Retention
  Data Residency
Analytics & Insights
  Overview
  Web Analytics
  Mobile Analytics
  Customer Analytics
  Astrologer Analytics
  Business Analytics
  Geographic Analytics
  Technical Analytics
  Event Management
Reports
  Saved Reports
  Scheduled Reports
  Export History
Audit Logs
Integrations & API
Platform Settings
```

### Tenant Admin

``` text
Dashboard
Customers
Astrologers
  Applications
  KYC
  Availability
  Performance
Consultations
Bookings
Payments
Refunds
Commissions
Payouts
Wallet Operations
Staff & Users
Roles & Permissions
Notifications
Alerts
CMS & Media
  Banners
  Videos
  Pages
  Blogs
  FAQs
Languages & Translations
Regional Settings
  Countries
  Currencies
  Time Zones
  Pricing
  Tax
  Payment Gateways
Analytics
  Web
  Mobile
  Customer
  Astrologer
  Revenue
  Geographic
Reports
Audit Logs
Subscription & Billing
Privacy & Policies
Integrations
Branding & Settings
```

### Customer Mobile bottom navigation

-   Home
-   Consult
-   Astrologers
-   Horoscope
-   Profile

### Customer Web navigation

-   Home
-   Talk to Astrologer
-   Chat
-   Video Consultation
-   Horoscope
-   Kundli
-   Astrology Services
-   Articles / Videos
-   Help

### Astrologer Mobile bottom navigation

-   Dashboard
-   Requests
-   Consultations
-   Earnings
-   Profile

------------------------------------------------------------------------

## 17. Recommended Technical Architecture

Use the following as a reference architecture, not an inflexible
technology mandate.

  Layer                            Suggested technology
  -------------------------------- --------------------------------------------------------
  Customer Web                     Next.js / React
  Super Admin and Tenant Admin     Next.js / React
  Astrologer Web                   Next.js / React
  Customer and Astrologer Mobile   React Native
  Backend                          Node.js with NestJS or Express
  API                              REST and/or GraphQL where justified
  Operational database             MongoDB
  Cache and ephemeral state        Redis
  Real-time messaging              Socket.IO or managed messaging
  Audio/video                      WebRTC with a managed provider where appropriate
  Media storage                    S3-compatible object storage
  Push                             Firebase Cloud Messaging and APNs
  Payments                         Country-supported payment providers
  Analytics                        Firebase/GA4, PostHog, or equivalent
  Business reporting               Zoho Analytics or custom BI
  Event processing                 Queue such as AWS SQS
  Monitoring                       Centralized logs, metrics, traces, and crash reporting
  Deployment                       AWS, Azure, or another approved cloud

### Logical architecture

``` text
Customer Web       Customer Mobile
Astrologer Web     Astrologer Mobile
Super Admin        Tenant Admin
        \             /
         API Gateway / BFF
                |
        Authentication
                |
         Tenant Resolver
                |
      Authorization / RBAC
                |
       Configuration Service
                |
  +-------------+------------------+
  |             |                  |
Identity     Business           Platform
Services     Services           Services
  |             |                  |
Users        Booking             Tenant
Profiles     Consultation        Subscription
KYC          Chat/Call/Video     Feature Flags
Roles        Wallet/Payments     Localization
             Refunds             CMS/Media
             Commission          Notifications
                |
       Event and Integration Layer
                |
     Queue / Event Processing
                |
   +------------+----------------+
   |            |                |
Operational  Analytics        Monitoring
Database     Warehouse/BI     and Alerts
```

### Multi-tenant data isolation

-   Resolve tenant identity from a trusted domain, token claim, or
    server-side context.
-   Never trust a client-supplied tenant ID without authorization
    checks.
-   Enforce tenant scope in every backend data-access path.
-   Use tenant-scoped unique indexes where appropriate.
-   Define a strategy for shared collections, database-per-tenant, or
    hybrid isolation based on scale and regulatory needs.
-   Separate platform administration from tenant business access.
-   Test cross-tenant access prevention.
-   Keep tenant scope in background jobs, exports, events, and
    analytics.
-   Support tenant-specific encryption or residency controls if
    required.

------------------------------------------------------------------------

## 18. UX/UI Design Direction

Create a premium, modern, trustworthy astrology experience. Avoid overly
decorative or cluttered screens.

### Visual direction

-   Primary colour: deep purple, configurable per tenant.
-   Accent: warm gold, configurable per tenant.
-   Background: light neutral.
-   Cards: clean surfaces with subtle elevation.
-   Typography: Inter, Poppins, or a suitable multilingual font system.
-   Components: accessible contrast, clear hierarchy, consistent
    spacing.
-   Charts: clear labels, meaningful comparisons, and useful empty
    states.
-   Mobile: touch-friendly controls and concise navigation.
-   Web: responsive layouts with efficient tables, filters, and
    dashboards.

### Design system requirements

-   Design tokens for colour, typography, spacing, radius, elevation,
    and breakpoints.
-   Reusable buttons, forms, inputs, tables, cards, dialogs, tabs,
    filters, charts, and navigation.
-   Loading, empty, error, success, disabled, and permission-denied
    states.
-   Responsive behaviour.
-   Accessibility and keyboard navigation.
-   RTL support where required.
-   Tenant branding without breaking usability.
-   Consistent date, time, number, and currency formatting.

------------------------------------------------------------------------

## 19. Critical End-to-End Workflows to Wireframe

Create complete flow diagrams and screen-level wireframes for:

1.  New tenant onboarding.
2.  Country activation wizard.
3.  Tenant subscription purchase and renewal.
4.  Tenant branding and feature configuration.
5.  Customer registration and first login.
6.  Guest-to-registered customer conversion.
7.  Customer astrologer search and discovery.
8.  Astrologer profile to instant consultation.
9.  Scheduled consultation, rescheduling, and cancellation.
10. Chat consultation with wallet deduction.
11. Audio/video consultation and reconnect.
12. Wallet recharge and failed-payment recovery.
13. Refund request, review, and completion.
14. Astrologer registration, KYC, approval, and activation.
15. Astrologer availability and request acceptance.
16. Astrologer earnings and payout.
17. Customer complaint and dispute resolution.
18. Customer privacy request and account deletion.
19. Notification template creation and delivery.
20. Content creation, translation, approval, and publishing.
21. Analytics event capture and dashboard reporting.
22. Audit log search and investigation.
23. Subscription expiry and feature restriction.
24. Country-specific payment, tax, and policy handling.

For each workflow, define actors, preconditions, steps, validations,
business rules, success states, failure states, notifications, audit
events, and analytics events.

------------------------------------------------------------------------

## 20. Edge Cases and Non-Functional Requirements

Explicitly cover:

-   Duplicate registration and account linking.
-   OTP expiry, resend limits, and delivery failure.
-   Payment timeout, duplicate webhook, and delayed settlement.
-   Wallet race conditions and double deductions.
-   Consultation disconnect and reconnect.
-   Astrologer unavailable after customer payment.
-   Customer and astrologer time-zone differences.
-   Appointment conflicts and daylight-saving changes.
-   Partial refund and chargeback.
-   Astrologer KYC expiry.
-   Subscription expiry during an active consultation.
-   Country or currency change after a transaction.
-   Missing translations.
-   Unsupported device or app version.
-   Poor network and app backgrounding.
-   Notification opt-out and delivery failure.
-   Tenant suspension and data export.
-   Privacy deletion while records must be retained for lawful financial
    or audit reasons.
-   Analytics consent and event minimization.
-   Cross-tenant access attempts.

Define measurable targets for performance, availability, scalability,
accessibility, backup, disaster recovery, security, and support
operations. Do not invent targets without product-owner approval;
propose targets and mark them for validation.

------------------------------------------------------------------------

## 21. Deliverables Required from the Product and Design Team

Produce the following deliverables in sequence:

### Product definition

1.  Product vision and scope.
2.  Personas and role matrix.
3.  Functional module catalogue.
4.  Feature entitlement matrix.
5.  Country/region configuration matrix.
6.  Business rules and assumptions.
7.  Complete customer and astrologer journeys.
8.  Workflow diagrams.
9.  Prioritized MVP and future roadmap.

### UX/UI

1.  Information architecture and sitemap.
2.  Navigation structure for every application.
3.  Low-fidelity wireframes for all major screens.
4.  High-fidelity UI concepts.
5.  Responsive desktop, tablet, and mobile layouts.
6.  Design system and reusable components.
7.  Empty, loading, error, success, and permission states.
8.  Accessibility and localization behaviour.
9.  Clickable prototype for critical journeys.

### Engineering

1.  System context and architecture diagrams.
2.  Service/module boundaries.
3.  API catalogue and contracts.
4.  Data model and entity relationships.
5.  Tenant isolation strategy.
6.  RBAC and feature entitlement model.
7.  Configuration inheritance model.
8.  Event taxonomy and analytics data model.
9.  Payment, wallet, refund, and ledger design.
10. Security and compliance control matrix.
11. Integration catalogue.
12. Deployment, monitoring, backup, and recovery approach.

### QA and release

1.  Functional test scenarios.
2.  Role and permission tests.
3.  Cross-tenant isolation tests.
4.  Country/currency/time-zone tests.
5.  Payment and refund tests.
6.  Web and mobile compatibility tests.
7.  Accessibility tests.
8.  Performance and security tests.
9.  Analytics event validation.
10. UAT and release checklist.

------------------------------------------------------------------------

## 22. Suggested Delivery Phases

  -----------------------------------------------------------------------
  Phase                               Scope
  ----------------------------------- -----------------------------------
  1                                   Product discovery, tenant model,
                                      architecture, design system

  2                                   SaaS core, authentication, tenant
                                      management, RBAC, feature
                                      entitlements

  3                                   Region, country, currency,
                                      language, and country activation

  4                                   Customer Web and Mobile core
                                      journeys

  5                                   Astrologer registration, Astrologer
                                      Web and Mobile

  6                                   Booking, chat, audio, video, and
                                      availability

  7                                   Wallet, payments, refunds,
                                      commissions, and payouts

  8                                   CMS, media, notifications, and
                                      alerts

  9                                   Analytics, reporting, audit, and
                                      monitoring

  10                                  Compliance hardening, integrations,
                                      UAT, and rollout
  -----------------------------------------------------------------------

Prioritize an MVP after discovery. Do not assume every module must be
delivered in the first release.

------------------------------------------------------------------------

## 23. Final Instruction

Before creating screens or code:

1.  Review the complete scope and identify ambiguities.
2.  Identify missing features and operational workflows.
3.  Separate global, region, country, tenant, and user configuration.
4.  Define which features are platform-level, tenant-level,
    customer-level, and astrologer-level.
5.  Define role permissions and data visibility.
6.  Define the complete end-to-end customer and astrologer journeys.
7.  Identify regulatory and payment-provider dependencies.
8.  Create a prioritized MVP and phased roadmap.
9.  Present assumptions and decisions requiring stakeholder approval.
10. Ensure the final design is consistent across all six applications.

The final solution must be a **configurable, white-label, multi-tenant,
multi-region, multi-country Astrology SaaS platform** with Customer Web
and Mobile, Astrologer Web and Mobile, Tenant Admin, and Super Admin
experiences. It must include business operations, subscriptions,
payments, compliance, auditability, Web/Mobile analytics, and reporting
as first-class platform capabilities.


---

## 24. Configurable Cancellation, Refund, Chargeback, Discounts, Promotions and Loyalty

Add a dedicated **Commercial Policies, Promotions and Customer Loyalty** capability to the SaaS platform. These features must be configurable at global, region, country, tenant, service, customer-segment, and (where appropriate) astrologer levels.

Configuration must support inheritance and controlled overrides:

**Global defaults → Region → Country → Tenant → Service / Campaign → Eligible customer**

More specific settings may override defaults only when permitted by platform policy, legal requirements, and the tenant's subscription entitlements. Every policy or financial-rule change must be versioned, effective-dated, permission-controlled, and audited.

### 24.1 Cancellation Policy Management

Create a configurable cancellation-policy engine for instant consultations, scheduled appointments, subscriptions, and other bookable services.

#### Policy configuration

- Create multiple cancellation policies.
- Assign policies by region, country, tenant, service type, consultation type, astrologer, and customer segment.
- Define policy name, description, status, and effective dates.
- Configure customer cancellation windows.
- Configure astrologer cancellation rules.
- Configure cancellation before confirmation, after confirmation, before start, and after session start.
- Configure free-cancellation periods.
- Configure cancellation fees as fixed amounts or percentages.
- Configure minimum and maximum cancellation charges.
- Configure grace periods and exceptions.
- Configure whether the cancellation amount is returned to the original payment method, customer wallet, or split between them.
- Configure promotional-credit and bonus-credit treatment.
- Configure tax and fee adjustments where applicable.
- Configure no-show rules separately from customer cancellation.
- Configure cancellation reason lists and mandatory comments.
- Configure supporting evidence requirements.
- Configure approval requirements and escalation.
- Configure policy display and customer acknowledgement.

#### Cancellation scenarios to support

- Customer cancels before astrologer accepts.
- Customer cancels after astrologer accepts.
- Customer cancels before a scheduled appointment.
- Customer cancels after the allowed free-cancellation window.
- Astrologer cancels an accepted appointment.
- Astrologer does not join.
- Customer does not join.
- Both parties are unavailable.
- Consultation is cancelled due to platform or provider outage.
- Consultation is interrupted after it starts.
- Duplicate or incorrectly created booking.
- Cancellation initiated by support or an administrator.

#### Cancellation workflow

```text
Booking / Consultation
        |
Cancellation Requested
        |
Identify Applicable Policy
        |
Validate Time, Status and Eligibility
        |
Calculate Fees / Refundable Amount
        |
Auto-Approve or Manual Review
        |
Update Booking and Financial Ledger
        |
Initiate Refund / Wallet Credit if Eligible
        |
Notify Customer and Astrologer
        |
Record Audit and Analytics Events
```

Show the applicable cancellation terms and estimated refund before the customer confirms cancellation.

### 24.2 Refund Policy Management

Create a separate refund-policy engine. A refund is a financial outcome and must not be treated as synonymous with cancellation.

#### Refund configuration

- Full refund.
- Partial refund.
- Fixed-amount refund.
- Percentage-based refund.
- Refund to original payment method.
- Refund to customer wallet.
- Split refund, where supported.
- Refund of unused wallet balance, subject to applicable rules.
- Refund of promotional or bonus credits according to their terms.
- Refund eligibility by payment method, country, currency, tenant, and service.
- Refund time limits and claim windows.
- Automatic refund rules for eligible cases.
- Manual approval thresholds.
- Multi-level approval for high-value refunds.
- Refund processing SLA and escalation.
- Refund reason codes and evidence requirements.
- Tax and fee adjustment rules.
- Refund status and customer-facing explanations.

#### Refund reasons

- Astrologer unavailable.
- Astrologer did not join.
- Customer unable to connect.
- Audio/video technical failure.
- Consultation ended unexpectedly.
- Incorrect or duplicate payment.
- Incorrect charge.
- Booking cancelled.
- Service not delivered.
- Customer complaint upheld.
- Other tenant-approved reason.

#### Refund workflow

```text
Refund Request / System Trigger
             |
       Identify Transaction
             |
      Validate Refund Policy
             |
       Calculate Eligibility
             |
     Automatic / Manual Review
             |
       Approval or Rejection
             |
       Initiate Refund
             |
     Gateway / Wallet Update
             |
       Reconciliation Check
             |
      Customer Notification
             |
      Audit and Report Update
```

Maintain separate statuses for requested, under review, approved, rejected, initiated, processing, completed, failed, and reversed. Do not mark a gateway refund as completed until confirmed by the payment provider or reconciled through an approved process.

### 24.3 Chargeback and Payment Dispute Management

Add a dedicated chargeback and dispute module for payment-provider disputes and card-network chargebacks.

#### Features

- Chargeback and dispute case inbox.
- Import or receive disputes through provider webhooks/APIs.
- Search by payment, order, customer, tenant, gateway, and dispute reference.
- Dispute reason code and category.
- Disputed amount and currency.
- Response deadline and countdown.
- Evidence checklist.
- Evidence upload and document management.
- Consultation and booking records.
- Payment authorization and transaction references.
- Relevant customer communications.
- Refund history.
- Evidence submission status.
- Accept dispute or contest dispute.
- Submit evidence through supported provider channels.
- Track representment and outcome.
- Record fees and financial impact.
- Track win/loss and reason.
- Notify authorized tenant finance users.
- Escalate approaching deadlines.

#### Chargeback workflow

```text
Provider Dispute Received
          |
Create Dispute Case
          |
Match Payment / Customer / Tenant
          |
Notify Authorized Finance Team
          |
Collect Evidence and Transaction History
          |
Review and Decide
       /       \
   Accept     Contest
      |          |
Record Loss   Submit Evidence
      |          |
Financial     Provider Review
Adjustment       |
             Outcome Received
                  |
          Reconcile and Close
```

Do not automatically issue a second refund when a chargeback is already open. Detect duplicate financial actions and route conflicts for review. Chargeback handling must follow the relevant payment provider and card-network process.

### 24.4 Discount Management

Create a configurable discount engine that supports one-time, recurring, service-specific, and customer-specific discounts.

#### Discount types

- Fixed amount discount.
- Percentage discount.
- First consultation discount.
- First recharge discount.
- Consultation discount.
- Chat discount.
- Audio discount.
- Video discount.
- Astrologer-specific discount.
- Category or service discount.
- Wallet recharge discount.
- Subscription discount.
- Country-specific discount.
- Tenant-specific discount.
- Customer-segment discount.
- Referral discount.
- Loyalty-member discount.
- Limited-time discount.

#### Discount configuration

- Discount name and internal code.
- Description and customer-facing terms.
- Fixed amount or percentage.
- Minimum order/recharge amount.
- Maximum discount cap.
- Eligible services and consultation types.
- Eligible astrologers or categories.
- Eligible countries, regions, currencies, and tenants.
- Eligible new or existing customers.
- Customer-segment eligibility.
- Start and end date/time with time zone.
- Total redemption limit.
- Per-customer redemption limit.
- First-use or repeat-use conditions.
- Minimum spend and usage threshold.
- Combinability with other offers.
- Funding owner: platform, tenant, or shared.
- Budget cap and usage monitoring.
- Approval, activation, pause, and expiry.
- Discount calculation order and rounding rules.

### 24.5 Promo Code Management

Create a dedicated promo-code module for creating, distributing, validating, redeeming, and reporting promotional codes.

#### Promo-code capabilities

- Single-use codes.
- Multi-use public codes.
- Unique customer-specific codes.
- Bulk-generated codes.
- Referral codes.
- Campaign codes.
- Influencer or partner codes.
- Country-specific codes.
- Tenant-specific codes.
- Astrologer-specific codes.
- Welcome and first-purchase codes.
- Re-engagement codes.
- Subscription upgrade codes.

#### Promo-code rules

- Code prefix and format.
- Start and expiry date.
- Maximum total uses.
- Maximum uses per customer.
- Minimum purchase amount.
- Maximum discount.
- Eligible products and services.
- Eligible customer segments.
- Country and currency restrictions.
- New-customer-only restriction.
- One code per order/session, where configured.
- Combination and stacking rules.
- Exclusion of selected offers.
- Fraud and abuse checks.
- Code status: draft, scheduled, active, paused, expired, exhausted, or revoked.

#### Customer experience

- Enter or apply promo code at checkout.
- Validate code and show discount before payment.
- Explain why a code is invalid or ineligible without exposing sensitive fraud rules.
- Show original amount, discount, tax impact, and final payable amount.
- Remove or replace a code before payment.
- Display applied promotion in booking and payment confirmation.
- Show applicable terms and expiry.

### 24.6 Promotion and Campaign Management

Build a campaign management module for marketing teams and tenant administrators.

#### Campaign types

- Welcome campaign.
- First consultation campaign.
- Festival and seasonal campaign.
- Country launch campaign.
- Astrologer promotion.
- Service/category promotion.
- Wallet recharge campaign.
- Subscription campaign.
- Win-back campaign.
- Referral campaign.
- Loyalty-member campaign.
- Limited-time flash offer.
- Abandoned booking or checkout campaign, subject to consent and communication preferences.

#### Campaign configuration

- Campaign name, objective, and owner.
- Tenant and market scope.
- Target region and countries.
- Target language and currency.
- Target customer segments.
- Eligible services and astrologers.
- Campaign start/end date and time zone.
- Discount or promo-code association.
- Banner, image, video, and landing page.
- Web and mobile placement.
- Channel: in-app, push, email, SMS, or WhatsApp.
- Frequency limits and quiet hours.
- Budget and redemption caps.
- A/B test variants where supported.
- Approval and publishing workflow.
- Campaign performance dashboard.
- Pause, resume, and end controls.

### 24.7 Customer Loyalty Programme

Create a configurable loyalty engine to encourage repeat consultations and long-term customer engagement.

#### Loyalty programme options

- Points-based programme.
- Tier-based membership.
- Cashback or wallet reward, where permitted.
- Consultation-based rewards.
- Recharge-based rewards.
- Referral rewards.
- Birthday or anniversary rewards.
- Streak or milestone rewards.
- Subscription-linked benefits.
- Country-specific loyalty programmes.

#### Points earning rules

- Customer registration.
- First successful consultation.
- Completed eligible consultation.
- Eligible wallet recharge.
- Repeat consultation milestones.
- Referral conversion.
- Eligible campaign participation.
- Membership renewal.
- Customer anniversary or birthday campaign.

Points must only be awarded for qualifying, completed, non-reversed transactions according to the configured rules. Define whether points are earned on pre-tax or post-tax spend, and whether discounted amounts qualify.

#### Points redemption

- Redeem against eligible consultations.
- Redeem against wallet recharge where legally and commercially permitted.
- Redeem for selected services.
- Redeem for coupons or benefits.
- Minimum redemption threshold.
- Maximum percentage of order payable with points.
- Points-to-value conversion.
- Redemption limits by customer and period.
- Excluded services and countries.
- Expiry and reversal rules.

#### Loyalty tiers

Example configurable tiers:

| Tier | Example qualification | Example benefits |
|---|---|---|
| Bronze | Entry level | Basic points earning |
| Silver | Configured spend or activity | Higher points rate |
| Gold | Higher qualifying activity | Priority offers |
| Platinum | Highest qualifying activity | Premium benefits |

The tier names, qualification thresholds, benefits, and evaluation period must all be configurable. The example tiers are not mandatory defaults.

#### Loyalty administration

- Create and manage programmes.
- Define earning and redemption rules.
- Configure tiers and benefits.
- Configure point expiry.
- Configure promotional point expiry separately.
- Manual adjustment with reason and approval.
- Reverse points for refunded or charged-back purchases.
- View customer points ledger.
- View points liability and outstanding balances.
- Configure country and tenant programmes.
- Pause or close a programme with customer communication.
- Export loyalty transactions and reports.

#### Customer loyalty experience

- Loyalty dashboard.
- Current points balance.
- Tier and progress.
- Points earned and redeemed.
- Expiring points.
- Available rewards.
- Reward catalogue.
- Redemption history.
- Programme terms and conditions.
- Notifications for earned, redeemed, adjusted, and expiring points.

### 24.8 Discount, Promotion and Loyalty Financial Rules

The platform must define a clear order of calculation and funding responsibility.

Recommended calculation sequence, subject to jurisdiction and finance approval:

1. Determine eligible base price.
2. Apply eligible service or campaign discount.
3. Apply one eligible promo code if stacking is not allowed.
4. Apply permitted loyalty redemption.
5. Calculate applicable taxes and fees according to local tax rules.
6. Calculate final payable amount.
7. Record platform/tenant-funded discount allocation.
8. Record points earned only after qualifying payment/consultation conditions are met.

Do not assume this sequence is legally correct for every jurisdiction; tax and payment rules must be configurable and validated for each market.

#### Required safeguards

- Prevent duplicate promo redemption.
- Prevent concurrent double-spend of loyalty points.
- Use idempotency for redemption and payment operations.
- Lock or reserve limited-use codes during checkout where necessary.
- Release reservations after expiry or failed checkout.
- Recalculate eligibility at payment confirmation.
- Define how discounts affect astrologer earnings and platform commission.
- Define whether cancelled/refunded orders restore points or promo eligibility.
- Reverse earned points for refunds and chargebacks where policy requires.
- Maintain a complete financial and points ledger.
- Prevent discounts from creating unintended negative payable amounts.
- Define rounding and currency precision.
- Record the applied policy and rule version with each transaction.

### 24.9 Configuration Matrix

| Capability | Global Admin | Region/Country | Tenant Admin | Customer |
|---|---|---|---|---|
| Cancellation policy | Define defaults | Configure market rules | Configure permitted tenant rules | View applicable policy and request cancellation |
| Refund policy | Define platform controls | Configure regional requirements | Configure permitted refund rules | Request and track refund |
| Chargeback | Platform oversight | Regional reporting | Manage tenant cases | Receive status updates where applicable |
| Discounts | Global campaigns | Market-specific offers | Tenant discounts | View eligible discounts |
| Promo codes | Global code creation | Country restrictions | Tenant codes | Apply eligible code |
| Promotions | Global campaigns | Regional campaigns | Tenant campaigns | View and redeem offers |
| Loyalty | Define engine and controls | Regional programmes | Configure tenant programme | Earn, view, and redeem rewards |

### 24.10 Analytics and Reports for Commercial Policies

Add dashboards and reports for:

**Cancellation**
- Cancellation rate.
- Cancellation reason distribution.
- Customer vs astrologer cancellations.
- Cancellation fees.
- No-show rate.
- Cancelled bookings by country and tenant.

**Refund**
- Refund requests and completion rate.
- Refund amount and average value.
- Refund reasons.
- Refund turnaround time.
- Refunds by gateway, country, tenant, and service.
- Failed and pending refunds.

**Chargebacks**
- Dispute count and value.
- Chargeback rate using a clearly defined denominator.
- Win/loss rate.
- Dispute reason distribution.
- Evidence submission timeliness.
- Chargeback fees and financial impact.

**Discounts and promotions**
- Discount amount and funding split.
- Code creation and redemption.
- Redemption rate.
- Campaign conversion.
- Campaign revenue and attributed revenue.
- Average order value.
- New vs returning customer performance.
- Budget consumed and remaining.
- Abuse and suspicious redemption indicators.

**Loyalty**
- Points issued, redeemed, expired, and reversed.
- Outstanding points liability.
- Active loyalty members.
- Tier distribution.
- Repeat consultation rate.
- Redemption conversion.
- Incremental spend and retention comparisons where measurement is reliable.

### 24.11 Navigation Updates

Add these items to the Super Admin and Tenant Admin navigation.

```text
Commercial Policies & Growth
  Cancellation Policies
  Refund Policies
  Chargeback & Disputes
  Discount Management
  Promo Code Management
  Promotion & Campaign Management
  Loyalty Programme
    Programme Settings
    Earning Rules
    Redemption Rules
    Tiers & Benefits
    Customer Points
    Points Ledger
    Reward Catalogue
  Commercial Analytics
    Cancellation Reports
    Refund Reports
    Chargeback Reports
    Discount Reports
    Promotion Reports
    Loyalty Reports
```

### 24.12 End-to-End Workflows to Add

Add the following workflows to the wireframe and QA scope:

1. Admin creates and publishes a cancellation policy.
2. Customer views cancellation terms before booking.
3. Customer cancels a scheduled consultation.
4. System calculates a cancellation fee and refundable balance.
5. Astrologer cancellation triggers the configured customer remedy.
6. Customer submits a refund request.
7. Refund is approved, rejected, initiated, and reconciled.
8. Payment provider sends a chargeback notification.
9. Finance user reviews and submits dispute evidence.
10. Admin creates a discount and defines eligibility.
11. Marketing user creates a promo-code batch.
12. Customer applies a promo code at checkout.
13. Campaign is scheduled and published to Web and Mobile.
14. Customer earns loyalty points after an eligible completed transaction.
15. Customer redeems points during checkout.
16. Refund or chargeback reverses eligible points.
17. Loyalty tier changes after a qualifying period.
18. Expiring points trigger a permitted customer notification.
19. Admin reviews campaign budget, redemptions, and commercial performance.

---

## 25. Updated Product Navigation and Module Catalogue

Add the following modules to the master module catalogue:

| No. | Module | Key capabilities |
|---:|---|---|
| 29 | Cancellation Policy Management | Rules, eligibility, fees, exceptions, approvals |
| 30 | Refund Policy Management | Full/partial refunds, eligibility, routing, approvals |
| 31 | Chargeback & Dispute Management | Cases, evidence, deadlines, outcomes, reconciliation |
| 32 | Discount Management | Fixed, percentage, service, customer, and market discounts |
| 33 | Promo Code Management | Unique, bulk, referral, campaign, and customer-specific codes |
| 34 | Promotion & Campaign Management | Targeting, scheduling, channels, budgets, performance |
| 35 | Loyalty Programme | Points, tiers, rewards, earning, redemption, expiry |
| 36 | Commercial Analytics | Cancellation, refund, chargeback, discount, campaign, loyalty reporting |

Update the project roadmap to include discovery, UX, implementation, integration, and QA for these modules. Prioritize policy and financial-ledger foundations before launching promotions and loyalty rewards.

---

## 26. Transaction Management, Transaction History and Payment Provider Management

Add a dedicated **Transaction & Payment Operations** capability across Super Admin, Tenant Admin, Customer Web/Mobile, and Astrologer Web/Mobile. It must provide a reliable end-to-end record of every financial event, including payment attempts, successful payments, wallet movements, consultation charges, refunds, reversals, settlements, payouts, fees, taxes, and chargebacks.

Transactions must be traceable across the full lifecycle and linked to the relevant tenant, customer, astrologer, booking, consultation, wallet entry, payment provider, and settlement where applicable.

### 26.1 Transaction Management

Create a centralized transaction register with search, filtering, drill-down, exports, and role-based access.

#### Transaction types

- Customer wallet recharge.
- Consultation payment.
- Booking payment.
- Subscription payment.
- One-time service purchase.
- Promotional or campaign credit.
- Loyalty redemption.
- Wallet debit and credit.
- Consultation per-minute deduction.
- Refund.
- Partial refund.
- Payment reversal.
- Chargeback and dispute adjustment.
- Astrologer payout.
- Tenant settlement.
- Platform commission.
- Gateway processing fee.
- Tax and other permitted adjustments.

#### Transaction information

Each transaction record should support:

- Internal transaction ID.
- External payment-provider transaction/reference ID.
- Original order/payment-intent ID.
- Tenant ID and tenant name.
- Customer ID.
- Astrologer ID where relevant.
- Booking and consultation IDs where relevant.
- Transaction type and category.
- Gross amount.
- Discount and promo-code amount.
- Loyalty points applied and monetary equivalent, where applicable.
- Tax and fee breakdown.
- Net payable amount.
- Currency.
- Reporting-currency amount and recorded exchange rate, if converted.
- Payment provider and payment method.
- Transaction status.
- Initiation, authorization, capture, completion, and update timestamps.
- Failure code and safe-to-display failure description.
- Refund, reversal, dispute, and settlement references.
- Source platform: Web, Android, iOS, Admin, API, or system.
- Country, region, and tenant scope.
- Idempotency/reference key.
- Created by and updated by, where applicable.

Do not expose sensitive payment credentials, full card numbers, CVV, provider secrets, or unnecessary PII in transaction screens, logs, exports, or analytics.

### 26.2 Transaction Lifecycle and Status Management

Support a clear, provider-aware transaction state model. Example statuses include:

- Created.
- Pending.
- Requires customer action.
- Authorized.
- Captured.
- Processing.
- Successful.
- Failed.
- Cancelled.
- Expired.
- Partially refunded.
- Refund pending.
- Refunded.
- Reversed.
- Disputed.
- Chargeback received.
- Chargeback won.
- Chargeback lost.
- Settled.
- Reconciliation required.

Not every provider uses every status. Maintain a normalized platform status and preserve the provider's original status and response for troubleshooting.

#### Payment workflow

```text
Customer Checkout / Wallet Recharge
              |
       Create Order / Intent
              |
       Select Payment Provider
              |
       Provider Authorization
              |
       Capture / Confirmation
              |
     Verify Provider Response
              |
       Validate Webhook / Status
              |
       Update Transaction Ledger
              |
       Update Booking / Wallet
              |
       Notify Customer
              |
       Reconcile Settlement
```

Use server-side provider verification and signed webhook validation. Do not rely only on the browser or mobile app success redirect to confirm payment.

### 26.3 Transaction History — Customer Web and Mobile

Provide a customer-facing **Transaction History** section.

#### Customer transaction history features

- View all financial transactions.
- Filter by date range.
- Filter by transaction type.
- Filter by status.
- Filter by payment method.
- Search by transaction/reference ID.
- View recharge history.
- View consultation charges.
- View subscription payments.
- View refunds and reversals.
- View discounts and promo-code application.
- View wallet credits and debits.
- View applicable taxes and fees.
- Open transaction details.
- Download or share payment receipt/invoice where supported.
- View refund status and expected processing information supplied by the provider.
- Raise a payment support request.
- Link a transaction to the relevant booking or consultation.

#### Customer transaction detail screen

Display:
- Transaction ID.
- Date and time in customer's selected time zone.
- Transaction description.
- Related astrologer, booking, or service.
- Amount and currency.
- Discount, loyalty redemption, tax, and fee breakdown.
- Payment method in safely masked form.
- Payment provider display name.
- Transaction status.
- Refund or reversal details.
- Invoice/receipt.
- Support action.

Provide clear empty, pending, failed, and loading states. Never display a refund as completed until the relevant financial confirmation is received.

### 26.4 Astrologer Transaction and Earnings History

Provide a separate financial history for astrologers, based on their permissions and payout model.

- Consultation earnings.
- Gross consultation value.
- Platform commission.
- Taxes and permitted deductions.
- Adjustments.
- Refund-related earning reversals.
- Chargeback-related adjustments where contractually applicable.
- Net payable amount.
- Payout request history.
- Payout transaction reference.
- Settlement status.
- Date and consultation filters.
- Downloadable statements.

Do not expose customer payment credentials or unrelated customer financial information to astrologers.

### 26.5 Tenant Admin Transaction Management

Tenant administrators and authorized finance users should be able to:

- View transactions belonging to their tenant.
- Search by transaction, customer, astrologer, booking, consultation, and provider reference.
- Filter by date, status, country, currency, type, and payment provider.
- Inspect payment attempts and failure reasons.
- View wallet ledger references.
- Track refunds and chargebacks.
- View provider settlement and reconciliation status.
- Export permitted financial records.
- Raise reconciliation exceptions.
- Review transaction audit history.

Tenant administrators must not access another tenant's transactions.

### 26.6 Super Admin Global Transaction Management

Super Admin should have a global transaction console with authorized drill-down:

- Global transaction overview.
- Tenant-wise transactions.
- Region- and country-wise transactions.
- Provider-wise transactions.
- Currency-wise transactions.
- Successful, failed, pending, and reversed transactions.
- Wallet and consultation transactions.
- Refund and chargeback transactions.
- Subscription transactions.
- Commission and payout transactions.
- Settlement and reconciliation status.
- Suspicious or duplicate transaction indicators.
- Transaction exception queue.
- Export and audit history.

Sensitive actions such as manual adjustments, reversals, and refund approvals must use strict permissions, reason codes, approval controls, and immutable audit records.

### 26.7 Payment Provider Management

Create a dedicated **Payment Provider Configuration** module. Support multiple payment providers and provider accounts, with routing by tenant, region, country, currency, payment method, transaction type, and availability.

Potential providers should be selected based on business registration, supported markets, currency support, settlement requirements, and provider approval. Integrations are examples, not assumptions of availability.

Examples of providers to evaluate:
- Razorpay.
- Cashfree.
- Stripe.
- PayPal.
- Other approved local or regional payment providers.

#### Provider configuration

- Provider name and provider type.
- Supported countries and regions.
- Supported currencies.
- Supported payment methods.
- Tenant availability.
- Transaction types supported.
- Merchant/account identifier.
- Public/client identifier where applicable.
- Secret credentials stored in a secure secrets manager.
- Environment: sandbox/test or production.
- API base URL and version where configurable.
- Webhook endpoint and signing-secret reference.
- Enabled/disabled status.
- Priority and routing order.
- Transaction limits.
- Minimum and maximum transaction amount.
- Provider fee configuration for reporting.
- Settlement currency and settlement schedule.
- Refund support and partial-refund support.
- Recurring/subscription payment support.
- 3-D Secure or other authentication support where applicable.
- Health status and last successful check.
- Credential expiry/rotation reminders.
- Provider integration version.
- Created/updated audit history.

Never store provider secrets as plain text in application configuration or expose them in the UI after saving. Use a secrets manager or equivalent secure credential vault and show only masked metadata.

#### Provider routing and fallback

- Select provider based on country, currency, payment method, tenant, and transaction type.
- Configure provider priority and availability.
- Configure fallback only where the payment operation is safe and provider rules permit it.
- Do not retry a payment blindly after an uncertain timeout; first determine whether the original transaction was authorized or captured.
- Prevent duplicate charges through idempotency and transaction-status verification.
- Allow administrators to pause a provider.
- Display provider health and incident alerts.
- Maintain routing decision logs.
- Support controlled testing before production activation.

#### Provider setup workflow

```text
Add Payment Provider
        |
Select Provider and Market
        |
Configure Supported Currencies
        |
Add Credentials to Secrets Manager
        |
Configure Webhook and Verification
        |
Run Sandbox Tests
        |
Validate Payment / Refund / Status Flows
        |
Finance and Technical Approval
        |
Activate for Selected Tenants / Countries
        |
Monitor Health and Reconciliation
```

### 26.8 Payment Methods and Checkout Configuration

Configure payment methods independently from payment providers.

Potential methods, subject to market/provider support:
- UPI.
- Credit and debit cards.
- Net banking.
- Bank transfer.
- Supported digital wallets.
- Local payment methods.
- Provider-supported recurring payment methods.

Allow configuration of:
- Payment method availability by country and currency.
- Display order at checkout.
- Tenant enablement.
- Minimum/maximum amounts.
- Authentication requirements.
- Customer-facing labels and icons.
- Provider mapping.
- Temporary maintenance/disablement.
- Payment-method success and failure analytics.

### 26.9 Webhooks, Callbacks and Payment Reliability

Build a reliable integration layer for provider notifications.

- Validate webhook signatures.
- Verify event origin and provider account.
- Store provider event ID and processing status.
- Process events idempotently.
- Handle duplicate and out-of-order webhooks.
- Retry transient processing failures.
- Move repeated failures to a review/dead-letter queue.
- Maintain webhook delivery and processing logs.
- Re-fetch transaction status from provider where appropriate.
- Reconcile app/browser return status with server-side provider status.
- Alert on delayed, missing, invalid, or failed webhooks.
- Never trust client-side payment success as the sole source of truth.

### 26.10 Reconciliation and Settlement Management

Add a dedicated reconciliation area.

- Import or retrieve provider settlement reports.
- Match internal transactions to provider transactions.
- Match captured payments to settlements.
- Match refunds and reversals.
- Match gateway fees and taxes.
- Identify missing, duplicate, delayed, or mismatched records.
- Track settlement batch and payout references.
- Support manual review and resolution notes.
- Record reconciliation status and reviewer.
- Maintain period-close reports.
- Export reconciliation exceptions.
- Preserve source files and processing audit trail according to retention policy.

### 26.11 Transaction Security and Financial Controls

- Use idempotency keys for payment creation, capture, refund, and wallet operations.
- Use an immutable financial ledger with compensating entries rather than editing completed financial records.
- Ensure wallet balance updates are atomic and concurrency-safe.
- Enforce server-side authorization and tenant isolation.
- Validate amount, currency, order, and provider references server-side.
- Protect against replay, duplicate webhook, and callback tampering.
- Use maker-checker approvals for high-risk actions.
- Require reason codes for manual adjustments.
- Keep secrets out of logs and exports.
- Apply data minimization and retention rules.
- Reconcile financial records regularly.
- Test timeout, retry, partial capture, partial refund, duplicate event, and provider outage scenarios.

### 26.12 Transaction and Provider Analytics

Add the following metrics and reports:

**Transaction analytics**
- Transaction count and value.
- Successful, failed, pending, and reversed transactions.
- Transaction success rate.
- Average transaction value.
- Transaction volume by tenant, country, currency, and platform.
- Transaction type distribution.
- Payment method distribution.
- Duplicate and exception indicators.

**Payment provider analytics**
- Provider transaction volume.
- Provider success and failure rates.
- Provider response time.
- Provider availability and health.
- Failure reasons and provider error codes.
- Provider fees.
- Refund support and refund completion performance.
- Settlement delays.
- Country/currency/provider performance comparison.

**Transaction history and finance reports**
- Customer transaction history.
- Astrologer earnings and payout history.
- Tenant transaction statement.
- Wallet ledger.
- Refund and reversal report.
- Subscription payment report.
- Provider settlement report.
- Reconciliation exception report.
- Commission and fee report.
- Chargeback transaction report.

### 26.13 Updated Navigation

Add the following navigation items.

**Super Admin**

```text
Payments & Finance
  Transaction Management
  Transaction History
  Payment Providers
  Payment Methods
  Provider Routing
  Payment Attempts
  Webhook Logs
  Refunds
  Chargebacks & Disputes
  Wallet Ledger
  Commissions
  Astrologer Payouts
  Tenant Settlements
  Reconciliation
  Provider Analytics
  Financial Reports
```

**Tenant Admin**

```text
Finance
  Transaction Overview
  Transaction History
  Payment Attempts
  Payment Provider Settings (permitted scope)
  Payment Methods
  Wallet Transactions
  Refunds
  Chargebacks & Disputes
  Commissions
  Astrologer Payouts
  Settlements
  Reconciliation
  Financial Reports
```

**Customer Web and Mobile**

```text
My Account
  Wallet
  Transaction History
  Payment Methods (only where securely supported)
  Recharge History
  Consultation Charges
  Subscription Payments
  Refund History
  Receipts & Invoices
  Payment Support
```

**Astrologer Web and Mobile**

```text
Earnings
  Transaction History
  Consultation Earnings
  Commission Breakdown
  Adjustments
  Payout History
  Settlement Statements
```

### 26.14 End-to-End Workflows to Add

Add these workflows to product wireframes, API design, and QA:

1. Super Admin registers a payment provider for a country.
2. Technical user configures credentials securely and validates a webhook.
3. Finance/admin tests a provider in sandbox mode.
4. Authorized administrator activates the provider for selected tenants.
5. Customer selects a payment method and completes checkout.
6. Provider authorizes/captures a payment and sends a webhook.
7. Backend verifies the provider event and updates the transaction ledger.
8. Customer views the transaction in Web and Mobile history.
9. Customer receives a receipt and payment notification.
10. Payment times out and the system verifies status before any retry.
11. Duplicate webhook is received and safely ignored.
12. Provider becomes unavailable and eligible traffic is routed according to approved fallback rules.
13. Tenant finance user reviews a failed or pending transaction.
14. Customer requests a refund against a transaction.
15. Refund is processed and appears in customer and admin transaction history.
16. Provider settlement file is reconciled with internal transactions.
17. Reconciliation mismatch is assigned and resolved.
18. Astrologer reviews consultation earnings and payout transactions.
19. Super Admin reviews provider performance by country and currency.
20. Admin exports a permission-controlled transaction report.

---

## 27. Updated Product Module Catalogue — Transaction and Provider Additions

| No. | Module | Key capabilities |
|---:|---|---|
| 37 | Transaction Management | Central transaction register, status lifecycle, search, drill-down |
| 38 | Transaction History | Customer, astrologer, tenant, and platform financial history |
| 39 | Payment Provider Management | Provider accounts, credentials, countries, currencies, enablement |
| 40 | Payment Method Management | Market-specific payment methods and checkout configuration |
| 41 | Provider Routing & Fallback | Rules, priorities, health checks, routing audit |
| 42 | Webhook & Callback Management | Signature validation, retries, idempotency, event logs |
| 43 | Settlement & Reconciliation | Provider reports, matching, exceptions, period close |
| 44 | Transaction & Provider Analytics | Success rates, fees, latency, provider and market reports |

Update all product navigation, permissions, configuration matrices, workflows, API requirements, data models, analytics events, audit requirements, and QA scenarios to include these modules.


---

# 28. Professional Technology Stack and Architecture

## 28.1 Reference Stack

| Layer | Technology | Scope |
|---|---|---|
| Web | Next.js, React, TypeScript | Super Admin, Tenant Admin, Customer Web, Astrologer Web |
| Backend | Node.js, TypeScript, NestJS (recommended) or governed Express | Modular APIs and business workflows |
| Database | MongoDB | Tenant-aware operational data |
| Mobile | React Native, TypeScript | Customer and Astrologer apps on iOS and Android |
| Authentication | OAuth 2.0 / OpenID Connect, Google Sign-In, first-party auth | Identity, federation and sessions |
| Push | Firebase Cloud Messaging (FCM), APNs integration | Android, iOS and supported web push |
| Email | SendGrid | Transactional and lifecycle email |
| SMS | Country-appropriate SMS provider | OTP and transactional SMS |
| WhatsApp | Official WhatsApp Business Platform / approved provider | Opt-in business messaging |
| Audio/video | WebRTC or managed real-time communications provider | Live consultations |
| Cloud | Google Cloud Platform (GCP) | Hosting, networking, CI/CD, secrets, storage and monitoring |
| Cache/queue | Redis, Pub/Sub and/or Cloud Tasks | Cache and asynchronous processing |

Provider availability and legal suitability must be checked for every target country. Keep all external providers behind adapters so they can be replaced without changing core domain logic. SendGrid is an email service; do not treat it as the SMS, WhatsApp or video provider.

## 28.2 Next.js / React Web Structure

Create separate web applications or independently deployable route groups for:
- `super-admin-web`
- `tenant-admin-web`
- `customer-web`
- `astrologer-web`

Recommended monorepo:

```text
apps/
  super-admin-web/
  tenant-admin-web/
  customer-web/
  astrologer-web/
packages/
  ui/
  design-tokens/
  forms/
  validation/
  api-client/
  auth/
  tenant-context/
  permissions/
  localization/
  analytics/
  feature-flags/
  shared-types/
  utilities/
tooling/
  eslint/
  typescript/
  test-config/
```

Suggested feature-oriented web structure:

```text
src/
  app/
  modules/
    authentication/
    dashboard/
    customers/
    astrologers/
    bookings/
    consultations/
    chat/
    audio-video/
    horoscope/
    kundli/
    wallet/
    transactions/
    subscriptions/
    promotions/
    loyalty/
    refunds/
    taxation/
    reports/
    cms/
    notifications/
    settings/
  components/
    shared/
    layout/
    navigation/
  lib/
    api/
    auth/
    tenant/
    permissions/
    localization/
    analytics/
  providers/
  middleware/
  styles/
  types/
```

Use Next.js server/client components intentionally, server-side authorization, typed API clients, schema validation, responsive accessible UI, SEO for public customer/astrologer pages, localization, tenant branding, and consistent loading/error/empty states. Never rely on hiding UI controls as an authorization mechanism. Keep secrets out of browser bundles.

## 28.3 Node.js Backend – Professional Modular Structure

Use TypeScript and a modular architecture. A modular monolith is a strong starting point; extract independently scalable services only when justified by scale, team ownership or regulatory boundaries.

```text
backend/
  src/
    main.ts
    app.module.ts
    common/
      constants/
      decorators/
      dto/
      enums/
      errors/
      filters/
      guards/
      interceptors/
      middleware/
      pipes/
      policies/
      serializers/
      utils/
    config/
      app.config.ts
      database.config.ts
      auth.config.ts
      cloud.config.ts
      provider.config.ts
      validation/
    infrastructure/
      database/
      cache/
      queue/
      storage/
      email/
      sms/
      whatsapp/
      push/
      video/
      payment-providers/
      analytics/
      observability/
      secrets/
    modules/
      platform/
        tenants/
        tenant-onboarding/
        subscriptions/
        entitlements/
        feature-flags/
      identity/
        authentication/
        oauth/
        users/
        sessions/
        devices/
        roles/
        permissions/
      geography/
        regions/
        countries/
        states/
        cities/
        currencies/
        timezones/
        languages/
        tax-regions/
      customers/
      astrologers/
        registration/
        kyc/
        skills/
        availability/
        earnings/
        payouts/
      catalog/
        astrology-services/
        pricing/
      consultations/
        bookings/
        scheduling/
        chat/
        audio/
        video/
        session-billing/
      astrology/
        horoscope/
        kundli/
        matching/
        panchang/
        reports/
      commerce/
        wallet/
        transactions/
        payments/
        refunds/
        disputes/
        commissions/
        settlements/
        reconciliation/
        discounts/
        promo-codes/
        campaigns/
        loyalty/
      taxation/
        tax-rules/
        tax-calculation/
        tax-invoices/
        tax-reporting/
      communications/
        notification-center/
        templates/
        email/
        sms/
        push/
        whatsapp/
      content/
        cms/
        media/
        blogs/
        videos/
        faqs/
      support/
        tickets/
        complaints/
        moderation/
      analytics/
        events/
        dashboards/
        reports/
      compliance/
        consent/
        privacy/
        retention/
        audit/
      integrations/
        webhooks/
        external-apis/
    events/
      domain-events/
      integration-events/
    jobs/
      schedulers/
      consumers/
      handlers/
    health/
    migrations/
    seeds/
    tests/
```

Each module owns its domain models, repository interfaces, DTOs/schemas, application services/use cases, business policies, controllers, events, authorization requirements and tests. Keep controllers thin. Modules communicate through explicit interfaces or domain/integration events; avoid reaching into another module's internal collections.

Backend standards:
- Version APIs (for example `/api/v1`) and publish OpenAPI/Swagger documentation.
- Validate all inputs; never trust client-provided tenant IDs, roles, prices, tax, discounts, wallet balances or payment status.
- Apply tenant and geographic scope to APIs, jobs, exports, webhooks and analytics.
- Use consistent pagination, filtering, sorting, error contracts, correlation IDs and idempotency keys.
- Use atomic operations/transactions for wallet, payment, commission and ledger workflows.
- Implement reliable event delivery, retries, dead-letter handling and webhook signature validation.
- Add rate limiting, secure headers, request limits, health checks, structured logs, metrics and traces.
- Test tenant isolation and role boundaries on every protected domain.

## 28.4 MongoDB Professional Data Structure

Organize collections by domain ownership. Example collection groups:

- Platform: `tenants`, `tenant_plans`, `tenant_entitlements`, `feature_flags`.
- Identity: `users`, `user_profiles`, `roles`, `permissions`, `user_sessions`, `devices`, `oauth_accounts`.
- Geography: `regions`, `countries`, `states`, `cities`, `currencies`, `exchange_rates`, `timezones`, `tax_regions`.
- Astrologers: `astrologers`, `astrologer_kyc`, `astrologer_skills`, `astrologer_availability`.
- Consultation: `bookings`, `consultations`, `consultation_sessions`, `chat_messages`, `call_events`.
- Finance: `wallet_accounts`, `wallet_ledger`, `transactions`, `payment_attempts`, `refunds`, `commissions`, `payouts`, `settlements`, `tax_invoices`.
- Commercial: `discount_rules`, `promo_codes`, `campaigns`, `loyalty_accounts`, `loyalty_ledger`.
- Content: `content_pages`, `media_assets`, `blogs`, `videos`, `translations`.
- Communications: `notification_templates`, `notification_jobs`, `notification_delivery_logs`, `consent_records`.
- Governance: `audit_logs`, `webhook_events`, `integration_logs`, `data_retention_jobs`.

Every tenant-owned document must have a trusted tenant scope. Design compound indexes around actual query patterns, often with `tenantId` included; enforce tenant-scoped uniqueness. Clearly distinguish platform-global data from tenant-owned data. Avoid unbounded embedded arrays for chat, transactions and audit history. Define schema migrations, retention, backups, restore tests and data residency. Choose shared database, database-per-tenant or hybrid isolation based on security, scale and jurisdiction.

## 28.5 React Native – iOS and Android

Deliver Customer and Astrologer mobile applications for both iOS and Android, using TypeScript and shared packages where appropriate.

```text
mobile/
  apps/
    customer-app/
    astrologer-app/
  packages/
    ui/
    navigation/
    api-client/
    auth/
    tenant-context/
    notifications/
    localization/
    analytics/
    secure-storage/
    call-management/
    shared-types/
  native/
    ios/
    android/
```

Support platform-specific permissions, push notifications, deep/universal links, secure token storage using Keychain/Keystore-backed storage, app links, foreground/background/terminated states, network recovery, interrupted consultation recovery, crash reporting, app version controls and staged releases. Follow Apple and Google rules for background execution, calls, subscriptions and payment flows. Test on real devices and supported OS versions.

## 28.6 Firebase – Push Notifications and App Lifecycle

Use Firebase Cloud Messaging for Android and supported web push, with APNs configuration for iOS. Support customer and astrologer apps plus supported web clients.

Capabilities:
- Device/browser token registration, refresh, invalid-token cleanup and multi-device support.
- Tenant-, role-, country-, language- and preference-aware notification routing.
- Templates, localization, scheduling, deep links, categories, delivery logs and retry handling.
- Booking, consultation, payment, wallet, refund, payout, security and support notifications.
- User preferences, quiet hours, consent and opt-out where applicable.
- Separate development, staging and production Firebase projects.
- Server-side token validation if Firebase Authentication is used.

Implement actionable notifications in the Android notification shade and iOS Notification Center, including grouping, badges and actions where supported by the platform. Do not infer that a notification was seen just because it was accepted by a provider.

“Background App Watch” must mean disclosed, privacy-respecting app lifecycle and operational telemetry (such as foreground/background transitions, crash events, push-token health, network state and consultation connection state), not covert surveillance. Do not rely on continuous background execution or attempt to bypass iOS/Android restrictions. Use push, approved background tasks and foreground services only for permitted, user-visible purposes. For active calls, follow platform call/background execution policies.

## 28.7 Communications – SendGrid, SMS, WhatsApp and Video

Create a centralized Communications module with provider adapters, templates, consent, routing, delivery tracking and fallback policies.

**SendGrid / Email**
- Verification and account emails, security alerts, booking confirmations, reminders, receipts, invoices, refund updates, subscription notices, astrologer onboarding and support updates.
- Marketing email only with required consent and unsubscribe controls.

**SMS**
- Integrate an appropriate SMS provider for each target country.
- Support OTP, booking reminders, payment/refund status and critical security alerts.
- Apply country-specific sender ID, template registration, consent and delivery requirements.
- Do not assume SendGrid offers SMS in every market.

**WhatsApp**
- Use the official WhatsApp Business Platform or an approved provider.
- Support approved templates, booking reminders, consultation updates and support conversations.
- Manage opt-in, opt-out, template approval, message-window restrictions and delivery status.

**Audio/video**
- Use WebRTC or a managed real-time communications provider, not SendGrid.
- Create rooms and short-lived participant tokens on the backend.
- Enforce tenant, customer and astrologer authorization.
- Support accept/reject, join/leave, session state, network quality, reconnect and termination.
- Use server-authoritative session duration for billing.
- Recording is disabled by default unless a lawful, explicit and consented use case is approved.

Define `EmailProvider`, `SmsProvider`, `WhatsAppProvider`, `PushProvider` and `VideoProvider` interfaces. Normalize provider responses and errors; implement retries, rate limits, idempotency where supported, callbacks and health checks. Store credentials only in GCP Secret Manager.

## 28.8 GCP Deployment Architecture

Use GCP with infrastructure as code and isolated environments. Candidate services, subject to architecture and region validation:
- Cloud Run or GKE for containerized Node.js APIs and web workloads.
- Cloud Load Balancing and Cloud Armor for ingress and protection.
- Artifact Registry for images.
- Cloud Build or approved CI/CD for build and deployment.
- MongoDB Atlas on GCP or an approved MongoDB deployment, validating region, private connectivity, backups and residency.
- Memorystore for Redis where suitable.
- Pub/Sub and/or Cloud Tasks for events and background jobs.
- Cloud Storage for private media, documents and exports with signed URLs and lifecycle policies.
- Secret Manager and Cloud KMS for secrets and keys.
- Cloud Logging, Monitoring, Error Reporting and Trace for observability.
- Cloud DNS and managed TLS certificates.
- Approved backup and disaster-recovery mechanisms.

Maintain separate development, QA, staging/UAT and production environments/projects, secrets, databases, buckets, Firebase projects and provider credentials. CI should run linting, type checks, unit/integration tests, security/dependency scans and builds. CD should use approval gates, smoke tests, health checks and rollback. Define RTO/RPO, backup schedules, restore tests, incident response and cost budgets.

## 28.9 Authentication – OAuth 2.0 / OIDC / Google Sign-In

Implement centralized identity across all six applications:
- First-party email/phone authentication and OTP where enabled.
- OAuth 2.0 / OpenID Connect federation.
- Google Sign-In for web, iOS and Android.
- Additional identity providers only after approval.
- MFA for privileged roles and step-up authentication for sensitive actions.

Google sign-in requirements:
- Register authorized web origins, redirect URIs, iOS bundle IDs and Android package/signing fingerprints.
- Use Authorization Code with PKCE where appropriate and official mobile SDKs.
- Validate ID token signature, issuer, audience, expiry and nonce/state as applicable on the backend.
- Map provider identities to an internal immutable user ID; do not use email as the only permanent identity key.
- Request minimum scopes; basic sign-in should not request unrelated Google API access.
- Handle account linking, duplicate identities, revoked access, cancellation and provider outages.
- Store confidential secrets in GCP Secret Manager; never ship client secrets in mobile or browser code.

OAuth authenticates identity; it does not grant tenant membership, application roles or business permissions. Enforce RBAC, tenant scope and feature entitlements server-side. Use short-lived access tokens, secure refresh-token rotation/revocation, device/session inventory and remote logout. Audit privileged sign-ins and sensitive identity changes.

---

# 29. Configurable Business Logic and Rule Engine

Build a versioned, auditable business-rule layer so regional, country, tenant and service variations do not require hard-coded application changes.

## 29.1 Rule Inheritance

Default precedence:
**Platform defaults → Region → Country → State/Province or local jurisdiction → Tenant override → Service-specific rule → Eligible customer/astrologer segment**

Each rule must declare whether inheritance/override is allowed, permitted configurators, approval requirements, effective dates, version, scope, fallback behaviour and whether it applies prospectively or retroactively. Tenant overrides must never bypass mandatory legal, tax, security or platform controls.

## 29.2 Configurable Business Domains

Include rules for:
- Customer/astrologer eligibility, registration, KYC and age requirements.
- Astrology service catalogue, pricing, minimum charge, duration and billing increments.
- Availability, booking windows, queue rules, request expiry and no-shows.
- Cancellation, rescheduling, refunds, disputes and complaint escalation.
- Wallet recharge, balance types, promotional credit expiry and debit priority.
- Discounts, promo codes, referral rewards, loyalty points and stacking.
- Commissions, platform fees, astrologer earnings and payout thresholds.
- Subscription plans, renewals, grace periods, suspension and entitlements.
- Notification timing, quiet hours, channels and fallback.
- Country/tenant content, languages, legal documents and service availability.
- Fraud thresholds, transaction limits, velocity checks and manual review.
- Consent, data retention, privacy and deletion workflows.
- Tax calculation, invoices, withholding and reporting, subject to local professional validation.

## 29.3 Rule Evaluation and Governance

Evaluate rules server-side using deterministic, versioned context. Persist the applied rule version and calculation inputs for price, tax, commission, cancellation fee and refund decisions. Provide draft, simulation/preview, conflict detection, approval, scheduled activation, rollback and audit history. Cache only with version-aware invalidation. Never execute arbitrary administrator-supplied code as a rule.

---

# 30. Region- and Country-Based Tax Management

Tax is a first-class configurable domain, not a hard-coded percentage. Tax treatment depends on jurisdiction, service classification, seller/platform role, customer location, registration status, transaction date and applicable law. Each country tax pack must be reviewed by qualified local tax professionals before activation.

## 30.1 Tax Jurisdiction Hierarchy

Support:
- Global governance/defaults.
- Region or economic zone.
- Country.
- State/province/territory or equivalent subdivision.
- City/local jurisdiction where applicable.
- Tenant legal entity and tax registrations.
- Service category and transaction type.

Administrative levels differ by country; model them as configurable jurisdiction relationships, not a fixed country/state/city assumption.

## 30.2 Tax Rule Configuration

Support:
- Jurisdiction and jurisdiction code.
- Tax name/type and applicable legal entity.
- Tax registration requirements and protected registration identifiers.
- Customer type, location determination and place-of-supply inputs.
- Service/product category and transaction type.
- Percentage, fixed, tiered or compound rates where legally applicable.
- Inclusive/exclusive pricing and taxable base.
- Discount, promotion and loyalty treatment.
- Exempt, zero-rated, out-of-scope and reverse-charge handling where applicable.
- Registration thresholds and effective dates.
- Rounding method/precision.
- Invoice/credit-note requirements and numbering series.
- Reporting codes, reporting periods, version, status and approval.

Never assume the same rate applies to every astrology service or country.

## 30.3 Tax Calculation Workflow

1. Identify the legal seller and applicable tenant entity.
2. Identify transaction type and service classification.
3. Determine legally relevant customer location/place of supply.
4. Resolve jurisdiction and tax rule effective on the transaction date.
5. Determine taxable base and permitted discount treatment.
6. Calculate tax components and rounding.
7. Calculate payable amount and itemized breakdown.
8. Persist the calculation snapshot and rule version with the transaction.
9. Generate the required invoice, receipt or credit note.
10. Include the result in tax reports and financial reconciliation.

Backend calculation is authoritative; never trust a tax amount sent by the browser or mobile app.

## 30.4 Country Tax Packs and Readiness

Provide configurable country packs rather than embedding country assumptions. For India, support configurable GST-related fields, state/UT jurisdiction, registration, place-of-supply inputs, invoice/credit-note requirements and reporting fields. The actual tax treatment for each service/business model must be validated by an Indian tax professional. Other countries may require VAT, GST, sales tax, withholding or other regimes, each subject to local review.

Do not activate a country tax pack until required registrations, rules, invoice settings and legal review are complete. These are platform configuration capabilities, not legal advice.

## 30.5 Tax Screens and Controls

**Super Admin:** global tax governance, country tax packs, rule versioning/approval, readiness and exception reports.

**Tenant Admin:** legal entity and registration settings, permitted service tax mapping, invoice details/numbering, tax reports and exports. Restrict changes by role and maker-checker approval.

**Customer:** itemized tax display where required, invoice/receipt and credit-note access.

**Astrologer:** relevant earnings/payout tax or withholding breakdowns and legally required documents.

Preserve the original tax snapshot on historical transactions. Refunds and credit notes must adjust tax against the original transaction and applicable rules. Separate platform revenue, tenant revenue, astrologer earnings, gateway fees, tax collected and tax withheld. Reconcile transactions, invoices, refunds, credit notes, settlements and tax reports. Maintain immutable audit events and flag missing/expired registrations or unclassified services.

---

# 31. Updated Technical Module Catalogue and Roadmap

| Domain | Modules | Applications |
|---|---|---|
| Web | Next.js/React app shell, shared UI, feature packages | All web portals |
| Backend | Node.js modular backend, API/BFF, domain modules | All applications |
| Data | MongoDB schemas, indexes, migrations, tenant isolation | Backend |
| Mobile | React Native customer/astrologer iOS and Android apps | Customer, Astrologer |
| Firebase | Push token/device management, notification delivery, lifecycle telemetry | Web, iOS, Android |
| Communications | Email, SMS, WhatsApp, push templates and delivery logs | All applications |
| Real-time | Audio/video session orchestration and provider adapters | Customer, Astrologer |
| Cloud | GCP environments, CI/CD, secrets, storage, monitoring, DR | Platform |
| Identity | OAuth/OIDC, Google Sign-In, MFA, sessions, account linking | All applications |
| Business rules | Inheritance, simulation, approvals, versioning and audit | Super Admin, Tenant Admin |
| Geography | Region, country, subdivision and local jurisdiction configuration | Super Admin, Tenant Admin |
| Taxation | Jurisdictions, tax rules, calculation, invoices, credit notes and reporting | Super Admin, Tenant Admin, Customer, Astrologer |

Implementation roadmap additions:
1. Finalize architecture decisions, repository strategy and module boundaries.
2. Establish GCP landing zone, environments, CI/CD, secrets and observability.
3. Implement identity, OAuth/Google Sign-In and tenant-aware authorization.
4. Implement geography, country activation, business-rule inheritance and tax foundations.
5. Scaffold Next.js web applications and React Native iOS/Android applications.
6. Implement Node.js domain modules and MongoDB schema/index governance.
7. Integrate Firebase push and compliant lifecycle telemetry.
8. Integrate email, country-specific SMS, WhatsApp and real-time video provider adapters.
9. Validate tax, finance, transaction and reconciliation end-to-end.
10. Complete security, performance, accessibility, disaster recovery and country-by-country launch readiness.
