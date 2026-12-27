# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Wearti (wearti.com, called ClickModa until December 2026) is a multi-tenant SaaS for clothing stores (inventory, point of sale, daily cash, staff, branches, reports, a public page per store and a shared catalog). `README.md` explains how to run and deploy it, `PRODUCT.md` who it is for, `DESIGN.md` the visual system. Read `DESIGN.md` before touching any UI.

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

Demo accounts use the password `demo1234`: `duena@`, `admin@`, `empleado@` and `cliente@demo.test`; `ivan@` (sold in two branches this month), `noemi@` (works at a store and is also a customer) and `gabriel@` (email not confirmed); plus one owner per billing state, `gratis@` (free days), `vencida@` (overdue), `pausa@` (paused) and `activar@demo.test` (says it paid, waiting to be activated). The super admin is `admin@sistema.com` / `admin123`. Without SMTP settings, verification codes are printed by the API process; example addresses (`.test`, `@sistema.com`) are never sent real mail, so theirs always are.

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
- **One email, several accounts**: the same address can have a work account and a customer account. Sign-in checks the password against each one and answers `{ elegir }` when more than one matches. Super Admin groups people as `NEGOCIO`, `CLIENTE` or `PERSONAL`.
- **Moving staff** (`usuarios.service.ts`): only owners change someone's branch, and every move is a `Traslado` (reversing it within ten minutes deletes the record: that is the undo). Sales never move: `Venta` keeps its seller and its branch, so filter sales by `Venta.sucursalId`, never by where the seller works today. An employee sees all of their own sales; an administrator, those of their branch, including people who left it.
- **Discount at the counter**: `DetalleVenta.rebaja` and `motivoRebaja`. `precioVendido` already has it taken off; do not subtract it twice. The garment's own `rebaja` is something else: its published sale price.
- **Cash** (`services/caja.service.ts`): per branch and day, change left + cash sales − expenses. `CambioCaja` holds from its day until the next row. Nothing is closed or counted. Employees only see today.
- **Billing** (`shared/suscripcion.ts`): a store's state (`PRUEBA`, `ACTIVA`, `GRACIA`, `PAUSA`, `SIN_ACTIVAR`, `CORTESIA`) is computed from `cobro` and `venceEl` on every request, never stored. In `PAUSA` and `SIN_ACTIVAR`, writes answer 403 `TIENDA_EN_PAUSA`; reading, exporting, deleting and paying still work. Free days are given once per person and per WhatsApp number. A store says it paid with `AvisoPago` (one per store, amount computed by the server); that grants nothing. The super admin activates it by recording the payment, which deletes the notice and lifts a suspension. Which stores are about to expire is decided once, in `porVencer()` and `vencida()` (`web_tienda/lib/planes.ts`): the list in Resumen, the filter in Tiendas and the number in the menu all use them.
- **Free stores** (`services/regalos.service.ts`, `suscripciones.darGratis`): `CORTESIA` means free forever; free until a date is `PRUEBA`, or stays `PAGADO` if it was paid and current. The super admin can open a store for someone else: new, unconfirmed or never-used accounts get an initial password with `debeCambiarPass`, shown once; accounts in use keep theirs. Every new store goes through `abrirTienda()`.
- **Deleting accounts** (`superadmin.eliminarCuenta`): a store owner is deleted together with the whole store, and only with `?conTienda=si`, because they may have opened it while someone was looking at their file. `borrarTienda()` is shared with `darDeBaja`, which keeps the owner as a customer. Staff who sold or noted an expense are not deleted: the row stays `CERRADO` with only the name (`sinSusDatos`), since those records belong to the store. `PagoPlan` rows always stay. When a store removes its own staff it only sets `CERRADO`, with the data intact, so they can come back.
- Prices, discounts, limits, free days and grace days live in the database and are edited in Super Admin. The values in `prisma/seed.ts` only apply to a new database; never hardcode them in the web.
- **Public search** (`services/tienda.service.ts`): `/api/tienda/prendas` takes repeatable filters (`para`, `tipo`, `talla`, `color`, `marca`, `estado`, `ciudad`, `tienda`) plus `buscar`, a price range and `rebajadas`, and returns the counts for each filter. `/api/tienda/tiendas/:enlace` is one store. Only stores that are up to date with a plan that includes the web show up.
- `shared/ropa.ts` holds the garment vocabulary: colors, who it is for, synonyms and cities. Anything that writes a `Prenda` must fill `busqueda` with `textoDeBusqueda()`; never return that column. The color names are repeated in `web_tienda/lib/ropa.ts`.
- `Empresa.enlace` is a store's public address. It has a plain index, not `@unique` (`db push` refuses to add one to a table with data), so always get it from `enlaceLibre()` inside a transaction.
- Plan limits are enforced in the services. `999` means unlimited. The garment limit counts only what is not sold yet.
- `prisma/seed.ts` runs on every start and must stay idempotent.

### web_tienda

- Route groups: `(publico)` landing, catalog (`/prendas`), stores (`/tiendas`, `/tiendas/[enlace]`), terms; `(acceso)` sign-in and registration; `panel` the store; `super-admin` the platform.
- `components/ui/` shared controls, `components/cinta/` the identity (logo, fingerprints, WebGL measuring tape, sliding window, counters), one folder per feature for the rest.
- `lib/huella.ts` turns a text into its fingerprint, always the same one. Changing its numbers changes every store's and garment's mark.
- `tiendas/[enlace]/tarjeta` draws the image shown when a store link is shared. CSS tokens and the variable font do not reach it, so its colors and the static fonts in `app/fuentes/*.ttf` are separate.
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
- The logo comes from the owner and is never redrawn. Fingerprints belong to stores and garments, never to people.
- Colors and fonts only through the tokens in `app/globals.css`. The dark palette applies to screens only; anything printed uses the light one.
