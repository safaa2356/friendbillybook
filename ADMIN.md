# FRIENDBILLY — Admin Guide

Everything about the Super Admin Dashboard, the role system and day-to-day moderation.

---

## 1. Getting your first administrator

```bash
cd friendbillybook

# Interactive
npm run admin:create

# Non-interactive
npm run admin:create -- --email you@yourdomain.com --name "Ayann Rivera" --role superadmin
```

Then sign in at `https://yourdomain.com/login` and open **Admin dashboard** (the link is
in the avatar menu, and `/admin` works directly).

The seed script also creates four staff accounts (see the README table). **Delete or
re-password them before going live** — the Admin dashboard can suspend them, or use SQL:

```sql
DELETE FROM users WHERE role <> 'user' AND email IN (
  'ayann@friendbilly.app','admin@friendbilly.app',
  'moderator@friendbilly.app','support@friendbilly.app');
```

---

## 2. Roles and permissions

| Capability | Support | Moderator | Admin | Super Admin |
| ---------- | :----: | :-------: | :---: | :----------: |
| View users / posts / analytics | ✅ | ✅ | ✅ | ✅ |
| Handle reports & complaints | ✅ | ✅ | ✅ | ✅ |
| Moderate comments | ✅ | ✅ | ✅ | ✅ |
| Suspend users | — | ✅ | ✅ | ✅ |
| Remove posts | — | ✅ | ✅ | ✅ |
| Manage groups & pages | — | ✅ | ✅ | ✅ |
| Review verification requests | — | ✅ | ✅ | ✅ |
| Manage users & roles | — | — | ✅ | ✅ |
| Advertisements & monetization | — | — | ✅ | ✅ |
| Payment records & payouts | — | — | ✅ | ✅ |
| Platform configuration | — | — | — | ✅ |
| Assign/change roles | — | — | — | ✅ |

The matrix lives in `src/lib/permissions.ts` (`CAPABILITIES`) and is enforced on the
**server** for every admin API route. Hiding a button in the UI is a convenience, not the
security boundary.

### Changing a role

*Admin → Users → Role dropdown.* Changing a role revokes that member's active sessions so
the new permissions apply on their next sign-in.

---

## 3. Dashboard tour

| Section | What it does |
| ------- | ------------ |
| **Dashboard** | Total/active/new users, posts, comments, groups, pages, reels, listings, open reports, messages, weekly sessions, revenue, ad impressions, signups & posts-per-day charts, top creators, role distribution |
| **Users** | Search, filter by role/status, suspend & reinstate, verify, change role, enable/disable creator payouts |
| **Posts** | Browse every post (including group and page posts), remove anything that breaks the rules |
| **Comments** | Moderate comment threads, delete abusive comments |
| **Groups** | List groups, activate/deactivate, review membership |
| **Pages** | Verify pages, deactivate pages that violate policy |
| **Reports** | Complaint queue from members: open → reviewing → resolved / dismissed; the reporter is notified automatically |
| **Verification** | Approve or reject account verification requests |
| **Advertisements** | Campaign list, spend/impressions/clicks, pause or activate |
| **Monetization** | Creator applications, payout requests (mark paid), creator balances, plans & subscriptions |
| **Payments** | Full ledger of every transaction (subscriptions, payouts, ad revenue) with totals |
| **Analytics** | Signups, posts per day, messages per day, engagement totals, users online in the last 15 minutes |
| **Platform settings** | Super Admin only: general, security, monetization and content configuration |

Every privileged action is written to the **audit log** (`audit_logs` table) with the
administrator, the action, the entity and the reason.

---

## 4. Everyday workflows

### Suspending a member
1. `Admin → Users`, search for the username.
2. Click **Suspend** and confirm.
3. Their sessions are revoked, sign-in is blocked with the reason, and the profile shows a
   suspension notice.
4. **Reinstate** restores access (the account keeps its content).

### Handling a report
1. `Admin → Reports` — the queue is ordered newest first, with the reporter and the reason.
2. Open the reported content (post/comment/user link) and decide.
3. Mark **Resolve** (take down the content / suspend) or **Dismiss** (no violation).
4. The reporter receives an automatic notification.

### Approving a creator for monetization
1. `Admin → Monetization → Applications`.
2. **Approve** flips `monetization_enabled` on the creator and notifies them.
3. Creators can then publish membership plans, run ad campaigns and request payouts.

### Paying out a creator
1. `Admin → Monetization → Creator payouts`.
2. Check the balance and the requested amount.
3. **Mark paid** — the balance is deducted and the ledger updated.
4. The nightly cron (`/api/cron/payouts`) moves due requests into *processing*.

### Verifying an account
1. `Admin → Verification`.
2. **Approve** sets the blue verification badge on the profile; **Reject** sends a notice.

### Changing platform settings
`Admin → Platform settings` (Super Admin only). Four groups:

- **general** — platform name, tagline, support e-mail, default privacy, registration toggle
- **security** — 2FA requirement for staff, max login attempts, session length, minimum
  password length
- **monetization** — creator revenue share, minimum payout, feature switches, payout days
- **content** — post length and upload limits, story lifetime, auto-removal of flagged media

---

## 5. Direct database access (optional)

```bash
# Drizzle Studio — a visual database browser
DATABASE_URL=postgresql://... npm run db:studio
```

Useful tables: `users`, `sessions`, `posts`, `comments`, `reports`, `audit_logs`,
`payments`, `payouts`, `platform_settings`.

---

## 6. API reference (admin)

All admin endpoints require a staff session and the matching capability.

| Method | Endpoint | Purpose |
| ------ | -------- | ------- |
| GET | `/api/admin/stats` | Dashboard statistics and charts |
| GET | `/api/admin/users?q=` | Search and filter users |
| PATCH | `/api/admin/users` | `action`: suspend / unsuspend / verify / role / monetization |
| GET | `/api/admin/posts?q=` | All posts |
| DELETE | `/api/admin/posts` | Remove a post |
| GET | `/api/admin/comments?q=` | All comments |
| DELETE | `/api/admin/comments` | Remove a comment |
| GET | `/api/admin/groups` | All groups |
| PATCH | `/api/admin/groups` | Activate / deactivate / change privacy |
| GET | `/api/admin/pages` | All pages |
| PATCH | `/api/admin/pages` | Verify / deactivate |
| GET | `/api/admin/reports` | Complaint queue |
| PATCH | `/api/admin/reports` | Change status, add resolution |
| GET | `/api/admin/verification` | Verification requests |
| POST | `/api/admin/verification` | Approve / reject |
| GET | `/api/admin/ads` | Campaigns and totals |
| PATCH | `/api/admin/ads` | Pause / activate |
| GET | `/api/admin/monetization` | Applications, creators, payouts, revenue |
| POST | `/api/admin/monetization` | Approve an application or mark a payout paid |
| GET | `/api/admin/payments` | Payment ledger |
| GET | `/api/admin/analytics` | Website + revenue analytics |
| GET | `/api/admin/settings` | Platform configuration |
| PUT | `/api/admin/settings` | Update a configuration group |
| GET | `/api/admin/audit` | *coming soon* — audit log viewer (raw table for now) |

Example:

```bash
curl -X PATCH https://yourdomain.com/api/admin/users \
  -H 'content-type: application/json' \
  -b cookies.txt \
  -d '{"userId":"<uuid>","action":"suspend","reason":"Repeated spam"}'
```

---

## 7. Staff safety checklist

- [ ] Each staff member has their own account (no shared logins)
- [ ] Staff accounts use 2FA (`Settings → Two-factor` in the profile)
- [ ] Seed staff accounts removed before launch
- [ ] `CRON_SECRET` configured so cron endpoints cannot be triggered by anyone
- [ ] `AUTH_SECRET` is a long random value, rotated if it ever leaks
- [ ] Database backups running and a restore rehearsed
