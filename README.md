# QuoteMate Mobile

Expo (React Native) client for QuoteMate — a quotations, invoices, and receipts SaaS. Built with expo-router, TanStack Query, axios, and react-hook-form.

## Features

- Email/password login with per-organisation tenancy (multi-tenant ready)
- Dashboard with revenue, outstanding, overdue, and conversion stats
- **Clients** — create, browse, view timeline
- **Products** — create with currency, unit, category
- **Quotations** — create manually or by AI prompt (e.g. _"10 web design hours at 75 USD each"_); send, accept/reject, convert to invoice
- **Invoices** — create from scratch or convert from quotation, edit drafts in-app, send, void, record payments
- **Receipts** — auto-listed payments against invoices
- **PDF templates** — pick between Classic, Modern, or Minimal for quotes/invoices; a dedicated Receipt template for payments. PDFs open in the device browser.

## Requirements

- Node.js 20+
- pnpm 9+ (or npm/yarn — `pnpm` is what this project was developed with)
- [Expo Go](https://expo.dev/client) installed on your phone (iOS App Store / Google Play)
- A reachable QuoteMate API instance (the NestJS backend — not included in this repo)

## Setup

```bash
pnpm install
```

### Point the app at your API

The mobile app expects a QuoteMate API at the URL declared in [`app.json`](./app.json) under `expo.extra.apiUrl`. The default is `http://192.168.1.2:4000` (the original developer's LAN IP). **Change it to your API host before running:**

```jsonc
// app.json
{
  "expo": {
    "extra": {
      "apiUrl": "http://YOUR_API_HOST:4000"
    }
  }
}
```

For local development, use your machine's LAN IP (not `localhost` — the phone needs to reach it over Wi-Fi).

## Running on a phone (Expo Go)

```bash
pnpm dev
```

This starts the Metro bundler. Your phone and computer must be on the **same Wi-Fi network**.

- **Android:** open Expo Go → _Enter URL manually_ → type `exp://YOUR_PC_IP:8081` (or the URL Metro prints in the terminal).
- **iOS:** open the Camera app and scan the QR code from the Metro terminal.

If Metro crashes with "JavaScript heap out of memory" during a cold bundle build, increase Node's heap before starting:

```bash
# macOS / Linux
export NODE_OPTIONS="--max-old-space-size=8192"

# Windows PowerShell
$env:NODE_OPTIONS = "--max-old-space-size=8192"

pnpm dev
```

## Default demo login

If your API was seeded with the standard demo data:

- Email: `demo@quotemate.app`
- Password: `Demo1234!`

## Project structure

```
app/                   expo-router routes
  (auth)/login.tsx     Sign in screen
  (tabs)/              Bottom-tab screens (dashboard, clients, products, quotations, invoices, receipts, more)
  client/              Client detail + new
  product/new.tsx      New product form
  quotation/           Quotation detail / new (manual + AI)
  invoice/             Invoice detail / new / edit
  settings/            Settings + sign out
components/            Reusable UI (PdfPicker)
lib/                   api.ts (axios + auth header) · auth.ts (SecureStore) · errors.ts (API error decoder)
```

## API endpoints used

| Endpoint | Purpose |
| --- | --- |
| `POST /v1/auth/login` · `POST /v1/auth/logout` | Auth |
| `GET/POST /v1/clients` · `GET /v1/clients/:id/timeline` | Clients |
| `GET/POST /v1/products` | Products |
| `GET/POST/PATCH /v1/quotations` · `/send` `/accept` `/reject` `/convert-to-invoice` | Quotations |
| `GET/POST/PATCH /v1/invoices` · `/send` `/void` · `GET /v1/invoices/:id/pdf?templateId=` | Invoices |
| `GET/POST /v1/payments` · `GET /v1/payments/:id/receipt?templateId=` | Payments / Receipts |
| `GET /v1/pdf-templates` | List available PDF templates |
| `POST /v1/ai/quotations/generate` | AI-assisted quotation drafting |
| `GET /v1/analytics/overview` | Dashboard stats |

## Contributing

Pull requests welcome. Keep changes mobile-only — backend changes should land in the main QuoteMate API repo.
