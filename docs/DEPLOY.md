# Deploying Tsumugi

**State (2026-11-29):** the configuration is written and tested on a local production-like copy. A Vercel project `tsumugi-webapp` exists with the address **https://tsumugi-webapp.vercel.app**. **Nothing is deployed yet:** the database (step 1) and the Render service (step 2) need the owner.

```text
Browser ──► Vercel (the website, and /api forwarded) ──► Render (the API) ──► MongoDB Atlas
```

The browser only ever talks to the Vercel address, so the sign-in cookie stays first-party. Configuration lives in [`vercel.json`](../vercel.json) and [`render.yaml`](../render.yaml).

**Never paste passwords or connection strings into chat or commit them.** Type them into the provider's dashboard.

## 1. Database: MongoDB Atlas (owner)

1. Sign in at <https://cloud.mongodb.com> and create a **Free** cluster in **Singapore**, the same region as the API.
2. Create a database user with a generated password. Letters and digits only avoids having to encode it in the address.
3. Choose **Connect → Drivers** and copy the connection string. Put the password in, and add the database name `tsumugi` before the `?`:
   `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/tsumugi?retryWrites=true&w=majority`
4. Network access is set in step 2.

## 2. API: Render (owner)

1. Sign in at <https://dashboard.render.com> and choose **New → Blueprint**.
2. Connect the GitHub repository `PastelSalt/tsumugi-webapp`. Render reads `render.yaml` and creates **tsumugi-moekoworks-api**.
3. Enter **MONGODB_URI** (from step 1) and **SIGNUPS_OPEN** = `true`, then apply.
4. The first deployment cannot reach the database yet. On the service page open **Connect → Outbound**, copy the address ranges, and add each in Atlas under **Network Access**. These ranges are shared by Render's services in the region. Allowing `0.0.0.0/0` instead is simpler and less safe.
5. Choose **Manual Deploy → Deploy latest commit**.
6. Open `https://<your service>.onrender.com/api/v1/health`. It should answer `{"data":{"status":"ok"}}`.

## 3. Website: Vercel

1. In `vercel.json`, replace `render-url-not-set.invalid` with the service's real host name. **Check it is yours:** `tsumugi-api.onrender.com` belongs to some other service, and a wrong address would send sign-ins to a stranger.
2. Commit and push.
3. Connect the Vercel project to the repository (`vercel link`, then `vercel git connect`). Every push to `main` then deploys the website.

## 4. Check the live site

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

A release build points at the API: `flutter build apk --release --dart-define=API_BASE=https://<your service>.onrender.com/api/v1`.
