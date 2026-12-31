# FRIENDBILLY — Architecture

A short map of how the platform is put together, so you can extend it safely.

---

## Stack

| Layer | Choice | Why |
| ----- | ------ | --- |
| Framework | Next.js 15 (App Router, React 19, TypeScript strict) | server components for data-heavy pages, route handlers for the API, one deployable artifact |
| Styling | Tailwind CSS 3 | fast, consistent design system, no runtime cost |
| Database | PostgreSQL via Drizzle ORM | real SQL, typed schema, migrations, no runtime query builder cost |
| Dev database | PGlite (PostgreSQL in WASM) | zero-config local development with the *same* SQL dialect |
| Auth | Custom: scrypt + JWT session cookies + server-side session rows | no vendor lock-in, revocable sessions, 2FA support |
| 2FA | RFC 6238 TOTP implemented on Node `crypto` | no third-party auth dependency |
| Real-time | Server-Sent Events hub + polling fallback | works on any host, degrades gracefully |
| Storage | Pluggable drivers: local disk, S3 (SigV4), Supabase Storage | same code on a VPS and on serverless |
| Icons | lucide-react | consistent, tree-shakeable |

---

## Request flow

```
Browser
  │  fetch('/api/...')  +  httpOnly session cookie
  ▼
Next.js route handler (src/app/api/**)
  │  1. rate limit        (src/lib/ratelimit.ts)
  │  2. session verify    (src/lib/auth.ts  → JWT + DB session row)
  │  3. capability check  (src/lib/permissions.ts)
  │  4. business logic    (Drizzle queries on src/db/schema.ts)
  │  5. side effects      (notifications → realtime hub → SSE clients)
  ▼
PostgreSQL  (+  object storage for media)
```

Server components (e.g. `/feed`, `/profile/[username]`) skip the HTTP hop and call the
query helpers in `src/lib/feed.ts` directly — same authorisation rules, less overhead.

---

## Key modules

| File | Responsibility |
| ---- | -------------- |
| `src/db/schema.ts` | The 47-table schema, enums and relations — the source of truth |
| `src/db/client.ts` | Driver switch (PGlite ↔ PostgreSQL), migration runner |
| `src/lib/feed.ts` | Feed composition, visibility rules, reaction/save hydration |
| `src/lib/auth.ts` | Session creation, verification, revocation, role guards |
| `src/lib/session-core.ts` | JWT signing/verification (also used by middleware) |
| `src/lib/password.ts` | scrypt hashing, token generation, recovery codes |
| `src/lib/totp.ts` | Base32 + TOTP/HOTP for 2FA |
| `src/lib/realtime.ts` | In-process event hub + presence, consumed by `/api/realtime/stream` |
| `src/lib/storage.ts` | Storage driver interface + local/S3/Supabase implementations |
| `src/lib/permissions.ts` | Role → capability matrix (single source of truth for both UI and API) |
| `src/lib/notify.ts` | Creates notification rows and pushes them over the realtime channel |
| `src/lib/profiles.ts` | Profile lookups with friend/follower/post counts |
| `src/middleware.ts` | Route protection: redirects anonymous visitors, gates `/admin` |

---

## Visibility rules (how the feed decides what you see)

Implemented in `canSee()` inside `src/lib/feed.ts`:

1. Blocked users are invisible in both directions.
2. Private accounts are visible only to themselves.
3. Friends-only accounts require an accepted friendship or a follow.
4. Posts marked *friends* require a friendship/follow relationship.
5. Group posts require an approved group membership; page posts require a page follow.
6. Everything else that is public is visible to any signed-in member.

The home feed then **ranks** rather than filters: your own posts score highest, then
friends, then people you follow, then your groups and pages, then everything else —
recency breaks ties.

---

## Realtime design

1. `POST /api/conversations/:id/messages` writes the row and calls
   `publish(memberIds, {type:'message', ...})`.
2. `publish()` emits on the in-process `EventEmitter` (`user:<id>` channels).
3. `/api/realtime/stream` subscribes the current user and writes SSE frames.
4. The browser client (`src/lib/realtime-client.ts`) fans events out to components.
5. If SSE is blocked (some proxies buffer it), the client polls
   `/api/conversations` every 15 s and `/api/conversations/:id/messages` every 3.5 s.

Scaling beyond one instance: replace the `publish/subscribe` implementation with Redis
pub/sub or Supabase Realtime — nothing else changes.

---

## Storage layout

```
storage/
├── avatars/<userId>/<file>
├── covers/<userId>/<file>
├── posts/<userId>/<file>
├── stories/<userId>/<file>
├── reels/<userId>/<file>
├── messages/<userId>/<file>
├── marketplace/<userId>/<file>
├── pages/<pageId>/<file>
├── groups/<groupId>/<file>
└── ads/<userId>/<file>
```

Object keys are `<folder>/<ownerId>/<timestamp>-<random>.<ext>`; the browser receives
`/api/files/<key>` (local driver) or a CDN URL (S3/Supabase). The API route supports HTTP
Range requests so video and audio can be seeked.

---

## Adding a feature

1. **Schema change** → edit `src/db/schema.ts` → `npm run db:generate` → `npm run db:migrate`.
2. **Server logic** → add a helper in `src/lib/` and an API route in `src/app/api/`.
3. **Permissions** → if the feature is staff-only, add the capability to `CAPABILITIES`
   in `src/lib/permissions.ts` and check it with `requireApiCapability()`.
4. **UI** → server component for the page, client component for interactions; fetch
   through the API routes you just created.
5. **Test** → add assertions to `scripts/smoke-test.sh`.

---

## Database at a glance

```
users ──┬── sessions, follows, friendships, blocks
        ├── posts ──┬── reactions, comments, hashtags, saved_posts
        │           └── shareOfId (reposts)
        ├── groups ── group_members
        ├── pages ──── page_followers, page_admins
        ├── listings ── orders
        ├── reels, stories, story_views
        ├── conversations ── conversation_members, messages, message_reactions, typing_indicators
        ├── notifications
        ├── ads, subscription_plans, subscriptions, payments, payouts
        └── reports, verification_requests, monetization_applications, audit_logs
```
