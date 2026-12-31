# FRIENDBILLY — Domain, DNS & SSL

**FRIENDBILLY contains no hard-coded domain.** Everything that generates a link (password
reset, e-mail verification, canonical URLs) is built from `NEXT_PUBLIC_APP_URL`, so you can
buy and connect any domain at any time — before or after deployment.

---

## 1. Buy your domain

Any registrar works. Popular choices: **Cloudflare Registrar** (at cost, no markup),
Namecheap, GoDaddy, Google Domains, Porkbun.

Search for the name you want — e.g. `friendbilly.app`, `friendbilly.com`,
`getfriendbilly.com`. The brand inside the product stays **FRIENDBILLY**; the domain is
yours to choose.

---

## 2. Point the domain at your host

### 2.1 If you host on Vercel

| Type | Name | Value |
| ---- | ---- | ----- |
| A | `@` | `76.76.21.21` |
| CNAME | `www` | `cname.vercel-dns.com` |

(You can also add the domain in the Vercel dashboard — *Project → Settings → Domains →
Add* — and Vercel will tell you the exact records, including the `A`/`AAAA` records for
some regions.)

### 2.2 If you host on your own VPS

| Type | Name | Value |
| ---- | ---- | ----- |
| A | `@` | your server's public IPv4 |
| AAAA | `@` | your server's IPv6 (optional) |
| CNAME | `www` | `yourdomain.com` |

### 2.3 If you use Cloudflare DNS

1. Add the domain to Cloudflare and change the nameservers at your registrar.
2. Set the records above.
3. Turn the orange cloud **on** (proxied) or **off** (DNS only — required for e-mail).
4. Cloudflare → *SSL/TLS → Overview* → set **Full (strict)** once your origin has a
   certificate (§4). Until then use **Full**.

### 2.4 www or non-www?

Pick one and redirect the other. With Cloudflare, enable *Always Use HTTPS* and add a
redirect rule, or in Nginx:

```nginx
server {
    listen 80;
    server_name www.yourdomain.com;
    return 301 https://yourdomain.com$request_uri;
}
```

---

## 3. Tell the app which domain you use

```bash
# .env / hosting provider environment variables
NEXT_PUBLIC_APP_URL=https://yourdomain.com
```

Then restart the app (`docker compose restart app`) or redeploy (`vercel --prod`).

Verify:

```bash
curl https://yourdomain.com/api/health
# {"status":"healthy","app":"FRIENDBILLY","database":"postgres",...}
```

Any password-reset e-mail you trigger now will contain your real domain.

---

## 4. SSL / HTTPS

| Host | How to get a certificate |
| ---- | ----------------------- |
| **Vercel** | Automatic — nothing to do. The `*.vercel.app` and your domain are covered. |
| **Caddy** | Automatic. `yourdomain.com { reverse_proxy 127.0.0.1:3000 }` — Caddy obtains and renews the certificate for you. |
| **Nginx + Certbot** | `sudo apt install certbot python3-certbot-nginx` then `sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com`. Certbot also rewrites Nginx to redirect HTTP → HTTPS. |
| **Cloudflare proxy** | Certificates are issued by Cloudflare; use SSL mode *Full (strict)* so traffic to your origin is encrypted too. |

### Renewal

- Certbot installs a systemd timer (`certbot.timer`) — renewals are automatic.
  Verify with `sudo certbot renew --dry-run`.
- Caddy renews automatically.
- Vercel renews automatically.

---

## 5. A complete Nginx + Certbot setup

```nginx
# /etc/nginx/sites-available/friendbilly
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    client_max_body_size 120M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 3600s;
        proxy_buffering off;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/friendbilly /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

> `proxy_buffering off` is required for the Server-Sent Events channel used for live
> messaging; without it messages still arrive (polling fallback) but with delay.

---

## 6. Connecting an existing domain you already own

1. Point the records (§2) — DNS propagation takes a few minutes to 48 hours.
2. Set `NEXT_PUBLIC_APP_URL` (§3) and redeploy.
3. Nothing else in the code needs to change: links, e-mails and cookies all follow the
   environment variable.
4. If you change the domain later, update `NEXT_PUBLIC_APP_URL` and redeploy — sessions
   remain valid because they are signed with `AUTH_SECRET`, not with the domain. (Keep
   `AUTH_SECRET` the same so your users stay signed in.)

---

## 7. Checklist

- [ ] Domain registered and owned by you
- [ ] `A`/`CNAME` records point at the host
- [ ] `www` ↔ apex redirect configured (pick one)
- [ ] HTTPS works — `https://yourdomain.com` shows a padlock
- [ ] `NEXT_PUBLIC_APP_URL=https://yourdomain.com` set and app restarted
- [ ] `https://yourdomain.com/api/health` returns `"status":"healthy"`
- [ ] A password-reset e-mail arrives with links pointing at your domain
- [ ] Cloudflare proxy (if used) is on *Full (strict)*, not *Flexible*
