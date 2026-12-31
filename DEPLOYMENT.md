# FRIENDBILLY — Deployment Guide

Everything you need to take FRIENDBILLY from your laptop to a real domain, with a real
database, real file storage and HTTPS.

- [1. What you need](#1-what-you-need)
- [2. Option A — Vercel](#2-option-a--vercel)
- [3. Option B — Your own VPS (Docker)](#3-option-b--your-own-vps-docker)
- [4. Option C — Split hosting](#4-option-c--split-hosting)
- [5. Database configuration](#5-database-configuration)
- [6. Cloud storage configuration](#6-cloud-storage-configuration)
- [7. Custom domain & DNS](#7-custom-domain--dns)
- [8. SSL / HTTPS](#8-ssl--https)
- [9. Environment variables](#9-environment-variables)
- [10. Backups & restore](#10-backups--restore)
- [11. Real-time at scale](#11-real-time-at-scale)
- [12. Scheduled jobs](#12-scheduled-jobs)
- [13. Post-deploy checklist](#13-post-deploy-checklist)

---

## 1. What you need

| Purpose | Provider (examples) | Cost |
| ------- | ------------------- | ---- |
| Domain | Cloudflare, Namecheap, GoDaddy, Google Domains | ~$10/yr |
| Hosting (app) | Vercel (free–Pro), Hetzner, DigitalOcean, AWS Lightsail | $0–$20/mo |
| Database | Supabase (free tier), Neon, Railway, self-hosted PostgreSQL | $0–$25/mo |
| File storage | Supabase Storage (free tier), Cloudflare R2, AWS S3 | $0–$5/mo |
| Email | Resend (free tier ~3k/mo), Postmark, Mailgun | $0–$20/mo |

> You can run FRIENDBILLY entirely on one VPS with `docker compose up -d` (PostgreSQL
> included) for a few dollars a month.

---

## 2. Option A — Vercel

**Why:** fastest path, automatic HTTPS, global CDN, preview deployments.

### 2.1 Prepare the database first

Create a managed PostgreSQL database (Supabase or Neon), then copy its connection string:

```
postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require
```

### 2.2 Deploy

```bash
npm i -g vercel
vercel login
vercel link                       # creates the project, links the repo

# Environment variables (repeat for preview if you want)
vercel env add DATABASE_URL production
vercel env add AUTH_SECRET production          # paste: openssl rand -base64 48
vercel env add NEXT_PUBLIC_APP_URL production   # https://yourdomain.com
vercel env add STORAGE_DRIVER production        # supabase | s3 | local
vercel env add RESEND_API_KEY production

vercel --prod
```

Vercel runs `npm run build` automatically (`vercel.json` pins the command). On first boot the
app applies migrations itself (`AUTO_MIGRATE=true`).

### 2.3 Notes

- **Uploads**: the `local` driver does not persist on serverless. Use `supabase` or `s3`
  in production. (See §6.)
- **Real-time**: SSE works on Vercel but responses may be buffered; the client
  automatically falls back to polling, so messaging still works. For true push, add
  Supabase Realtime (see §11).
- **Cron**: `vercel.json` already declares `/api/cron/payouts` (daily 03:00 UTC). Add
  `/api/cron/cleanup` the same way if you want housekeeping.

---

## 3. Option B — Your own VPS (Docker)

**Why:** full control, lowest cost, no platform limits.

### 3.1 Server prerequisites

```bash
# Ubuntu 22.04 / Debian 12 example
sudo apt update && sudo apt install -y docker.io docker-compose-plugin git
sudo usermod -aG docker $USER && newgrp docker
```

Open the ports in your firewall: `22` (SSH), `80` (HTTP), `443` (HTTPS).

### 3.2 Deploy

```bash
git clone <your-repo> /srv/friendbillybook && cd /srv/friendbillybook
cp .env.example .env
nano .env        # set AUTH_SECRET, DATABASE_URL, NEXT_PUBLIC_APP_URL, …
docker compose up -d --build
docker compose logs -f app
```

The compose file starts the app on port 3000 and a PostgreSQL 16 container.
If you use the bundled database, set in `.env`:

```
POSTGRES_USER=friendbilly
POSTGRES_PASSWORD=<strong-password>
POSTGRES_DB=friendbilly
DATABASE_URL=postgresql://friendbilly:<strong-password>@db:5432/friendbilly
```

### 3.3 Put Nginx (or Caddy) in front

See §7 (domain) and §8 (SSL). A minimal Nginx vhost:

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    client_max_body_size 120M;   # video uploads

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 3600s;  # long-lived SSE connections
        proxy_buffering off;       # required for Server-Sent Events
    }
}
```

### 3.4 Updates

```bash
cd /srv/friendbillybook && git pull
docker compose up -d --build
```

---

## 4. Option C — Split hosting

| Component | Where | Notes |
| --------- | ----- | ----- |
| Next.js app | Vercel, Railway, Render, Fly.io, your VPS | stateless — scale horizontally |
| PostgreSQL | Supabase, Neon, RDS, your VPS | set `DATABASE_URL` |
| Object storage | Supabase Storage, R2, S3 | set `STORAGE_DRIVER` |
| E-mail | Resend, Postmark | set `RESEND_API_KEY` |
| Realtime | Redis pub/sub or Supabase Realtime | optional, see §11 |

---

## 5. Database configuration

### 5.1 Supabase

1. Supabase → *Project Settings → Database → Connection string → URI*.
2. Use the **session pooler** (port 5432) or direct connection with `?sslmode=require`.
3. Paste into `DATABASE_URL`.
4. Optional: enable Row Level Security policies of your own for extra defence in depth —
   FRIENDBILLY already authorises every query server-side.

### 5.2 Neon

```
postgresql://USER:PASSWORD@ep-xxx-region.aws.neon.tech/neondb?sslmode=require
```

Neon's serverless driver works too (`@neondatabase/serverless`); the standard `pg` pool used
here is supported by Neon over TCP.

### 5.3 Self-managed

`docker compose up -d db` gives you PostgreSQL 16 with a named volume
(`friendbilly-pgdata`). Back it up with `pg_dump` (see §10).

### 5.4 Connection settings

| Variable | Default | Meaning |
| -------- | ------- | ------- |
| `DATABASE_URL` | – | Connection string |
| `DATABASE_SSL` | `true` | Set `false` for a local container without TLS |
| `DATABASE_POOL_MAX` | `10` | Pool size per instance |

---

## 6. Cloud storage configuration

### 6.1 Supabase Storage

```
STORAGE_DRIVER=supabase
SUPABASE_URL=https://PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=service-role-key
SUPABASE_STORAGE_BUCKET=friendbilly
STORAGE_PUBLIC_URL=https://PROJECT.supabase.co/storage/v1/object/public/friendbilly
```

Create the bucket in the Supabase dashboard (public read, private write).

### 6.2 Cloudflare R2 / AWS S3 / MinIO

```
STORAGE_DRIVER=s3
S3_BUCKET=friendbilly
S3_REGION=auto            # Cloudflare R2
S3_ENDPOINT=https://<account>.r2.cloudflarestorage.com
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
STORAGE_PUBLIC_URL=https://cdn.yourdomain.com
```

FRIENDBILLY signs requests with AWS Signature V4 natively — no SDK required.
`S3_ENDPOINT` works for AWS (`https://s3.<region>.amazonaws.com`), R2 and MinIO.

### 6.3 Local disk (single server)

```
STORAGE_DRIVER=local
STORAGE_LOCAL_DIR=storage
```

Files are served by `/api/files/<key>` with HTTP Range support (video scrubbing works).
Mount `storage/` on a persistent volume (see `docker-compose.yml`).

### 6.4 Upload limits

| Type | Max size | Allowed |
| ---- | -------- | ------- |
| Image | 8 MB | jpeg, png, gif, webp |
| Video | 100 MB | mp4, webm, quicktime |
| Audio | 25 MB | mp3, wav, ogg, m4a |
| File | 25 MB | any |

---

## 7. Custom domain & DNS

**No domain is hard-coded anywhere in the code.** Full walkthrough in
[`DOMAIN.md`](DOMAIN.md). Quick version:

1. Buy the domain at your registrar.
2. Add the DNS records your host asks for:
   - Vercel: `A 76.76.21.21` (apex) + `CNAME cname.vercel-dns.com` (www)
   - VPS: `A <your-server-ip>` (apex) + `CNAME yourdomain.com` (www)
   - Cloudflare proxy (orange cloud) is supported; set SSL mode to *Full (strict)*.
3. Set `NEXT_PUBLIC_APP_URL=https://yourdomain.com` and restart/redeploy.
4. Verify: `https://yourdomain.com/api/health` returns JSON.

---

## 8. SSL / HTTPS

| Hosting | How |
| ------- | --- |
| Vercel | Automatic (Let's Encrypt) — nothing to do |
| Caddy | Automatic — point Caddy at your domain and port 3000 |
| Nginx + Certbot | `sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com` |
| Cloudflare | Proxy enabled + SSL/TLS mode *Full (strict)* |

Set `secure: true` on session cookies automatically in production (`NODE_ENV=production`).

---

## 9. Environment variables

Full list with comments: [`../.env.example`](../.env.example).

```bash
# Server (Node)
DATABASE_URL=...            AUTH_SECRET=...        NEXT_PUBLIC_APP_URL=...
STORAGE_DRIVER=...          S3_BUCKET=...          SUPABASE_URL=...
RESEND_API_KEY=...          MAIL_FROM=...          CRON_SECRET=...
AUTO_MIGRATE=true           PGLITE_DATA_DIR=.data/pglite
```

Secrets are read at runtime on the server; only `NEXT_PUBLIC_*` variables reach the browser.

---

## 10. Backups & restore

```bash
npm run backup -- --out /var/backups/friendbilly
# → backups/<timestamp>/database.sql   (pg_dump)
# → backups/<timestamp>/uploads.tar.gz
```

Restore:

```bash
gunzip -c uploads.tar.gz | tar -xz -C storage/
psql "$DATABASE_URL" -f backups/<timestamp>/database.sql
```

Recommended cron (daily 03:00):

```
0 3 * * * cd /srv/friendbillybook && npm run backup -- --out /var/backups/friendbilly >> /var/log/fbb-backup.log 2>&1
```

For Supabase/Neon enable their automatic backups as well (belt and braces).

---

## 11. Real-time at scale

The built-in SSE hub lives in the Node process, so it works perfectly on a single server.
With more than one instance:

1. **Redis pub/sub (recommended)** — install `ioredis`, replace the `publish/subscribe`
   functions in `src/lib/realtime.ts` with `PUBLISH`/`SUBSCRIBE` on a `fbb:events` channel.
2. **Supabase Realtime** — broadcast inserts on `messages` and `notifications` to a
   `realtime.messages` channel and dispatch them to the client.
3. **Polling fallback** — already built in. The client polls every 3 s while a chat is open
   and every 15 s for the conversation list, so nothing is ever lost, only slightly delayed.

---

## 12. Scheduled jobs

| Endpoint | Purpose | Recommended schedule |
| -------- | ------- | -------------------- |
| `GET /api/cron/payouts` | moves due creator payouts to *processing* | daily 03:00 |
| `GET /api/cron/cleanup` | removes expired sessions/tokens and old stories | daily 04:00 |

Protect them with `CRON_SECRET` (sent as `Authorization: Bearer <secret>`). On Vercel the
schedule is declared in `vercel.json`; on a VPS use your system cron:

```
0 3 * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://yourdomain.com/api/cron/payouts
```

---

## 13. Post-deploy checklist

- [ ] `AUTH_SECRET` is 48+ random characters and not the example value
- [ ] `NEXT_PUBLIC_APP_URL` matches your real domain
- [ ] `DATABASE_URL` points at managed PostgreSQL (with provider backups enabled)
- [ ] `STORAGE_DRIVER` is `s3` or `supabase` on serverless hosts
- [ ] `RESEND_API_KEY` configured and a test password reset received
- [ ] Seed accounts deleted or their passwords changed
- [ ] Your own Super Admin created with `npm run admin:create`
- [ ] `https://yourdomain.com/api/health` → `{"status":"healthy"}`
- [ ] `https://yourdomain.com/login` loads over HTTPS
- [ ] Cron endpoints scheduled and `CRON_SECRET` set
- [ ] Backup cron verified by restoring into a scratch database
