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

Cloudflare Pages is the only configured deployment target for this website.
The separate Cloudflare Workers Builds configuration was removed because this
repository does not contain a Worker deployment target. Do not recreate a
Workers Builds trigger for this Pages-only project or use `wrangler preview` as
a production deployment command.

If a Worker is introduced later, configure and validate its own build and
deployment pipeline independently of the Pages website. The Pages Git
integration must remain the source of website builds and preview deployments.
