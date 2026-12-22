# Astro Drive Talks

Multi-tenant astrology SaaS. Specs: `astrology_saas_master_prompt_complete.md`, `astrology-mongodb-architecture-2027.md`.

| Folder | Stack | Status |
|---|---|---|
| `Backend/` | Node.js, Express 5, TypeScript, Mongoose (MongoDB Atlas) | Phase 1: tenants, auth, roles, birth profiles, master data |
| `Frontend/customer-web/` | Next.js 16, React, Tailwind | Scaffold + API client |
| `Native_App/customer-app/` | Expo / React Native, TypeScript | Scaffold + API client |

## Run locally

```bash
# 1. Backend (copy .env.example -> .env and fill in MongoDB + JWT secret)
cd Backend
npm install
npm run db:indexes     # create collections + indexes (safe to re-run)
npm run db:seed        # rasis, planets, nakshatras, houses, permissions, default tenant + roles
npm run dev            # http://localhost:4000

# 2. Web
cd Frontend/customer-web && npm install && npm run dev   # http://localhost:3000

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
