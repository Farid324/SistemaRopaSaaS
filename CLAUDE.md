# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

ClickModa is a multi-tenant SaaS for clothing stores (inventory, point of sale, staff, branches, reports, public catalog). `README.md` explains how to run and deploy it, `PRODUCT.md` who it is for, `DESIGN.md` the visual system. Read `DESIGN.md` before touching any UI.

## Structure

Two independent packages, each with its own `package.json` and `node_modules`. The root `package.json` only holds scripts.

- `web_tienda/`: Next.js 16 (App Router), React 19, Tailwind CSS 4, TypeScript strict
- `backend/`: Express 5, Prisma 6, PostgreSQL, zod 4, TypeScript strict, CommonJS

The Expo app was removed; everything it did lives in the web panel. Its last version is in commit `43ebb81`.

## Commands

From the root:

```bash
npm run dev       # database (5433), API (4000) and web (3000). First run installs, creates .env, tables and demo data
npm test          # API tests against a throwaway database (5434)
npm run revisar   # typecheck both packages and lint the web
npm run build     # builds both. Stop `npm run dev` first: on Windows the API locks the Prisma engine
```

Single test file: `cd backend && npm test -- test/panel.test.ts`

After editing `backend/prisma/schema.prisma`: `cd backend && npm run db:push`. There are no migration files. Additions must be nullable or have a default, because existing databases are updated with the same command.

Demo accounts use the password `demo1234`: `duena@`, `admin@`, `empleado@` and `cliente@demo.test`, plus one owner per billing state, `gratis@` (free days), `vencida@` (overdue) and `pausa@demo.test` (paused). The super admin is `admin@sistema.com` / `admin123`. Without SMTP settings, verification codes are printed by the API process.

## Architecture

### Request flow

The browser only talks to the web app. `next.config.ts` rewrites `/api/*` to `BACKEND_URL`, so the session is a same-site `httpOnly` cookie. Rewrites are baked in at build time.

- Server components call the API through `lib/servidor.ts` (`buscar`, `obtenerSesion`, `exigirSesion`), which forwards the cookie.
- Client components use `lib/api.ts` with SWR. API errors arrive as `{ message, campo?, codigo? }`; `campo` marks the form field.
- `proxy.ts` passes the requested path in a header so an expired session can return to it after signing in.

### backend

`routes/` → `controllers/` (validate with zod) → `services/` (rules and Prisma). `shared/` holds middleware, errors, dates (Bolivia time) and role helpers.

- `/api/sesion` accounts and sign-in, `/api/tienda` public, `/api/panel` a store's own data, `/api/superadmin` the platform, `/api/fotos` images stored in the database.
- **Tenant isolation**: every panel query filters by `req.user.empresaId`, and by branch or seller depending on the role. The user is re-read on every request, so blocking someone takes effect at once. Never trust an `empresaId` from the client.
- Who manages whom: `OWNER_PRINCIPAL` → `CO_OWNER`, `ADMINISTRADOR`, `EMPLEADO`; `CO_OWNER` → `ADMINISTRADOR`, `EMPLEADO`; `ADMINISTRADOR` → `EMPLEADO` of their branch.
- **Accounts first, store later**: everyone registers as `CLIENTE`; `POST /api/sesion/negocio` turns that account into `OWNER_PRINCIPAL` with a new store. No approval step, no payment.
- **Billing** (`shared/suscripcion.ts`): a store's state (`PRUEBA`, `ACTIVA`, `GRACIA`, `PAUSA`, `SIN_ACTIVAR`, `CORTESIA`) is computed from `cobro` and `venceEl` on every request, never stored. In `PAUSA` and `SIN_ACTIVAR`, writes answer 403 `TIENDA_EN_PAUSA`; reading, exporting, deleting and paying still work. Free days are given once per person and per WhatsApp number. Payments are recorded by hand by the super admin.
- Prices, discounts, limits, free days and grace days live in the database and are edited in Super Admin. The values in `prisma/seed.ts` only apply to a new database; never hardcode them in the web.
- Plan limits are enforced in the services. `999` means unlimited. The garment limit counts only what is not sold yet.
- `prisma/seed.ts` runs on every start and must stay idempotent.

### web_tienda

- Route groups: `(publico)` landing, catalog, terms; `(acceso)` sign-in and registration; `panel` the store; `super-admin` the platform.
- `components/ui/` shared controls, `components/cinta/` the measuring-tape identity (WebGL ribbon, sliding window, counters), one folder per feature for the rest.
- `lib/tipos.ts` mirrors the API's responses.
- **Next.js 16 differs from older versions.** Read the guide in `web_tienda/node_modules/next/dist/docs/` before writing Next-specific code. `params`, `searchParams`, `cookies()` and `headers()` are promises; `middleware` is now `proxy.ts`. After adding or removing routes, run `npx next typegen` before `tsc`.
- `web_tienda/AGENTS.md` is rewritten by `next dev`; leave it as it is.

## Conventions

- Code, comments, UI and errors are in Spanish. The UI addresses people as “tú”, in short sentences and shop vocabulary, with “ ” quotes.
- Each garment is a unique item with its own code. There are no stock quantities, no cart and no shipping.
- Money is Bs with `bs()` from `lib/formato.ts`; dates use Bolivia time regardless of the server's zone.
- Editing forms live in a `Cajon` (drawer); anything destructive goes through `useConfirmar()` or offers undo.
- Filters live in the URL.
- No animation library: CSS, the Web Animations API, `<ViewTransition>` and the ribbon engine cover it. Respect `prefers-reduced-motion`.
- Colors and fonts only through the tokens in `app/globals.css`. The dark palette applies to screens only; anything printed uses the light one.
