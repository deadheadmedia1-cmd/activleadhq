# Environment

Phase A, the fictional demo, does not read secrets.

Phase B reads a local database URL and an auth secret from `.env.local`. `npm run db:up` creates that file when it is missing. Do not commit it, paste it into chat, or copy it into source.

The app connects as `activlead_app`, a role that cannot bypass row-level security. Schema changes use the separate admin URL.

Cookie sessions are `HttpOnly` and `SameSite=Lax`. `Secure` is set only when `APP_ORIGIN` is HTTPS. This local server is HTTP, so the cookie is not marked Secure.

No mail provider is configured. No external AI model is named, so `AI_PROVIDER_KEY` is not sent anywhere. Stripe keys alone do not open checkout. Checkout and the billing portal open only when `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRICE_ID` are set and `BILLING_VERIFIED` is exactly `verified`. Set that value only after a signed billing notice has been accepted in that environment and the result is written in the decision log. A checkout return does not change the plan. Founder access is a database role set by the local operator; the app cannot grant it.

| Name | Use |
|---|---|
| `DATABASE_URL` | App role connection |
| `DATABASE_ADMIN_URL` | Local schema setup only |
| `APP_DB_PASSWORD` | App role password |
| `POSTGRES_PASSWORD` | Local container superuser |
| `AUTH_SECRET` | Reserved for session signing |
| `APP_ORIGIN` | `http://127.0.0.1:3000` |
| `STRIPE_SECRET_KEY` | Stripe API secret, server only |
| `STRIPE_WEBHOOK_SECRET` | Verifies billing notices |
| `STRIPE_PRICE_ID` | Server-side price, never taken from the browser |
| `BILLING_VERIFIED` | Set to `verified` only after a signed billing notice succeeds in that environment |
| `AI_PROVIDER_KEY` | Reserved. Not used until a provider is named |
| `AI_MODEL` | Reserved. Not used until a provider is named |

Dev server: `npm run dev` binds to `127.0.0.1:3000`.
