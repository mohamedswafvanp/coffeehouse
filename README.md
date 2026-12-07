# Coffee House

A production-ready single-shop billing and supplier ordering app for **COFFEE HOUSE**. It includes a 187-item menu across 17 categories, supplier order taking, admin expenses, reports, settings, and ESC/POS/browser receipt printing.

## Stack

- Next.js 15 App Router, React 19, TypeScript, Tailwind CSS
- Prisma 6 with PostgreSQL (Vercel + Supabase supported)
- Cookie sessions with HMAC signing, bcrypt passwords, CSRF protection
- Zod validation, React Hook Form, Recharts, jsPDF
- Web Bluetooth / browser receipt printing, LAN ESC/POS plus a local print agent, Vercel Blob for receipts

## Quick start

Requirements: Node.js 24+, npm, and a PostgreSQL database (a free Supabase project works).

1. Create a PostgreSQL database and copy both its pooled and direct connection strings.
2. Then:

```powershell
npm install
copy .env.example .env
# edit .env: DATABASE_URL, DIRECT_URL, SESSION_SECRET, ADMIN_PASSWORD, etc.
npm run db:push
npm run db:seed
npm run dev
```

Open `http://localhost:3000`.

Initial credentials:

| Role | Login | Password |
| --- | --- | --- |
| Admin | `ADMIN` | `ADMIN_PASSWORD` from `.env` (`admin123` in the example) |
| Supplier | `SUP001` | `supplier123` |

Change the admin password in **Settings** after first login. For production, generate new values for `SESSION_SECRET`, `AGENT_API_KEY`, and `CRON_SECRET` before seeding. Changing `ADMIN_PASSWORD` in `.env` does not rewrite an already seeded password; use Settings.

## Environment

```env
DATABASE_URL="postgresql://user:password@host/db?sslmode=require"
DIRECT_URL="postgresql://user:password@host/db?sslmode=require"
SESSION_SECRET="replace-with-a-long-random-secret-at-least-32-characters"
ADMIN_PASSWORD="replace-with-a-strong-password"
AGENT_API_KEY="replace-with-a-long-random-print-agent-key"
CRON_SECRET="replace-with-a-random-cron-secret"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
BLOB_READ_WRITE_TOKEN=""
```

`DATABASE_URL` is the pooled connection used at runtime; `DIRECT_URL` is the session/direct connection Prisma uses for `db push`/migrations. For Supabase, use the **Transaction pooler** (port 6543) for `DATABASE_URL` with `?pgbouncer=true&connection_limit=1` and the **Session pooler** (port 5432) for `DIRECT_URL`. The pooler host may start with `aws-0-` or `aws-1-`; copy the exact host from the dashboard. `BLOB_READ_WRITE_TOKEN` is only needed in production for receipt uploads (Vercel adds it automatically when you create a Blob store).

For a deployed instance set `NEXT_PUBLIC_APP_URL` to the public HTTPS origin. Sessions are httpOnly cookies; admin sessions expire after 2 hours idle and supplier sessions after 12 hours. Five failed logins lock an account for 10 minutes.

## Roles and pages

- `/supplier`: supplier menu, cart, totals, submit order, print kitchen/cashier slips, reprint own orders.
- `/supplier/orders`: supplier's orders for the current shop day.
- `/dashboard`: live sales, expenses, profit, and recent orders.
- `/orders`: all orders, details, reprint, cancel.
- `/expenses`: expense entry, date/category filters, receipt upload, CSV export.
- `/suppliers`: supplier accounts and reset passwords.
- `/menu`: category and item management.
- `/reports`: sales, expenses, profit, top items, date ranges, CSV/PDF export.
- `/settings`: shop details, GST %, printer mode/IP, test print, admin password.
- `/print-jobs`: failed and pending print jobs with retry and browser print links.
- `/developer`: SafBinaries company details and developer information.

Suppliers can only read the menu and create/read their own orders. All mutation APIs, expenses, suppliers, menu management, reports, settings, and print queue APIs are admin-only.

## Printing

Settings support three modes:

1. `BLUETOOTH` — Chrome on Android prints ESC/POS bytes directly to a paired printer using Web Bluetooth (`navigator.bluetooth`). Each browser/device pairs its own kitchen/cashier printer on the Settings screen, then jobs are fetched from `/api/print-jobs/[id]/bytes` and acknowledged at `/api/print-jobs/[id]/ack`. Use this for the TVS RP-3230 ABW over Bluetooth.
2. `NETWORK` — the web app sends ESC/POS bytes directly to the configured printer IP on TCP port 9100. Use this for WiFi printers when the app server (or a local print agent) can reach the shop LAN.
3. `BROWSER` — a signed 80mm receipt page opens and calls `window.print()`. Use this as a manual fallback or when the server cannot reach the printer.

`BLUETOOTH` jobs are printed by the browser, not the server. The printer must expose a BLE GATT service; the RP-3230 is expected to because TVS ships an iOS SDK (iOS cannot use Bluetooth Classic). If the printer turns out to be Classic-only, or the page is opened in a browser without Web Bluetooth, these jobs fall back to the `BROWSER` receipt page.

### Web Bluetooth printer setup

Web Bluetooth needs HTTPS, a user gesture to pair, and a supporting browser (Chrome/Edge on Android or desktop). iOS Safari does not support it, so keep end-of-day report printing on `BROWSER` mode.

1. If required, pair the printer in the Android device's own Bluetooth settings first.
2. Open Settings → Printer in Chrome and choose Mode C.
3. Tap **Pair** for Kitchen/Cashier and pick the printer in Chrome's Bluetooth chooser. Pairing is stored per browser/device in `localStorage`.
4. Run **Test Print**, then place a real order.

The printer must expose a writable BLE characteristic. `lib/print/web-bluetooth.ts` probes common ESC/POS service UUIDs (`0xFF00`, `0x18F0`, `0xFFE0`, `0x49535343-…`, and others) and writes the ESC/POS bytes in 20-byte chunks. If the RP-3230 uses a different service UUID, add it to `PRINTER_SERVICES`.

If you later want a native wrapper instead, the fetch/print/ack flow in `lib/print/deliver.ts` is transport-agnostic; swap the Web Bluetooth calls for a Capacitor plugin.

Two slips are generated:

- **KITCHEN**: large item names and quantities, no prices.
- **CASHIER**: item rates, subtotal, tax, total, footer, and cut.

All jobs are stored in `PrintJob` with status `PENDING`, `PRINTED`, or `FAILED`, retry attempts, and error text. A failed network job is retried automatically after backoff when the cron endpoint is called, and can also be retried from `/print-jobs`.

### Local Windows/Linux print agent

The agent is useful when the web app is hosted in the cloud or when the printer is installed by USB on the shop PC.

```powershell
cd print-agent
npm install
copy .env.example .env
npm start
```

Create `print-agent/.env`:

```env
WEBAPP_URL=http://localhost:3000
AGENT_API_KEY=must-match-the-web-app-env
AGENT_ID=shop-pc-1
POLL_INTERVAL_MS=3000
PRINTER_MODE=NETWORK
SYSTEM_PRINTER_NAME=RETSOL RTP-81
PRINTER_PORT=9100
```

`PRINTER_MODE=SYSTEM` sends raw bytes to the OS printer driver named by `SYSTEM_PRINTER_NAME`; use it for USB printers. `PRINTER_MODE=NETWORK` sends bytes to the job's configured printer IP. See `print-agent/README.md` for service installation details.

### Automatic retry cron

Call this endpoint every minute from a cron service:

```bash
curl -X POST -H "x-cron-secret: $CRON_SECRET" "$NEXT_PUBLIC_APP_URL/api/cron/retry-print"
```

## Deploy to Vercel + Supabase (temporary / trial)

The app runs on Vercel with Supabase Postgres and Vercel Blob for receipt uploads. Bluetooth printing still works because it runs in Chrome on the Android phone; the cloud server is never involved.

1. Create a free **Supabase** project in a region near you (Mumbai for India). Open **Project Settings → Database → Connection string** and copy:
   - **Transaction pooler** (port `6543`) → `DATABASE_URL`, with `?pgbouncer=true&connection_limit=1&sslmode=require`
   - **Session pooler** (port `5432`) → `DIRECT_URL`, with `?sslmode=require`

   ```env
   DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1&sslmode=require"
   DIRECT_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require"
   ```

   Use the Session pooler for `DIRECT_URL` because Supabase's direct `db.<ref>.supabase.co` host is IPv6-only unless you have the IPv4 add-on.
2. Put those two values (plus your chosen `ADMIN_PASSWORD`) in your local `.env`, then create and seed the tables:

   ```powershell
   npm run db:push
   npm run db:seed
   ```

3. Push this folder to GitHub, then in Vercel choose **Add New → Project → Import** the repo.
4. In Vercel **Storage → Blob**, create a public Blob store and connect it to the project. This adds `BLOB_READ_WRITE_TOKEN`.
5. Add these environment variables in Vercel (Production and Preview):
   - `DATABASE_URL` — Supabase transaction pooler string
   - `DIRECT_URL` — Supabase session pooler string
   - `SESSION_SECRET` — at least 32 random characters
   - `ADMIN_PASSWORD` — a strong first-login password
   - `AGENT_API_KEY` — at least 16 random characters
   - `CRON_SECRET` — at least 16 random characters
   - `NEXT_PUBLIC_APP_URL` — the final `https://…vercel.app` URL
6. Deploy. Open the HTTPS URL in Chrome on Android, go to Settings → Printer, choose Mode C, and pair the kitchen/cashier printers. HTTPS is required for Web Bluetooth, and Vercel provides it.

Notes for this deployment: keep Supabase and Vercel in nearby regions (for India, Supabase Mumbai + Vercel `bom1`). If `npm run db:push` cannot connect, make sure `DIRECT_URL` is the Session pooler string, not the IPv6-only direct host. `NETWORK` mode and the local print agent only work when the server can reach the shop LAN, so use `BLUETOOTH` on Android or `BROWSER` as a fallback. The retry-cron endpoint expects an `x-cron-secret` header, which Vercel Cron cannot send; use an external cron service if you need it, or ignore it because Bluetooth/browser jobs are acknowledged immediately. Vercel's Hobby plan is for non-commercial trials; switch to Pro before using this as the shop's live POS. Free Supabase projects pause after inactivity, so the first request after a quiet period may be slow.

## Data and backups

- PostgreSQL database — back it up from Supabase (Database → Backups) or with `pg_dump` via `DIRECT_URL`.
- Uploaded expense receipts — stored in Vercel Blob (or `public/receipts/` in local dev without a Blob token).
- Schema changes during development: `npm run db:push`
- Fresh database with seed: `npm run db:reset`

For a full reset (destructive), run `npm run db:reset`.

## Quality checks

```powershell
npm run typecheck
npm run lint
npm run test
npm run build
```

Tests cover session signing/expiry, login lockout, role protection, and order totals. The auth and role tests create temporary users, so point `DATABASE_URL` at a throwaway database before running them.

## Developer

Built and maintained by **Mohamed Swafvan P** at **SafBinaries**, a small IT firm.

- Instagram: [@safbinaries](https://www.instagram.com/safbinaries)
- Contact: +919847569196

## Production notes

- On Vercel the default build (`prisma generate && next build`) is enough; no custom output is required.
- Set strong `SESSION_SECRET`, `AGENT_API_KEY`, and `CRON_SECRET` values.
- Keep `DATABASE_URL`/`DIRECT_URL` pointed at your hosted PostgreSQL database and back it up regularly.
- Restrict network access to `/api/print-agent/*` with `AGENT_API_KEY`.
- The print agent is only needed for `NETWORK` mode on a shop PC; Web Bluetooth printing needs no agent.
