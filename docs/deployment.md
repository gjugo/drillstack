# Deployment

A merge to `main` goes to production. A pull request gets [no preview](#previews-are-off). The reasons are in [ADR 0009](adr/0009-resend-for-mail-and-errors.md) and [ADR 0010](adr/0010-vercel-and-neon.md).

## Settings in Vercel

| Setting | Production |
|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | from the Neon integration. Never set them by hand |
| `BETTER_AUTH_URL` | the public address, with `https://` |
| `BETTER_AUTH_SECRET` | a random value: `openssl rand -base64 32` |
| `ADMIN_EMAIL` | the address of the Resend account |
| `RESEND_API_KEY` | the key |
| `EMAIL_FROM` | `Name <address>` at a domain verified in Resend |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from the Google Cloud console |
| `REGISTRATION` | `open`: everybody can register. Not set: only invited people |
| `GUESTS` | `open` |
| `NEW_CONTENT` | not set: new content is visible at once. `draft` if the admin wants to release it first |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | from Cloudflare |
| `PRIVACY_CONTACT` | name and e-mail address for the privacy page and the terms; everybody can read them |

Never put these values into the repository or a chat. A change needs a new deployment.

In the Google Cloud console the redirect address is `https://<address>/api/auth/callback/google`.

## Changing the address

1. Add the new domain in Vercel and in Resend, set the DNS records, and add the host name to the Turnstile widget.
2. Change `BETTER_AUTH_URL` and `EMAIL_FROM` for production and deploy again. Everybody signs in once more; progress stays, except that of guests, who cannot sign in again.
3. Remove the connector in Claude and add it at the new `/api/mcp`, with the same tool permissions. Then point the scheduled tasks to the new connector: until then their runs fail.
4. Change the repository variable `SITE_URL`, and the redirect address in the Google Cloud console.

## Guests

`GUESTS=open` lets visitors use the app without an account ([ADR 0012](adr/0012-guests-are-real-accounts.md)). At a public address the app does not start without the Turnstile keys and `PRIVACY_CONTACT`, so set all four, then deploy.

The keys come from the Cloudflare dashboard under Turnstile: add a widget in "Managed" mode for the host name of the app, without `https://`. After a change of the address add the new host name there. If Cloudflare has a problem and nobody can sign in, set `GUESTS=closed`, remove both keys and deploy.

## Registration and invitations

Registration is open in production, so nobody needs an invitation. To close it, remove `REGISTRATION` in Vercel and deploy again; existing accounts keep working.

While it is closed, only invited people can create an account ([ADR 0013](adr/0013-invitations-by-address.md)). Enter the address at `/admin/users` under "Invited", then tell the person to ask for a sign-in link with it: the app sends them nothing. Somebody who has tried the app as a guest opens the link in the same browser and keeps their progress.

## Previews are off

Since 29 December 2026 a pull request gets no preview: nobody used them, and each one took a Neon branch that stayed after the merge, until the 10 of the free plan were used up. The setting is `previewDeploymentsDisabled` of the Vercel project. Pull requests are still tested by the GitHub job `check`.

Before turning previews on again:

- Turn on **Vercel Authentication** for previews and **Git Fork Protection**: the database branch of a preview may hold a copy of the real data, and this repository is public.
- Never set `DATABASE_URL` for previews by hand: they would then change the real data. The Neon integration gives each one a branch, `preview/<git branch>`.
- Previews need a `BETTER_AUTH_SECRET` of their own. Of the other settings above they get only `ADMIN_EMAIL` and `RESEND_API_KEY`.
- Plan for the cleanup: after each merge the branch of the pull request has to be deleted in Neon, but never `main` or one with `_old_` in its name, which is a backup from a restore.

## Watching

- **Errors** in production arrive by e-mail at `ADMIN_EMAIL`. The details are in the logs in Vercel. To check the way there, for example after a change of the sender, press "Send a test error" at the end of the Content page.
- **New users:** every registration arrives by e-mail at `ADMIN_EMAIL`, at most 20 a day; guests do not count. `/admin/users` lists all of them.
- **Outages:** set the repository variable `SITE_URL` in GitHub to the public address, without a slash at the end. The workflow `Uptime` then checks `/api/health` every 30 minutes.

## Rolling back a deployment

From Vercel's documentation of December 2026; **never tried here**.

1. `vercel rollback` puts the previous version live, without a new build. The free Hobby plan can go back only this one step. The database stays as it is, so this works only while the previous version fits its structure.
2. Check `/api/health`, then fix the problem and merge it. After a rollback Vercel no longer puts merges live by itself: `vercel promote <deployment>` with the fixed version does that, and turns it on again. `vercel ls --environment production` lists the versions.

## Restoring the database

From Neon's documentation of December 2026; **never tried here**. The free plan keeps 6 hours of history, so older damage cannot be undone this way.

1. In the Neon console open Branches, then New branch. Choose the production branch as parent and "Branch data and schema from a past point in time", with a time before the damage.
2. Check the data of the new branch in the SQL Editor. It is a copy of real data: keep the automatic deletion on.
3. If the time is right, open the production branch, then Backup & Restore, then "Restore from history", and choose the same time. **This overwrites the live data.** Neon keeps the state before it as a branch with `_old_` in its name. The connection address stays the same.
4. Check `/api/health` and sign in. If the damage came from a deployment, roll that back too, or it happens again.

## Daily content

Scheduled tasks in the cloud write new content through `/api/mcp`. Their setup is in [docs/tasks/README.md](tasks/README.md). After a change of the address the connector must be added again.

## Importing content

```bash
pnpm db:seed --target production
```

It needs `DATABASE_URL_UNPOOLED` and `ADMIN_EMAIL` of production in the environment, shows the server and asks for confirmation. `--content-only` leaves personal progress out. After importing progress, sign in with a link by e-mail once; Google works after that.
