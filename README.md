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

## API (v1)

All tenant-scoped routes resolve the tenant from the `x-tenant` header (slug) or the request domain.

| Method | Path | Auth |
|---|---|---|
| GET | `/health` | – |
| GET | `/api/v1/master/{zodiac-signs,planets,nakshatras,houses}` | – |
| POST | `/api/v1/auth/register` · `/login` · `/refresh` | – |
| POST | `/api/v1/auth/logout` · GET `/api/v1/auth/me` | Bearer |
| GET/POST | `/api/v1/birth-profiles` | Bearer |
| GET/PATCH/DELETE | `/api/v1/birth-profiles/:id` | Bearer |
| GET | `/api/v1/public/{astrologers,astrologers/:slug,horoscopes,banners,faqs,services,pages/:slug}` | – |
| GET/POST | `/api/v1/me/{wallet,wallet/ledger,wallet/promo-check,wallet/recharge,transactions,consultations,tickets}` | Bearer |
| POST | `/api/v1/me/consultations/:id/{cancel,review}` · `/me/tickets/:id/messages` | Bearer |
| GET | `/api/v1/admin/dashboard` | Bearer (staff) |
| GET/POST/PATCH/DELETE | `/api/v1/admin/:resource[/:id]` (30 resources, permission `MODULE.ACTION`) | Bearer (staff) |
