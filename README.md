# ElectroHub Backend

REST API for an electronics e-commerce platform: catalog, inventory, orders, payments, delivery and margin reporting.

**Stack:** TypeScript, Express, Prisma, PostgreSQL (Supabase).

## Getting started

```bash
npm ci
cp .env.example .env
npm run dev        # http://localhost:4000/api/v1/health
```

## Database

Set `DATABASE_URL` and `DIRECT_URL` in `.env`, then run `npm run db:deploy`. Row Level Security is enabled on every table, so only the API can access the data.

## Authentication

Supabase Auth manages passwords and sessions; send its access token as `Authorization: Bearer <token>`. Create the first administrator with `npm run admin:create`, then sign up with that email.

| Route | Access |
|---|---|
| `GET /api/v1/me` | Signed in |
| `POST /api/v1/me/customer` | Signed in, confirmed email |
| `GET /api/v1/me/orders` | Customer |
| `GET /api/v1/roles` | Team member with `settings` |

## Catalog

Public: `GET /api/v1/products` (`q`, `category`, `brand`, `minPrice`, `maxPrice`, `promo`, `inStock`, `featured`, `sort`, `page`, `limit`), `/products/:reference`, `/categories`, `/brands`.

Team members with `products`: `/api/v1/admin/products` (list, create, update, archive), `/admin/categories`, `/admin/brands`.

`npm run db:seed` adds fictional demo data.

## Orders

`GET /api/v1/checkout/options`, `POST /api/v1/orders` (guest or customer), `POST /me/orders/:number/cancel`. Team members with `orders`: `/api/v1/admin/orders` (list, detail, create, status, payments).

Prices are computed by the server, stock is reserved atomically, and payments are recorded by the team: no payment provider is connected yet.

## Purchases and margins

`POST /api/v1/admin/purchases` (permission `stock`), `GET /admin/purchases` and `GET /admin/reports/margins?from=YYYY-MM-DD&to=YYYY-MM-DD[&format=csv]` (permission `reports`). Pending, cancelled and returned orders are excluded, as are delivery fees.

## Deliveries

Team members with `deliveries`: `/api/v1/admin/couriers`, `/admin/deliveries`, `/admin/pickups`, and on an order `assign`, `failure`, `retry` and `handover` (which records the collected amount and closes the order in one step).

## Settings and team

Permission `settings`: `/api/v1/admin/settings`, `payment-methods`, `rules`, `zones`, `team`, `roles`, `members`. Permission `promotions`: `/admin/promotions`.

The last administrator cannot be removed, and nobody can grant a permission they do not hold.

## Content

Public: `GET /api/v1/content`, `/articles/:slug`. Permission `promotions`: `/admin/banners`, `/admin/articles`. Permission `products`: `POST /admin/uploads` (JPEG, PNG or WebP, 3 MB), stored in Cloudinary (set the three `CLOUDINARY_*` variables).

## Customers, stock and overview

`/api/v1/admin/customers` (permission `customers`), `/admin/stock/adjustments|movements|alerts` (`stock`), `/admin/dashboard/overview?year=` (`reports`). Categories, subcategories and brands can be renamed or deleted when unused.

## Scripts

| Command | Purpose |
|---|---|
| `npm run lint` | Lint the code |
| `npm run typecheck` | Check types |
| `npm test` | Run tests |
| `npm run build` | Compile to `dist/` |

## Architecture

Each domain lives in `src/domain/<name>/` and follows `repository → service → controller → routes`.

## Contributing

One branch per feature, Conventional Commits, and a pull request with a green CI before merging into `main`.
