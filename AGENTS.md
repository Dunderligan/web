# Agents

The Swedish community tournament Dunderligan's site (production: dunderligan.se, staging: dev.dunderligan.se), a full-stack SvelteKit NodeJS app.
All user-facing text is in Swedish, while code, comments and docs are in English.

## Commands

- `pnpm install`
- `pnpm dev` - Vite dev server on port 5173
- `pnpm check` - type check, always run before finishing
- `pnpm format` - Oxfmt write; `pnpm lint` - Oxfmt check + ESLint
- `pnpm test` - run unit tests (Vitest); `pnpm test:watch` - watch mode
- `pnpm db:push` - sync Drizzle schema to database
- `pnpm db:generate --name <snake_case>` - generate a migration (make sure to pull from main first)
- `pnpm db:migrate` - run migrations; don't run this on a DB managed by `db:push`
- `pnpm dev -- -- --seed` - run dev server with seeded data; **drops the current database**

## Stack

- SvelteKit 3 (configured in `vite.config.ts`), Svelte 5, adapter-node, experimental remote functions
- Drizzle ORM 1.0.0-beta release; make sure docs are correctly dated
- Tailwind v4, Bits UI, Zod v4, Arctic (OAuth), S3 AWS SDK

## Layout

- Standard `src/routes`; the main pages live under `(app)` group (`(app)/+layout.svelte` provides scaffolding)
  - Landing page lives outside `(app)` since it defines its own layout (for instance the large video background)
- `#lib/*` maps to `src/lib/*` through the `imports` field in `package.json`; imports need a file extension (e.g. `#lib/util.ts`)
- `src/env.ts`: declared environment variables, imported from `$app/env/private` (server) or `$app/env/public` (server/browser)
- `src/lib/remote/*.remote.ts`: remote `query`/`command` mutations: Zod-validate, then `roleGuard(AuthRole.X)`
- `src/lib/server/db/schema/`: Drizzle schema, coarsely split by domain
- `src/lib/components/*`
- `src/lib/state/*.svelte.ts`: rune- and context-based client stores
- Unit tests are colocated with the code they cover (`src/lib/**/*.test.ts`); config lives in `vitest.config.ts`
- `docs/`: technical docs; update the relevant file when behavior changes

## UI design

When designing UI for the app, please follow these guidelines:

- Use only the fonts Rajdhani (default) and Inter (`font-display`, used in headings). Rajdhani is intrinsically lighter and smaller, so at least `font-medium` should be used for all main text. `text-lg` and `font-semibold` can also be used liberally with Rajdhani. Don't overuse `font-display`, as it should be reserved for headings and special cases (i.e. hero text on the landing page).
- Keep borders and shadows to a minimum. Instead, rely on spacing, color, and typography to create visual hierarchy. Likewise, use `ring` and `outline` sparingly.
- Stick to the tailwind color palette. In most cases, shades of `gray` and `accent` (Dunderligan-muave) are sufficient.
- Be intentional with copy text. It's common for models to generate placeholder text and useless copy that only serves to muddy the UX. Build clean, concise interfaces that communicate to the user with means other than explanations.
- Use the existing component library whenever possible. Conversely, if you've created a new component that could be reused, consider moving it to its own file in `src/lib/components/*`.
