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

- **Phone:** Firebase Auth sends and checks the SMS code in the browser; the backend verifies the Firebase ID token (`firebase-admin`) and issues its own session. Set `GOOGLE_APPLICATION_CREDENTIALS` (key file) or `FIREBASE_*` in `Backend/.env` (service account) and `NEXT_PUBLIC_FIREBASE_*` in `Frontend/.env.local` (web app config), and enable the Phone provider in the Firebase console. Also allow each country under Authentication → Settings → SMS region policy; sending SMS needs the Blaze plan. Firebase refuses real codes on `localhost`: add `127.0.0.1` to the authorized domains and test at `http://127.0.0.1:3000`.
- **Google:** *Continue with Google* uses Firebase (`/auth/firebase`). Set `FIREBASE_*` in `Backend/.env` (service account) and `NEXT_PUBLIC_FIREBASE_*` in `Frontend/.env.local` (web app config). Enable the Google provider and add each site address under Firebase → Authentication → Settings → Authorized domains. No billing is needed. Staff and admins can use it only with `GAUTHENTICATOR=true`, once their authenticator is set up (first sign-in needs the password); they still enter the authenticator code.
- **Free chat:** tick "I am Ok to chat free" on an astrologer (Admin → Astrologers, or an astrologer in User Management) and customers see Free chat there. A customer gets 10 free messages once with AstroBot and once with one human astrologer, then pays the chat rate. Calls are never free, and nothing is paid to the astrologer for the free part.
- **AstroBot (AI astrologer):** a chat-only astrologer answered by Claude (`Backend/src/modules/consultations/astrobot.service.ts`), booked and paid per minute like any other. The server adds it as pending on startup, at ₹9 for 10 minutes (stored as ₹0.90 a minute). Set `ANTHROPIC_API_KEY` and deploy, then set its rate and approve it in Admin → Astrologers. Its chat messages, booking question and the birth details the customer shares are sent to Anthropic. To stop bookings, set its status to suspended in Admin → Astrologers.
- **MFA:** accounts that can open the admin panel must also pass a Google Authenticator code when `GAUTHENTICATOR=true` in `Backend/.env`. With `false` (the default) the password is enough. When it is on, every sign-in route answers `{ mfa: { status: 'setup' | 'verify', challengeToken } }` for them instead of `tokens`; `POST /auth/mfa/verify` with `{ challengeToken, code }` returns the tokens. The first sign-in sets up the app and shows 8 one-time recovery codes. A Super Admin can reset a lost phone on the user's page; for a locked-out Super Admin run `db:create-admin` with `RESET_MFA=true`. Set `MFA_ENCRYPTION_KEY` once, before anyone sets up MFA.
- **Email:** the backend issues 6-digit codes (HMAC-hashed, 5-minute expiry, 5 attempts, 60 s resend cooldown, 5 per hour) and sends them through `SMTP_URL` (e.g. Gmail with an app password), or SendGrid (`SENDGRID_API_KEY`) when it is empty. `MAIL_FROM` must match the mailbox or a verified sender. Without working delivery in development, set `OTP_DEV_ECHO=true` to see codes on screen.
- Codes sign in customers and astrologers only; staff accounts keep password login.
- **Astrologers:** signing in with Google or an email code links the account to the astrologer profile with the same private email, if that profile has no *Sign-in account* yet. To move a profile to another account, clear *Sign-in account* on the astrologer and sign in again.
- **Astrologer area:** astrologer accounts get their own `/account` home and menu (Earnings, My reviews, My profile, online switch). The modules `APP_ASTRO_PROFILE`, `APP_ASTRO_EARNINGS` and `APP_ASTRO_REVIEWS` are added at API startup and granted once to the built-in Astrologer role; after that, change them in Roles & permissions. Name, rates, commission, approval and KYC stay admin-only. Monthly earnings are an estimate at the current commission; payouts are the final amounts.
- **Live chat uses a WebSocket** at `/ws` (`session.socket.ts`; frames are described there). The browser signs in with its first frame, and its origin must be in `CORS_ORIGINS`. Server instances pass messages to each other through MongoDB change streams, which need a replica set (Atlas is one). If a socket can't connect, the page falls back to `POST /me/consultations/:id/sync` every few seconds. The same address also tells the public pages who is online, live and without signing in (`online.socket.ts`). On Vercel, `api/ws.js` serves it and needs Fluid compute (`"fluid": true` in `vercel.json`); connections close after `maxDuration` and the page reconnects.

## How the website talks to the API

- **Signed-in areas call the API from the browser.** Login, register, OTP, account, wallet, booking and all of `/admin` call `NEXT_PUBLIC_API_BASE_URL` directly, so the calls show in DevTools → Network.
- **Public pages are rendered on the server.** Home, astrologers, horoscope, help, services and content pages fetch from `API_BASE_URL` on the Next.js server, for SEO and speed.
- **Auth is a JWT Bearer token,** the same as the mobile app. Login, register and OTP return `tokens`. The website keeps the 15-minute access token in memory and the refresh token in `localStorage`, and sends `Authorization: Bearer <accessToken>` on every call. On a `TOKEN_EXPIRED` 401, or after a page reload, it calls `POST /auth/refresh` with `{ refreshToken }` and retries. Logout sends the refresh token too, so it works after the access token expires.
- **No cookies are needed,** so the site and the API can be on different domains (e.g. two `*.vercel.app` projects). The only requirement is the site's origin in the backend's `CORS_ORIGINS`.
- **Cookie mode is still available:** requests with `x-client: web` get httpOnly cookies instead (`COOKIE_DOMAIN` and `COOKIE_SAMESITE`). It's unused by the website and kept for a future same-domain setup.

## API (v1)

All tenant-scoped routes resolve the tenant from the `x-tenant` header (slug) or the request domain.

| Method | Path | Auth |
|---|---|---|
| GET | `/health` | – |
| GET | `/master/{zodiac-signs,planets,nakshatras,houses}` | – |
| POST | `/auth/register` · `/login` · `/refresh` | – |
| POST | `/auth/otp/email/send` · `/otp/email/verify` (email code) · `/auth/firebase` (phone or Google, Firebase ID token) · `/auth/mfa/verify` · GET `/otp/config` | – |
| POST | `/auth/logout` · GET `/auth/me` | Bearer |
| GET/POST | `/birth-profiles` | Bearer |
| GET/PATCH/DELETE | `/birth-profiles/:id` | Bearer |
| GET | `/public/{astrologers,astrologers/:slug,horoscopes,banners,faqs,services,pages/:slug}` | – |
| GET/POST | `/me/{wallet,wallet/ledger,wallet/promo-check,wallet/recharge,transactions,consultations,tickets}` | Bearer |
| GET | `/me/consultations/:id` · `/me/consultations/:id/messages` | Bearer (customer or astrologer) |
| GET/PATCH | `/me/astrologer-profiles[/:id]` (chat / call / video offered) | Bearer (astrologer) |
| GET · PATCH | `/me/astrologer/{profiles,earnings,payouts,reviews}` · `/me/astrologer/profiles/:id` | Bearer (astrologer, `APP_ASTRO_*`) |
| POST | `/me/consultations/:id/{join,sync,messages,end}` (live chat and calls) | Bearer (customer or astrologer) |
| WS | `/ws` (live chat messages, presence and session time) | Token in the first frame (customer or astrologer, `APP_CONSULTATIONS.WRITE`) |
| POST | `/me/consultations/:id/{cancel,review}` · `/me/tickets/:id/messages` | Bearer |
| GET | `/admin/dashboard` | Bearer (staff) |
| GET | `/admin/user-directory` (User Management list: accounts and astrologers together) | Bearer (staff, `USERS.READ`) |
| POST · GET/PATCH | `/admin/users/astrologer` · `/admin/users/:id/astrologer` (astrologer account and profile saved together) | Bearer (staff, `USERS` and `ASTROLOGERS`) |
| GET/PATCH | `/admin/users/astrologer/:profileId` (the same form for an astrologer without an account; an email or mobile creates and links it) | Bearer (staff, `USERS` and `ASTROLOGERS`) |
| GET/POST/PATCH/DELETE | `/admin/:resource[/:id]` (30 resources, permission `MODULE.ACTION`) | Bearer (staff) |
