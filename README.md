# ElectroHub Backend

REST API for an electronics e-commerce platform: catalog, inventory, orders, payments, delivery and margin reporting.

**Stack:** TypeScript, Express, Prisma, PostgreSQL (Supabase).

## Getting started

```bash
npm ci
cp .env.example .env
npm run dev        # http://localhost:4000/api/v1/health
```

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
