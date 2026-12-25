# Deployment

The server and database are hosted on a VPS provided by Linköping University's computer association [Lysator](https://www.lysator.liu.se/). [Coolify](https://coolify.io) is used to automatically deploy changes, configure the reverse proxy (Caddy) and manage Docker containers.

Any pushed changes to the `dev` branch will trigger a redeploy on the [staging site](https://dev.dunderligan.se), while pushes on `master` go straight to [production](https://dunderligan.se). The commit hash of the current version is shown in the footer of the website:

![Screenshot of footer](../assets/footer.png)

## Docker

The Dockerfile is only used for deployment, while the Docker Compose file is only used for development.

The Dockerfile builds and runs the Node binary. In production the database and other services (currently Postgres and Redis) are managed externally by Coolify, so a Docker Compose isn't needed.

The Docker Compose file is on the other hand used to quickly set up a local environment with the aformentioned services, but doesn't run the app itself.

## Streaming and compression

Live queries (used by pick-ban) are served as server-sent events. Reverse proxies and CDNs must not buffer or compress these responses, or updates will not reach clients until the connection closes. The app sends `Cache-Control: no-transform` on SSE responses to opt out of compression in Caddy and Cloudflare, but if streams still stall, check the proxy configuration (for example, `encode` in Caddy and Cloudflare response compression / body buffering rules).

## Logging

The server logs structured JSON to stdout via [Pino](../src/lib/server/logger.ts), which Docker captures and Coolify displays. Set `LOG_LEVEL` (`fatal`, `error`, `warn`, `info`, `debug` or `trace`) to change verbosity; it defaults to `info` in production and `debug` in development, where logs are pretty-printed instead of JSON.

Every request gets a `requestId` (reused from an incoming `x-request-id` header if present, otherwise generated) that is logged with the request and returned in the `x-request-id` response header. Handler errors are logged through the server `handleError` hook. A log store or dashboard can be added later without changing the app.

## Continuous integration

Every push and pull request runs the [`ci` workflow](../.github/workflows/ci.yml), which type-checks, lints and tests the project (`pnpm check`, `pnpm lint` and `pnpm test`).

The workflow copies the `.env.example` file to `.env` so that the declared environment variables (see [`src/env.ts`](../src/env.ts)) are available and validated during `pnpm check`, `pnpm build` and `pnpm test`.
