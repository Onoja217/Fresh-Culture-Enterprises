# Fresh Culture inbound email Worker

This Worker receives mail for proposal-specific addresses on `freshcultureenterprises.com.ng`, stores proposal replies through the Supabase Edge Function, and forwards every inbound message to the verified Gmail destination.

## Required configuration

The production Worker already has these bindings configured:

- `SUPABASE_FUNCTION_URL`: `https://emtbvynxqlfqsmwhvbab.supabase.co/functions/v1/receive-client-proposal-reply`
- `INBOUND_EMAIL_WORKER_SECRET`: a protected Worker secret shared with the Supabase Edge Function
- `GMAIL_FORWARD_TO`: `freshcultureenterprises@gmail.com`

The Gmail destination has been verified in Cloudflare Email Routing.

## Deploy the Worker without activating inbound routing

From this directory:

```sh
npm install
npm run typecheck
npm run deploy
```

The Wrangler configuration deliberately omits `addresses` during this first deployment. It preserves existing plain-text bindings and does not create or enable a catch-all route. Configure Email Routing only after the deployed Worker and shared-secret integration have been tested.

## Routing and reply behavior

Each proposal email uses a unique reply-to address:

`proposal-{proposal UUID}@freshcultureenterprises.com.ng`

The Cloudflare Email Worker forwards every inbound message to Gmail. For proposal aliases, it also sends parsed message content and attachment metadata to the Supabase Edge Function. Attachments are forwarded intact to Gmail; the dashboard stores attachment names, MIME types, and sizes, not attachment binaries.

## Health check

After deployment, open:

`https://fresh-culture-proposal-replies.<your-workers-dev-subdomain>.workers.dev/health`

A successful deployment returns JSON with `status: "ok"`. This checks Worker availability only; it does not test inbound email delivery.
