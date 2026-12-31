# KrishiHaat API

Backend for **KrishiHaat** — a farm-to-home harvest pre-order platform for
Bangladesh. Verified farmer groups publish an upcoming harvest as a *batch*
with a fixed price per kilogram; buyers pre-order kilograms and pay through
**SSLCommerz**; admins verify operators and manage the crop catalogue; a
**Gemini** powered assistant helps buyers and operators.

This is an Express (ESM) API backed by MongoDB (Mongoose + the native
driver for the seeder), with JWT authentication issued by **BetterAuth** on
the Next.js frontend.

## Tech stack

| Layer | Choice |
| --- | --- |
| Runtime | Node.js ≥ 20 (ESM) |
| HTTP | Express 5 |
| Database | MongoDB Atlas via **mongoose** (models) + **mongodb** (seeder) |
| Auth | BetterAuth JWTs verified with **jose** (JWKS from the `jwks` collection, HS256 secret fallback) |
| Payments | SSLCommerz hosted checkout + validation server API |
| AI | Google Gemini REST API via `fetch` (no SDK) |
| CORS | `cors` with a comma-separated origin allow-list |

### npm packages

`express`, `cors`, `dotenv`, `jose`, `mongoose`, `mongodb`
(dev: `nodemon`)

## Project structure

```
index.js                     entry: dotenv, mongoose connect, dev listen, export (vercel)
src/app.js                   express app: CORS, JSON, /health, /api routers, 404, error handler
src/config/env.js            every env read in one place
src/middlewares/auth.js      verifyToken, verifyUser, verifyOperator, verifyAdmin, attachUser
src/middlewares/error.js     notFound + errorHandler → {error} JSON
src/utils/asyncHandler.js    wraps async controllers
src/utils/tranId.js          KH<yyMMddHHmmss><4 chars> transaction ids
src/modules/crop/            model · service · controller · route
src/modules/batch/           model · service · controller · route (+ /operator/stats)
src/modules/order/           model · service · controller · route
src/modules/payment/         model · service · controller · route
src/modules/ai/              service · controller · route (no owned collection)
src/modules/user/            model (BetterAuth `user` collection) · controller · route
src/modules/admin/           service · controller · route
seed.js                      demo data seeder (npm run seed)
```

## Environment variables

Copy `.env.example` to `.env` and fill in the values.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | no | `8000` | Dev server port |
| `MONGO_URI` | yes | — | MongoDB connection string (Atlas) |
| `MONGO_DB` | no | `krishihaat_db` | Database name for mongoose **and** BetterAuth's `user`/`jwks` collections |
| `BETTER_AUTH_SECRET` | yes | — | Same secret the frontend signs with — HS256 token fallback |
| `BETTER_AUTH_URL` | no | `FRONTEND_URL` | Base URL for the JWKS HTTP fallback (`/api/auth/jwks`) |
| `JWT_ISSUER` | no | `krishihaat` | Must match `jwt({ jwt: { issuer } })` on the frontend |
| `JWT_AUDIENCE` | no | `krishihaat-api` | Must match `jwt({ jwt: { audience } })` on the frontend |
| `FRONTEND_URL` | yes | `http://localhost:3000` | Primary frontend origin — payment redirects land here |
| `FRONTEND_URLS` | no | `FRONTEND_URL` | Comma-separated CORS allow-list |
| `SERVER_URL` | prod yes | `http://localhost:8000/api` | Public base URL **of this API including `/api`, no trailing slash** — SSLCommerz success/fail/cancel URLs are built from it |
| `SSLC_STORE_ID` / `SSLC_STORE_PASSWORD` | for payments | — | SSLCommerz sandbox credentials |
| `SSLC_BASE_URL` | no | `https://sandbox.sslcommerz.com` | Gateway base URL |
| `GEMINI_API_KEY` | for AI | — | Google Gemini key (server-side only) |
| `GEMINI_MODEL` | no | `gemini-2.0-flash` | Gemini model id |
| `ALLOW_VERCEL_PREVIEWS` | no | `false` | `true` lets any `*.vercel.app` origin through CORS |

## Running

```bash
npm i
npm run dev     # nodemon on http://localhost:8000
npm run seed    # wipe + insert demo data into MONGO_DB
npm start       # plain node
```

Seeded accounts (password for all: `Krishi@123`):

- `admin@krishihaat.com` — admin
- `rafiqul@krishihaat.com`, `nasima@krishihaat.com` — verified operators
- `jamal@krishihaat.com` — operator **pending verification** (admin demo)
- `buyer1@krishihaat.com` … `buyer6@krishihaat.com` — buyers

## Authentication

The Next.js frontend fetches a JWT from BetterAuth
(`GET <frontend>/api/auth/token`) and sends it as
`Authorization: Bearer <token>`. This API verifies it against the BetterAuth
`jwks` collection (falling back to `GET <BETTER_AUTH_URL>/api/auth/jwks`),
or with `BETTER_AUTH_SECRET` for HS256 tokens.

Guards: `verifyToken` → `verifyUser` | `verifyOperator` | `verifyAdmin`
(admins may act on behalf of the lower role). Errors are always
`{ "error": "message" }` with the matching status code
(400 validation · 401 unauthenticated · 403 forbidden · 404 not found ·
409 conflict · 502/503 upstream).

## API reference

All routes below are prefixed with `/api` (except `/health` and `/`).

### Public

| Method | Path | Guard | Notes |
| --- | --- | --- | --- |
| GET | `/health` | — | `{ok, service:'krishihaat-api', time}` |
| GET | `/` | — | service banner |
| GET | `/crops` | — | `{crops}` — active crops only |
| GET | `/batches` | — | `{batches, total, page, totalPages}` |
| GET | `/batches/:id` | — | `{batch}` — any status; 404 if missing |
| GET | `/payments/success` | — | SSLCommerz redirect (`?val_id=&tran_id=`) |
| POST | `/payments/success` | — | same, form-encoded |
| GET/POST | `/payments/fail` | — | `?tran_id=` |
| GET/POST | `/payments/cancel` | — | `?tran_id=` |

`GET /batches` query parameters:

| Param | Default | Meaning |
| --- | --- | --- |
| `search` | — | regex (escaped) over `title` **or** `cropName` |
| `category` | — | exact category match |
| `district` | — | exact district match |
| `sort` | `newest` | `price-asc` \| `price-desc` \| `harvest-asc` \| `newest` |
| `page` | `1` | ≥ 1 |
| `limit` | `9` | ≥ 1 (max 100) |
| `soldOut` | — | `soldOut=false` hides `availableKg: 0` batches |
| `status` | `open` | override the status filter |

### Buyer (verifyToken + verifyUser)

| Method | Path | Body / query |
| --- | --- | --- |
| POST | `/orders` | `{batchId, phone, deliveryDistrict, deliveryAddress, quantityKg}` → `{paymentUrl, tranId}` |
| GET | `/orders/my?status=` | → `{orders}` (always filtered by the token's email) |
| GET | `/payments/my` | → `{payments}` (buyerEmail from token) |
| GET | `/profile` | → `{profile}` |
| PATCH | `/profile` | `{name?, phone?, district?, address?, farmName?, image?}` → `{profile}` (email/role/isVerified not editable) |
| POST | `/ai/assistant` | `{message}` → `{reply}` |
| POST | `/ai/crop-tips` | `{cropName, category?}` → `{reply}` |

Order rules (all enforced server-side): batch must be `open` with a future
`harvestDate`; `quantityKg` is an integer within `[minOrderKg, availableKg]`;
`totalAmount = quantityKg × pricePerKg + deliveryCharge` is computed on the
server; a unique `tranId` is generated; the order is created `pending` /
`unpaid` and deleted again if SSLCommerz init fails (502).

### Operator (verifyToken + verifyOperator; create/update additionally require `isVerified === true`, else 403 `Operator not verified by admin`)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/batches/mine?status=` | own batches |
| POST | `/batches` | `{cropId, title, description?, image?, district, harvestDate (future), totalKg, pricePerKg, minOrderKg, deliveryCharge}`; copies cropName/category + operator identity; `availableKg = totalKg` |
| PATCH | `/batches/:id` | owner only, only while `open`; `totalKg` cannot drop below what is already sold; `status`, `availableKg`, `operatorEmail` immutable |
| DELETE | `/batches/:id` | owner only; 409 if any `confirmed` order exists |
| PATCH | `/batches/:id/status` | `{status}` — legal transitions only: `open→dispatched`, `open→cancelled`, `dispatched→delivered` (orders move with it; `delivered`/`cancelled` final) |
| GET | `/batches/:id/orders` | owner only → `{orders, summary:{totalOrders, totalKgSold, kgLeft, revenue}}` |
| GET | `/operator/stats` | `{totalBatches, openBatches, totalKgSold, revenue}` |
| POST | `/ai/batch-description` | `{cropName, district, keywords?, quality?, harvestDate?}` → `{reply}` |
| POST | `/ai/price-suggestion` | `{cropId, district?}` → `{reply, stats:{min, avg, max, count}}` |

### Admin (verifyToken + verifyAdmin)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/crops/all` | `{crops}` — incl. inactive |
| POST | `/crops` | `{name, category, image?, season?, description?, isActive?}` → `{crop}` |
| PATCH | `/crops/:id` | edit |
| PATCH | `/crops/:id/status` | `{isActive: boolean}` |
| DELETE | `/crops/:id` | 409 if batches reference the crop |
| GET | `/admin/users?role=` | `{users}` sorted by createdAt desc |
| PATCH | `/admin/users/:id/verify` | `{isVerified: boolean}` — only `role:'operator'`, else 400 |
| GET | `/admin/batches?status=` | `{batches}` |
| GET | `/admin/payments?status=` | `{payments}` |
| GET | `/admin/stats` | `{cards:{totalUsers,totalOperators,pendingOperators,totalBatches,totalRevenue}, chart:[{category,revenue,payments}], ordersPerMonth:[{month,orders}]}` |

## Payment flow (SSLCommerz)

```
buyer                API                 SSLCommerz            MongoDB
  |  POST /orders      |                      |                    |
  |------------------->| create order         |                    |
  |                    |  pending/unpaid      |                    |
  |                    | POST /gwprocess/v4   |                    |
  |                    |--------------------->|                    |
  |  {paymentUrl,tranId}                     |                    |
  |<-------------------|                      |                    |
  |  redirect to gateway page                 |                    |
  |----------------------------------------->| pay (card/bkash)    |
  |  browser redirected to                    |                    |
  |  SERVER_URL/api/payments/success?val_id&tran_id                |
  |------------------->|                      |                    |
  |                    | GET validator API    |                    |
  |                    |--------------------->|                    |
  |                    | status VALID + amount match?              |
  |                    | findOneAndUpdate({_id, status:'open',      |
  |                    |   availableKg:{$gte:qty}}, {$inc:{-qty}})  |
  |                    |--------------------->| atomic decrement    |
  |                    | order → confirmed/paid, insert VALID payment
  | 302 → FRONTEND/payment/success?tranId&valId&amount             |
  |<-------------------|                      |                    |
```

- **Idempotent**: a paid order redirects to success again without touching
  stock; one payment row per `(tranId, status)` (unique index).
- **Oversold / batch closed** (Challenge 4): the atomic update returns
  `null` → the order becomes `cancelled` / `refund_pending`, the VALID
  payment row is **still stored** (refunds hang off it) and the buyer is
  redirected with `soldOut=1` so the UI can explain the refund.
- `/payments/fail` and `/payments/cancel` mark the order `failed`
  (`paymentStatus` stays `unpaid`) and record a `FAILED` / `CANCELLED`
  payment.

## Deployment (Vercel)

- `vercel.json` builds `index.js` with `@vercel/node`; the entry exports the
  Express `app` as default and only calls `app.listen` when
  `NODE_ENV !== 'production'`.
- `SERVER_URL` **must** be the deployed API origin including `/api`
  (e.g. `https://krishihaat-api.vercel.app/api`) — otherwise SSLCommerz
  callbacks point at localhost.
- `FRONTEND_URLS` must include the live frontend origin(s), otherwise the
  browser blocks API calls (CORS). `FRONTEND_URL` drives payment
  redirects.
- BetterAuth: add the API/vercel domain to BetterAuth **trusted origins**
  and keep `JWT_ISSUER`/`JWT_AUDIENCE` in sync with the frontend's
  `jwt({ jwt: { issuer, audience } })` plugin config.
- `.env` is gitignored; set the same variables in the Vercel project.
