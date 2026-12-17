# Nirman 3D

Builders sign up, enter company details, create a residency with its buildings, then see it in 3D and mark each flat **Available / Booked / Sold**.

Stack: Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Prisma 6 + PostgreSQL · Auth.js v5 (email + password, bcrypt) · zod · three.js with @react-three/fiber and drei.

## Site plan and flat owners

- **Site plan** (`/projects/:id/site-plan`): upload a PNG/JPG/WebP of the residency layout (max 8 MB, stored in Postgres), set the plot's real width in metres, then drag and rotate each building onto its place. The 3D view then uses the image as the ground and puts buildings at those spots. Remove the plan to go back to the automatic layout.
- **Owners** (`/projects/:id/owners`): every flat with its owner; search and filter, export to CSV, and import a filled CSV (columns `flat, status, owner_name, owner_phone, alt_phone, email, address, booking_date, price, amount_paid, notes`; empty cells are left unchanged).
- **3D**: hovering a flat shows its number, status and owner name; clicking it opens `/projects/:id/flats/:flatId` with the owner's full details, payment summary, status buttons and status history.
- Adding an owner to an Available flat marks it Booked; marking a flat Available removes its owner details.

## Run it locally

```bash
npm install
cp .env.example .env        # fill DATABASE_URL and AUTH_SECRET (openssl rand -base64 32)
npm run db:migrate          # creates the tables
npm run db:seed             # optional: sample company + "Shivam Residency"
npm run dev                 # http://localhost:3000
```

Seed logins (local only, password `nirman-demo-123`): `owner@example.test`, `admin@example.test`, `sales@example.test`, `viewer@example.test`.

## Tests

```bash
npm test          # unit tests + DB tests (DB tests run only when DATABASE_URL_TEST is set)
npm run lint      # tsc --noEmit
npm run build
```

The DB tests apply migrations to `DATABASE_URL_TEST` and **delete all companies in it**, so point it at a separate, throwaway database.

## Where things are

| Area | Files |
|---|---|
| Schema | `prisma/schema.prisma`, sample data in `prisma/seed.ts` |
| Auth | `src/lib/auth.ts` (Credentials + login rate limit), `src/lib/auth.config.ts`, `src/middleware.ts` |
| Roles | `src/lib/permissions.ts`; checked on the server in every route via `requireCompanyUser(action)` in `src/lib/api.ts` |
| Building save + flat sync | `src/lib/buildings.ts`, `src/lib/flats.ts` (409 with the list of booked/sold flats unless `confirm: true`) |
| API | `src/app/api/**` |
| Pages | `src/app/(auth)/*`, `src/app/(app)/company`, `projects`, `projects/[id]/buildings`, `projects/[id]/residency` |
| 3D | `src/components/residency/*` — `layout.ts` (pure maths), `Flats.tsx` (one InstancedMesh per building), `CameraRig.tsx` (NaN guard, pan limits, animated moves) |

## API

| Method | Route | Who |
|---|---|---|
| POST | `/api/auth/register` | anyone |
| GET / PUT | `/api/company` | read: members; edit: OWNER (first save creates the company) |
| GET / POST | `/api/company/users` | read: members; add: OWNER |
| GET / POST | `/api/projects` | read: members; create: OWNER, ADMIN |
| GET / PATCH / DELETE | `/api/projects/:id` | read: members; edit: OWNER, ADMIN |
| PUT | `/api/projects/:id/buildings` | OWNER, ADMIN |
| GET | `/api/projects/:id/stats` | members |
| PATCH | `/api/flats/:id` | status and owner fields; OWNER, ADMIN, SALES (writes `FlatStatusLog`) |
| GET / POST / PATCH / DELETE | `/api/projects/:id/site-plan` | image; upload (multipart); layout; remove. Read: members, change: OWNER, ADMIN |
| GET / POST | `/api/projects/:id/owners` | list (`?format=csv` for a file): OWNER, ADMIN, SALES; CSV import: OWNER, ADMIN, SALES |

Rows of another company return 404. Buyer name, phone and price are left out for VIEWER.

## Notes for production

- The login rate limit is in memory (5/min per IP). With several server instances, move it to Redis/Upstash.
- Set `AUTH_SECRET` and `DATABASE_URL` as environment variables; run `npm run db:deploy` on deploy.
- `window.__nirmanCamera` exists in development only, for tests that break the camera on purpose.
