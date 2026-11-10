# Fresh Culture inbound email Worker

This Worker receives mail for `*@freshcultureenterprises.com.ng`, stores proposal replies through the Supabase Edge Function, and forwards every inbound message to the verified Gmail destination.

## Required configuration

Set these Worker secrets/vars before activating the catch-all route:

- `SUPABASE_FUNCTION_URL`: `https://emtbvynxqlfqsmwhvbab.supabase.co/functions/v1/receive-client-proposal-reply`
- `INBOUND_EMAIL_WORKER_SECRET`: a long random secret shared with the Supabase Edge Function
- `GMAIL_FORWARD_TO`: `freshcultureenterprises@gmail.com`

The Gmail destination must first be added and verified in Cloudflare Email Routing.

## Deploy

From this directory:

```sh
npm install
npx wrangler secret put INBOUND_EMAIL_WORKER_SECRET
npx wrangler secret put SUPABASE_FUNCTION_URL
npx wrangler secret put GMAIL_FORWARD_TO
npm run deploy
```

The Wrangler `addresses` configuration creates a catch-all route. Do not deploy/activate it until the Cloudflare Email Routing DNS onboarding is complete and the Gmail destination is verified.

The Worker stores proposal aliases matching `proposal-{proposal UUID}@freshcultureenterprises.com.ng`. Other inbound addresses are forwarded to Gmail but are not added to the proposal conversation table.

Attachments are forwarded intact to Gmail. The dashboard stores attachment names, MIME types, and sizes; it does not store attachment binaries.
