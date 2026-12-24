# Deployment

A merge to `main` goes to production, a pull request gets a preview with a database of its own. The reasons are in [ADR 0009](adr/0009-resend-for-mail-and-errors.md) and [ADR 0010](adr/0010-vercel-and-neon.md).

## Settings in Vercel

| Setting | Production | Preview |
|---|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | from the Neon integration | from the Neon integration, a new branch for each preview. **Never set them by hand**: a preview would then change the real data |
| `BETTER_AUTH_URL` | the public address, with `https://` | not set, the app takes the address of the branch |
| `BETTER_AUTH_SECRET` | its own value: `openssl rand -base64 32` | another value |
| `ADMIN_EMAIL` | the address of the Resend account | the same |
| `RESEND_API_KEY` | the key | the key |
| `EMAIL_FROM` | not set until there is a domain | not set |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from the Google Cloud console | not set: Google knows only the production address |

Never put these values into the repository or a chat. A change needs a new deployment.

In the Google Cloud console the redirect address is `https://<address>/api/auth/callback/google`.

## Watching

- **Errors** in production arrive by e-mail at `ADMIN_EMAIL`. The details are in the logs in Vercel.
- **Outages:** set the repository variable `SITE_URL` in GitHub to the public address, without a slash at the end. The workflow `Uptime` then checks `/api/health` every 30 minutes.

## Importing content

```bash
pnpm db:seed --target production
```

It needs `DATABASE_URL_UNPOOLED` and `ADMIN_EMAIL` of production in the environment, shows the server and asks for confirmation. `--content-only` leaves personal progress out. After importing progress, sign in with a link by e-mail once; Google works after that.
