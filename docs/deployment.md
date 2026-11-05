# Deployment

## Website (Cloudflare Pages)

The Fresh Culture website is deployed through the Cloudflare Pages project
`freshcultureenterprises`.

- Production branch: `main`
- Build command: `npm run build`
- Output directory: `dist`
- Runtime: Node.js 22 (pinned by `.nvmrc` and required by `package.json`)

Pull-request branches receive Pages preview deployments. A successful preview
does not publish changes to the production branch.

## Workers

The website's production hosting target is Cloudflare Pages. The separate
Workers Builds trigger is intentionally disabled until a Worker entry point,
build command, and deployment target are explicitly configured. Do not use
`wrangler preview` as a production deployment command.

If a Worker is introduced later, configure and validate its own build and
deployment pipeline independently of the Pages website.
