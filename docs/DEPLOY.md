# Deploying Tsumugi

**State (2026-11-30): deployed.** Website: **https://tsumugi-webapp.vercel.app**. API: **https://tsumugi-moekoworks-api-mnlt.onrender.com** (Render free, Singapore). Database: Atlas free cluster `tsumugi` (Singapore). Not yet checked with a signed-in account: section 4.

```text
Browser ──► Vercel (the website, and /api forwarded) ──► Render (the API) ──► MongoDB Atlas
```

The browser only ever talks to the Vercel address, so the sign-in cookie stays first-party. Configuration lives in [`vercel.json`](../vercel.json) and [`render.yaml`](../render.yaml).

**Never paste passwords or connection strings into chat or commit them.** Type them into the provider's dashboard.

## 1. Database: MongoDB Atlas

Done: project **Tsumugi**, free cluster **tsumugi** (AWS, Singapore).

Done: a database user exists. **Still recommended:** it has full administration rights. Add a user `tsumugi-api` (**Database Access → Add New Database User**) with a generated password and read and write access to the `tsumugi` database only, then put it in `MONGODB_URI` on Render. The string looks like this; keep it private:

`mongodb+srv://tsumugi-api:YOUR_PASSWORD@tsumugi.u2tqjtq.mongodb.net/tsumugi?retryWrites=true&w=majority`

## 2. API: Render

Done: the Blueprint `tsumugi` was approved and created the free web service **tsumugi-moekoworks-api-mnlt** in Singapore.

Done: Atlas **Network Access** allows Render's Singapore ranges `74.220.52.0/24` and `74.220.60.0/24` (copied from **Connect → Outbound** on the [service page](https://dashboard.render.com/web/srv-dc6a1895efls73b0q4ng)), and the owner's home address. If Render changes its ranges, the log shows `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR`: add the new ones.

A push that changes nothing under `Server/` does not redeploy the API; use **Manual Deploy** if needed.

## 3. Website: Vercel

Done: project `tsumugi-webapp` is connected to the repository (Node 22), so every push to `main` deploys it.

`vercel.json` forwards `/api` to the service above. If the service is ever recreated, **use the host name Render shows**: `tsumugi-api.onrender.com` belongs to some other service, and a wrong address would send sign-ins to a stranger.

## 4. Check the live site

- ✅ Checked 2026-11-30 without an account: health, a database read, writes refused from other origins, protected data refused when signed out, no caching, no console errors.
- Create an account, a project, a task, and a note; sign out and in again. Open `/demo`.
- **Caller addresses (`TRUST_PROXY`).** Account → activity should show your own network address with its last part removed. If it shows an address of a hosting company, raise `TRUST_PROXY` in Render by one and sign in again. Then send a request with a made-up `X-Forwarded-For` header to both the Vercel and the Render address: the made-up address must not appear.
- When the accounts you want exist, set **SIGNUPS_OPEN** to `false` in Render to stop strangers filling the database.

## What free hosting means

| Service | Limit to know |
| --- | --- |
| Render free | Sleeps after 15 minutes without visitors; the next visit waits about a minute. 750 hours a month. [Details](https://render.com/docs/free) |
| Atlas free | 512 MB. No automatic backups: use Account → download your data. [Details](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) |
| Vercel Hobby | Non-commercial, personal use only. [Details](https://vercel.com/docs/limits/fair-use-guidelines) |

## Not ready for the public yet

- No password recovery or email verification: a forgotten password cannot be reset.
- The legal pages are drafts with unfilled placeholders (and ask search engines not to index them).
- Rate limits are kept in memory and start again when the API restarts.
- See [PLAN-C-01](PLAN-C-01.md) for the remaining owner items.

## Undoing a deployment

Vercel: open the project's Deployments and roll back to an earlier one. Render: **Manual Deploy → Deploy a specific commit**. Neither changes the database.

## Mobile app

Release builds use the website's address, `https://tsumugi-webapp.vercel.app/api/v1`, without extra flags, so a moved server only needs `vercel.json` changed ([PLAN-D-02](PLAN-D-02.md)).
