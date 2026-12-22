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

## How the website talks to the API

- **Signed-in areas call the API from the browser.** Login, register, OTP, account, wallet, booking and all of `/admin` call `NEXT_PUBLIC_API_BASE_URL` directly, so the calls show in DevTools → Network.
- **Public pages are rendered on the server.** Home, astrologers, horoscope, help, services and content pages fetch from `API_BASE_URL` on the Next.js server, for SEO and speed.
- **Session cookies:** requests sent with `x-client: web` get the session as httpOnly cookies (`adt_access`, `adt_refresh`), so page scripts never see a token. Cookie-authenticated requests must carry that header, which acts as the CSRF check. On a `TOKEN_EXPIRED` 401, the browser calls `/auth/refresh` once and retries. The mobile app keeps using Bearer tokens from the response body.
- **Production:** browsers block these cookies across unrelated domains, including two different `*.vercel.app` projects. Serve the site and the API from one domain, e.g. `astrodrivetalks.com` and `api.astrodrivetalks.com`, then set:
  - `COOKIE_DOMAIN=.astrodrivetalks.com` in the backend.
  - The site's origin in `CORS_ORIGINS`.
  - `NEXT_PUBLIC_API_BASE_URL=https://api.astrodrivetalks.com` in the frontend. It's inlined at build time, so redeploy after changing it.

## API (v1)

All tenant-scoped routes resolve the tenant from the `x-tenant` header (slug) or the request domain.

| Method | Path | Auth |
|---|---|---|
| GET | `/health` | – |
| GET | `/master/{zodiac-signs,planets,nakshatras,houses}` | – |
| POST | `/auth/register` · `/login` · `/refresh` | – |
| POST | `/auth/otp/email/send` · `/otp/email/verify` (email code) · `/auth/firebase` (phone, Firebase ID token) · GET `/otp/config` | – |
| POST | `/auth/logout` · GET `/auth/me` | Bearer |
| GET/POST | `/birth-profiles` | Bearer |
| GET/PATCH/DELETE | `/birth-profiles/:id` | Bearer |
| GET | `/public/{astrologers,astrologers/:slug,horoscopes,banners,faqs,services,pages/:slug}` | – |
| GET/POST | `/me/{wallet,wallet/ledger,wallet/promo-check,wallet/recharge,transactions,consultations,tickets}` | Bearer |
| POST | `/me/consultations/:id/{cancel,review}` · `/me/tickets/:id/messages` | Bearer |
| GET | `/admin/dashboard` | Bearer (staff) |
| GET/POST/PATCH/DELETE | `/admin/:resource[/:id]` (30 resources, permission `MODULE.ACTION`) | Bearer (staff) |
