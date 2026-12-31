# FRIENDBILLY — Security

How the platform protects accounts, data and the community.

---

## 1. Authentication

| Area | Implementation |
| ---- | -------------- |
| Password hashing | **scrypt** (N=16384, r=8, p=1, 64-byte key, 16-byte random salt) — memory-hard, built into Node, no native dependency |
| Comparison | `crypto.timingSafeEqual` (constant time) |
| Sessions | Signed **JWT (HS256)** in an `httpOnly`, `SameSite=Lax`, `Secure` (production) cookie + a **server-side session row** so any session can be revoked instantly |
| Session lifetime | 30 days, refreshed on use; changing a password revokes every other device |
| User enumeration | Login failures return one generic message and add an artificial delay |
| Two-factor | **RFC 6238 TOTP** (6 digits / 30 s) with 8 single-use recovery codes stored hashed |
| Password recovery | Random 32-byte token, HMAC-hashed in the database, single use, 1-hour expiry |

Session cookies carry the signed JWT; the raw session token is stored only as an HMAC hash.
Changing `AUTH_SECRET` invalidates every session on the platform (useful after a leak).

---

## 2. Authorisation

Four staff roles plus the regular member role:

```
user < support < moderator < admin < superadmin
```

- The capability matrix (`src/lib/permissions.ts`) maps every privileged action to the roles
  allowed to perform it.
- Every admin API route calls `requireApiCapability(...)` **on the server** — the dashboard
  UI only hides what a role cannot do.
- Middleware protects the `/admin` surface and redirects anonymous visitors to `/login`.
- Private accounts, friends-only posts, private groups and page posts are all filtered by
  `canSee()` on the server, so nothing leaks through the API.

---

## 3. Abuse protection

| Vector | Protection |
| ------ | ---------- |
| Brute-force login | 20 attempts / 15 min per IP **and** 10 per account |
| Credential stuffing | Per-account limiter + generic errors + artificial delay |
| Registration spam | 10 sign-ups / hour per IP |
| Post flooding | 30 posts / 10 min |
| Comment flooding | 40 comments / 10 min |
| Upload flooding | 60 uploads / 10 min |
| Report abuse | 20 reports / hour |
| Spam content | Pattern filter (repeated characters, link stuffing, known spam phrases) |

Rate limits are in-memory per process (see `src/lib/ratelimit.ts`). For multi-instance
deployments, move the counters to Redis — the interface is a single function.

---

## 4. Content safety

- Members report posts, comments, users, groups, pages, messages and listings.
- Reports enter the admin queue with reason, reporter and status.
- Moderators can remove posts/comments, suspend members, deactivate groups and pages.
- Every staff action is written to `audit_logs` with actor, action, entity and reason.
- Suspended members are signed out, blocked at sign-in and shown a suspension notice.
- Users can block each other; blocked pairs cannot see each other's content in either
  direction, and cannot message or comment.

---

## 5. Data & transport

- All cookies are `httpOnly` + `SameSite=Lax` + `Secure` in production.
- Security headers on every response: `X-Frame-Options: DENY`, `X-Content-Type-Options:
  nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- HTTPS is mandatory in production (Vercel, Caddy and the Certbot guide in
  `docs/DOMAIN.md`).
- SQL injection is impossible: every query goes through Drizzle's parameterised builder.
  The only raw SQL is generated, non-parameterised reporting aggregates.
- Uploads are validated by MIME type and size, renamed to a random filename and stored
  outside the web root; they are streamed back through a controlled route.

---

## 6. Secrets

| Secret | Purpose | Where it lives |
| ------ | ------- | -------------- |
| `AUTH_SECRET` | Signs session cookies and reset tokens | hosting provider secret store / `.env.local` (never committed) |
| `DATABASE_URL` | Database credentials | hosting provider secret store |
| `S3_SECRET_ACCESS_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Object storage | hosting provider secret store |
| `RESEND_API_KEY` | E-mail sending | hosting provider secret store |
| `CRON_SECRET` | Protects scheduled endpoints | hosting provider secret store |

`.gitignore` excludes `.env*`, `storage/`, `.data/` and `backups/`.

---

## 7. Before you launch

- [ ] `AUTH_SECRET` = 48+ random characters (`openssl rand -base64 48`)
- [ ] Default seed accounts deleted or re-passworded
- [ ] `NODE_ENV=production` (enables secure cookies and 413-size limits)
- [ ] HTTPS enforced; `NEXT_PUBLIC_APP_URL` = `https://yourdomain.com`
- [ ] `CRON_SECRET` set
- [ ] Database backups scheduled and a restore tested
- [ ] Staff accounts have 2FA enabled
- [ ] Storage driver switched from `local` to S3/Supabase on serverless hosts

---

## 8. Reporting a vulnerability

Contact the platform owner directly (the address configured in `MAIL_FROM`). Please
include reproduction steps, the affected URL and the impact.
