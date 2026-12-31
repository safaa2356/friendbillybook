# FRIENDBILLY

**A complete, production-ready social networking platform.**
Developed by **Ayann**.

FRIENDBILLY is an independent social network in the spirit of Facebook — news feed, real-time
messenger, groups, pages, marketplace, stories, reels and creator monetization — built from
scratch on Next.js, PostgreSQL and TypeScript with no third-party UI kit and no hard-coded
domain.

> The brand shown inside the product is **FRIENDBILLY** (never "FRIENDBILLY.com").
> The repository / package name is **friendbillybook**.

---

## Table of contents

1. [What is included](#what-is-included)
2. [Quick start (60 seconds)](#quick-start-60-seconds)
3. [Default accounts](#default-accounts)
4. [Project structure](#project-structure)
5. [Environment variables](#environment-variables)
6. [Database](#database)
7. [Admin setup & roles](#admin-setup--roles)
8. [Deployment](#deployment)
9. [Custom domain, DNS & SSL](#custom-domain-dns--ssl)
10. [Cloud storage](#cloud-storage)
11. [Real-time messaging at scale](#real-time-messaging-at-scale)
12. [Backups](#backups)
13. [Security model](#security-model)
14. [Testing](#testing)
15. [Production checklist](#production-checklist)

---

## What is included

### Social
- Home news feed (ranked by your friends, follows, groups and pages)
- Registration & login with scrypt password hashing, secure httpOnly session cookies
- Profiles with cover photo, avatar, bio, location, website, privacy level
- Friend requests (accept / decline / remove) **and** follow / follower graph
- Text, photo and video posts · 6-style reactions · threaded comments & replies
- Share / repost, save posts, hashtags, full-text search across every entity
- 24-hour stories, reels (short video), sponsored content in the feed

### Messenger
- Real-time private messaging and group chats
- Typing indicators, read receipts ("Seen"), online presence
- Emoji reactions on messages, image / video / file / **voice message** sharing
- Live updates over Server-Sent Events with automatic polling fallback

### Groups, pages & marketplace
- Public and private groups with admin/moderator roles, join requests, member management
- Business & creator pages with followers, page posts and page analytics
- Marketplace: listings, categories, photos, filters, seller profiles, buyer↔seller chat

### Monetization
- Creator paid memberships (monthly / yearly plans) with subscriber ledger
- Advertising campaigns (sponsored posts + sidebar) with impressions and clicks
- Revenue dashboard, balances, payout requests and admin payout processing
- Monetization eligibility (applications reviewed by an administrator)

### Super admin dashboard
Total users · active users · user management (roles, suspension, verification) ·
post management · comment moderation · video (reel) management · group & page management ·
reports & complaints · account verification · advertisement management ·
monetization management · payment records · website analytics · revenue analytics ·
security settings · platform configuration — with a 4-level role system.

---

## Quick start (60 seconds)

```bash
# 1. install
cd friendbillybook
npm install

# 2. configure (optional for local development)
cp .env.example .env.local     # the defaults work out of the box

# 3. create the schema + demo content
npm run setup                   # runs migrations, then the seed

# 4. run
npm run dev                     # http://localhost:3000
```

> **No database server required for local development.**
> FRIENDBILLY ships with [PGlite](https://pglite.dev) — a *real PostgreSQL engine*
> compiled to WebAssembly — stored in `.data/pglite`. The SQL dialect is identical to
> production PostgreSQL, so the same schema, migrations and queries run everywhere.
> Set `DATABASE_URL` and the app automatically switches to a native `pg` pool.

---

## Default accounts

Created by `npm run db:seed` (change them before going live):

| Role          | Email                     | Password      |
| ------------- | ------------------------- | ------------- |
| Super Admin   | `ayann@friendbilly.app`   | `Ayann@12345` |
| Admin         | `admin@friendbilly.app`   | `Admin@12345` |
| Moderator     | `moderator@friendbilly.app` | `Mod@12345` |
| Support Agent | `support@friendbilly.app` | `Support@12345` |
| Members       | `mia@friendbilly.app`, `liam@`, `sofia@`, `noah@`, `aisha@`, `ethan@`, `zara@`, `daniel@` | `Password123` |

Create your own administrator at any time:

```bash
npm run admin:create -- --email you@yourdomain.com --name "Your Name" --role superadmin
```

---

## Project structure

```
friendbillybook/
├── drizzle/                  # generated SQL migrations (applied automatically)
├── scripts/
│   ├── migrate.ts            # apply migrations
│   ├── seed.ts               # demo community
│   ├── create-admin.ts       # create / promote an administrator
│   ├── backup.ts             # database + uploads backup
│   └── smoke-test.sh         # end-to-end API test suite
├── src/
│   ├── app/
│   │   ├── (app)/            # signed-in shell (feed, profile, groups, pages, …)
│   │   ├── admin/            # Super Admin dashboard
│   │   ├── api/              # 60+ route handlers
│   │   ├── login|register|forgot-password|reset-password
│   │   └── page.tsx          # public landing page
│   ├── components/           # UI (feed, messenger, layout, ui, profile)
│   ├── db/
│   │   ├── schema.ts         # 47 tables, fully typed
│   │   └── client.ts         # PGlite ⇄ PostgreSQL driver switch
│   └── lib/
│       ├── auth.ts           # sessions, roles, guards
│       ├── password.ts       # scrypt hashing, tokens
│       ├── totp.ts           # RFC 6238 two-factor codes
│       ├── storage.ts        # local / S3 / Supabase drivers
│       ├── realtime.ts       # SSE hub + presence
│       ├── permissions.ts    # role capability matrix
│       └── ratelimit.ts      # abuse protection
└── docs/                     # deployment, domain, admin, security guides
```

---

## Environment variables

See `.env.example` for the fully commented list. The essentials:

| Variable | Required | Purpose |
| -------- | -------- | ------- |
| `AUTH_SECRET` | **production** | Signs session cookies. `openssl rand -base64 48` |
| `DATABASE_URL` | production | PostgreSQL connection string (Supabase / Neon / Railway / self-hosted) |
| `NEXT_PUBLIC_APP_URL` | production | Your domain, e.g. `https://friendbilly.app` |
| `STORAGE_DRIVER` | production | `local`, `s3` (R2/MinIO/AWS) or `supabase` |
| `S3_*` / `SUPABASE_*` | with the driver | Cloud object storage credentials |
| `RESEND_API_KEY` | recommended | Transactional e-mail (password reset, verification) |
| `CRON_SECRET` | recommended | Protects the scheduled payout & cleanup jobs |

---

## Database

47 tables covering users, sessions, social graph, posts, reactions, comments, hashtags,
saves, stories, reels, messaging, groups, pages, marketplace, moderation, monetization and
audit logs — see `src/db/schema.ts`.

```bash
npm run db:generate   # regenerate migrations after a schema change
npm run db:migrate    # apply pending migrations
npm run db:studio     # open Drizzle Studio (needs DATABASE_URL)
```

Migrations run automatically at boot (`AUTO_MIGRATE=true`). Set `AUTO_MIGRATE=false` and
run `npm run db:migrate` in your release pipeline instead.

---

## Admin setup & roles

| Role | Can do |
| ---- | ------ |
| **Super Admin** | Everything, including role management and platform configuration |
| **Admin** | Users, content, ads, monetization, payments, analytics |
| **Moderator** | Content moderation, groups, pages, reports, verification |
| **Support Agent** | View users/content, handle reports, read analytics |

The capability matrix lives in `src/lib/permissions.ts` and is enforced **server-side** in
every admin API route — the dashboard UI only hides what a role cannot do, the API refuses it.

---

## Deployment

Three supported targets — full instructions in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

### a) Vercel (fastest)

```bash
npm i -g vercel
vercel link
vercel env add DATABASE_URL production      # your managed PostgreSQL
vercel env add AUTH_SECRET production        # 48 random bytes
vercel env add NEXT_PUBLIC_APP_URL production
vercel --prod
```

Add your domain in *Vercel → Project → Settings → Domains*, then follow
[`docs/DOMAIN.md`](docs/DOMAIN.md) for the DNS records.

### b) Your own server (VPS / Hetzner / DigitalOcean / AWS)

```bash
cp .env.example .env && nano .env      # set DATABASE_URL, AUTH_SECRET, …
docker compose up -d --build
```

Behind Nginx + Let's Encrypt (instructions in `docs/DOMAIN.md`) or Caddy (automatic HTTPS).

### c) Split hosting

- **Frontend + API** → Vercel or a Node host
- **Database** → Supabase / Neon / Railway / your own PostgreSQL
- **Files** → Supabase Storage / Cloudflare R2 / AWS S3 (see `docs/DEPLOYMENT.md`)

---

## Custom domain, DNS & SSL

FRIENDBILLY never hard-codes a domain. Full walkthrough in
[`docs/DOMAIN.md`](docs/DOMAIN.md):

1. Buy your domain (any registrar — Namecheap, Cloudflare, Google Domains, GoDaddy).
2. Point `A`/`CNAME` records at the host (Vercel or your server IP).
3. Set `NEXT_PUBLIC_APP_URL=https://yourdomain.com` and redeploy.
4. SSL: automatic on Vercel; on a VPS use Certbot (`docs/DOMAIN.md`) or Caddy.

---

## Cloud storage

Set `STORAGE_DRIVER`:

- `local` — files on disk (`storage/`), served by `/api/files/...` with HTTP Range support
- `s3` — AWS S3, Cloudflare R2, MinIO, DigitalOcean Spaces (SigV4 signing built in)
- `supabase` — Supabase Storage

Uploads are validated by type and size (images ≤ 8 MB, videos ≤ 100 MB, files ≤ 25 MB).

---

## Real-time messaging at scale

The built-in SSE hub (`src/lib/realtime.ts`) powers live messages, typing indicators and
read receipts on a single server instance — zero configuration. For multi-instance
deployments see *Real-time at scale* in `docs/DEPLOYMENT.md` (Redis pub/sub or Supabase
Realtime). The browser client already falls back to polling, so messaging never breaks.

---

## Backups

```bash
npm run backup -- --out /var/backups/friendbilly
```

Dumps PostgreSQL (`pg_dump`), archives uploads, and — for the embedded database — copies the
PGlite directory. Schedule it with cron:

```
0 3 * * * cd /srv/friendbillybook && npm run backup -- --out /var/backups/friendbilly >> /var/log/fbb-backup.log 2>&1
```

---

## Security model

- **Passwords**: scrypt (N=16384, r=8, p=1, 64-byte key) with per-user salt, timing-safe compare
- **Sessions**: signed JWT (HS256) in an httpOnly, SameSite=Lax cookie + server-side session
  rows so sessions can be revoked instantly
- **Two-factor**: RFC 6238 TOTP (6 digits, 30 s) with 8 single-use recovery codes
- **Rate limiting**: login, registration, posting, comments, uploads and reports
- **Role-based access control** on every privileged endpoint
- **Blocking, reporting, moderation queues** and a full audit log
- **Spam heuristics** on posts and comments
- Security headers (X-Frame-Options, nosniff, referrer policy) applied globally

---

## Testing

```bash
npm run build          # production build + full type-check
bash scripts/smoke-test.sh   # 41 end-to-end API tests against a running server
```

The smoke test covers registration, sessions, posting, reactions, comments, shares, saves,
friend requests, follows, messaging (send/receive/read/typing/react), groups, pages,
marketplace, stories, reels, search, notifications, uploads, every admin panel, role gating
and suspension enforcement.

---

## Production checklist

- [ ] `AUTH_SECRET` set to 48+ random characters
- [ ] `DATABASE_URL` points at managed PostgreSQL with automated backups
- [ ] `NEXT_PUBLIC_APP_URL` set to your real domain
- [ ] `STORAGE_DRIVER` set to `s3` or `supabase` with a public CDN base
- [ ] `RESEND_API_KEY` configured (password reset works)
- [ ] Default seed passwords changed / seed accounts deleted
- [ ] HTTPS enforced (automatic on Vercel / Caddy, Certbot on Nginx)
- [ ] `npm run admin:create` used to create your own Super Admin
- [ ] Cron scheduled: `/api/cron/payouts` and `/api/cron/cleanup`

---

© {year} FRIENDBILLY — Developed by Ayann.
