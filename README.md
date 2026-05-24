# QuoteMate

Full-stack quotations, invoices, and payment receipts SaaS. Monorepo containing:

- **`apps/api`** — NestJS backend (REST API, Prisma ORM, JWT auth, multi-tenant org context)
- **`apps/pdf-worker`** — Puppeteer-based PDF render service
- **`apps/mobile`** — Expo (React Native) client used in Expo Go
- **`packages/*`** — shared Zod schemas, utils, PDF templates
- **`infra/`** — Docker Compose for local Postgres / Redis / MinIO / Mailpit, plus Terraform/k8s for deploy

> The Next.js web dashboard (`apps/web` in the original monorepo) is **not** included in this repo.

## Features

- Email/password auth with refresh tokens, per-org tenancy, RBAC (Owner/Admin/Sales/Accountant)
- Clients, products, taxes; cursor-paginated lists with full-text search
- Quotations (Draft → Sent → Accepted/Rejected → Converted) with state machine + audit log
- Invoices (Draft → Sent → Partial/Paid/Overdue/Void) with money-precise totals
- **AI-assisted quotation drafting** via OpenAI function calling (prompt → line items)
- Payments recorded against invoices, surfaced as receipts
- PDFs rendered from Handlebars templates by a Puppeteer worker
- **Selectable PDF templates** per-document: Classic, Modern, Minimal for quotes/invoices; Receipt for payments
- Mobile app supports create flows, in-app editing of draft invoices, AI quotes, PDF preview

## Prerequisites

- **Node.js** 20.11+
- **pnpm** 9+ (`npm i -g pnpm`)
- **Docker Desktop** running (for Postgres, Redis, MinIO, Mailpit)
- **Expo Go** installed on your phone (iOS App Store / Google Play) — only if you want to test mobile

## Quick start (backend + mobile)

```bash
# 1. Install everything
pnpm install

# 2. Bring up local infra (postgres, redis, minio, mailpit)
pnpm docker:up

# 3. Copy env template + fill in secrets
cp .env.example .env
# Edit .env:
#   - Replace JWT_ACCESS_SECRET and JWT_REFRESH_SECRET with random strings (openssl rand -base64 48)
#   - Add your OPENAI_API_KEY (only needed for AI quotation feature)
#   - Leave the rest as-is for local dev

# Also create apps/api/.env with the same contents (NestJS reads from there too)
cp .env apps/api/.env

# 4. Run migrations, apply row-level security, seed demo data
pnpm db:setup

# 5. Start everything (api on :4000, pdf-worker on :5000)
pnpm dev
```

Then the API is at <http://localhost:4000> (docs at `/docs`), MinIO console at <http://localhost:9001> (`minioadmin` / `minioadmin`), Mailpit at <http://localhost:8025>.

## Running the mobile app in Expo Go

The mobile app and the backend must run on the **same Wi-Fi network** because Metro and the API are reached over LAN.

```bash
# 1. Find your dev machine's LAN IP (e.g. 192.168.1.50)
# Windows:   ipconfig
# macOS:     ifconfig | grep "inet "
# Linux:     ip addr

# 2. Point the mobile app at your API
# Edit apps/mobile/app.json -> expo.extra.apiUrl
{
  "expo": {
    "extra": {
      "apiUrl": "http://YOUR_LAN_IP:4000"
    }
  }
}

# 3. Make MinIO reachable from the phone for PDF downloads
# Edit .env (and apps/api/.env):
S3_ENDPOINT=http://YOUR_LAN_IP:9000   # not localhost — phone can't reach localhost
# Then restart the API

# 4. Start Metro
pnpm --filter @quotemate/mobile dev
# (Or:  cd apps/mobile && pnpm dev)
```

Then on your phone:

- **Android:** Expo Go → _Enter URL manually_ → `exp://YOUR_LAN_IP:8081`
- **iOS:** open Camera app and scan the QR code Metro prints

**Login (after `pnpm db:setup` seeded the demo):**
- Email: `demo@quotemate.app`
- Password: `Demo1234!`

### Heap headroom for cold Metro builds

Node's default heap (~4 GB) can OOM on the first cold bundle build. Before starting Metro:

```bash
# macOS / Linux
export NODE_OPTIONS="--max-old-space-size=8192"

# Windows PowerShell
$env:NODE_OPTIONS = "--max-old-space-size=8192"
```

## Project structure

```
apps/
  api/              NestJS API (controllers, services, prisma schema)
  pdf-worker/       Puppeteer + Fastify PDF renderer
  mobile/           Expo (React Native) + expo-router
packages/
  shared-schemas/   Zod DTOs (source of truth for validation)
  shared-types/     Generated TS types
  api-client/       Generated OpenAPI client (web app would use this)
  ui-core/          Cross-platform design tokens
  pdf-templates/    Handlebars + CSS templates (classic / modern / minimal / receipt)
  utils/            Money, tax, date helpers
infra/
  docker-compose.yml         Postgres, Redis, MinIO, Mailpit
  docker/                    Per-app Dockerfiles
  terraform/                 AWS deploy (RDS, ECS, S3, CloudFront)
  RUNBOOK.md
```

## Useful scripts

```bash
pnpm dev              # turbo run dev --parallel (api + pdf-worker)
pnpm docker:up        # start postgres/redis/minio/mailpit
pnpm docker:down      # stop them
pnpm db:setup         # migrate + apply RLS + seed
pnpm db:reset         # wipe + reseed
pnpm db:studio        # open prisma studio (DB browser)
pnpm typecheck        # tsc across all packages
pnpm lint
pnpm test
```

## Notes for collaborators

- **Do not commit `.env`** — `.gitignore` excludes it. Only `.env.example` (placeholders) is tracked.
- **Rotate JWT secrets and OpenAI keys** per environment; never share them.
- **Expo Go SDK 54** required on the phone; older Expo Go versions will reject the project.
- **MinIO endpoint must be LAN-reachable** for the mobile app's "Download PDF" to work — set `S3_ENDPOINT` to your LAN IP, not `localhost`.
- After switching the API URL or backend, **sign out in the mobile app** (Settings → Sign out) before signing in again — stale JWTs in SecureStore otherwise cause silent 401s.
