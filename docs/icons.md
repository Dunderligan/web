# Icons

Overwatch's own role and gamemode icons live in `src/lib/assets/icons` and are rendered by the `RoleIcon` and `GamemodeIcon` components. Roles without an official icon (flex, coach and manager) fall back to the default Phosphor icons inside `RoleIcon`.

## Fetching assets

```bash
pnpm icons:fetch
pnpm maps:fetch
```

`icons:fetch` downloads the role icons from the [OverFast API](https://overfast-api.tekrop.fr/) (which sources them from Blizzard) and the gamemode icons from OverFast's static files. `maps:fetch` downloads map screenshots from the same project.

## Adding a gamemode

1. Add the slug to the `GAMEMODES` list in `scripts/fetch-icons.mjs` so it can be refreshed.
2. Run the script to download the new gamemode's icon to `src/lib/assets/icons/gamemodes`.
3. Import it in `src/lib/components/ui/GamemodeIcon.svelte` and add it to the icon map.
