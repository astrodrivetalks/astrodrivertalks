# Astro Drive Talks

Multi-tenant astrology SaaS. Specs: `astrology_saas_master_prompt_complete.md`, `astrology-mongodb-architecture-2027.md`.

| Folder | Stack | Status |
|---|---|---|
| `Backend/` | Node.js, Express 5, TypeScript, Mongoose (MongoDB Atlas) | Auth, RBAC, 30 admin modules, wallet/ledger, bookings, refunds, content, support |
| `Frontend/` | Next.js 16, React 19, Tailwind 4 | Customer website + admin portal (`/admin`) |
| `Native_App/customer-app/` | Expo / React Native, TypeScript | Scaffold + API client |

**Payments are simulated** (demo provider marks recharges successful). Replace with a real provider and signed webhooks before launch.

## Run locally

```bash
# 1. Backend (copy .env.example -> .env and fill in MongoDB + JWT secret)
cd Backend
npm install
npm run db:indexes     # create collections + indexes (safe to re-run)
npm run db:seed        # rasis, planets, nakshatras, houses, permissions, default tenant + roles
ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run db:create-admin   # first super admin
DEMO_CUSTOMER_PASSWORD=... npm run db:seed-demo              # optional demo data (refuses in production)
npm run dev            # http://localhost:4000

# 2. Web (copy .env.example -> .env.local)
cd Frontend && npm install && npm run dev   # site http://localhost:3000 · admin http://localhost:3000/admin

# 3. Mobile
cd Native_App/customer-app && npm install && npx expo start
```

## Sign-in with a one-time code

- **Phone:** Firebase Auth sends and checks the SMS code in the browser; the backend verifies the Firebase ID token (`firebase-admin`) and issues its own session. Set `FIREBASE_*` in `Backend/.env` (service account) and `NEXT_PUBLIC_FIREBASE_*` in `Frontend/.env.local` (web app config), and enable the Phone provider in the Firebase console.
- **Email:** Firebase has no email-code sign-in, so the backend issues 6-digit codes (HMAC-hashed, 10-minute expiry, 5 attempts, 60 s resend cooldown, 5 per hour) and sends them over `SMTP_URL`. Without SMTP in development, set `OTP_DEV_ECHO=true` to see codes on screen.
- Codes sign in customers and astrologers only; staff accounts keep password login.

## API (v1)

All tenant-scoped routes resolve the tenant from the `x-tenant` header (slug) or the request domain.

| Method | Path | Auth |
|---|---|---|
| GET | `/health` | – |
| GET | `/api/v1/master/{zodiac-signs,planets,nakshatras,houses}` | – |
| POST | `/api/v1/auth/register` · `/login` · `/refresh` | – |
| POST | `/api/v1/auth/otp/email/send` · `/otp/email/verify` (email code) · `/auth/firebase` (phone, Firebase ID token) · GET `/otp/config` | – |
| POST | `/api/v1/auth/logout` · GET `/api/v1/auth/me` | Bearer |
| GET/POST | `/api/v1/birth-profiles` | Bearer |
| GET/PATCH/DELETE | `/api/v1/birth-profiles/:id` | Bearer |
| GET | `/api/v1/public/{astrologers,astrologers/:slug,horoscopes,banners,faqs,services,pages/:slug}` | – |
| GET/POST | `/api/v1/me/{wallet,wallet/ledger,wallet/promo-check,wallet/recharge,transactions,consultations,tickets}` | Bearer |
| POST | `/api/v1/me/consultations/:id/{cancel,review}` · `/me/tickets/:id/messages` | Bearer |
| GET | `/api/v1/admin/dashboard` | Bearer (staff) |
| GET/POST/PATCH/DELETE | `/api/v1/admin/:resource[/:id]` (30 resources, permission `MODULE.ACTION`) | Bearer (staff) |
