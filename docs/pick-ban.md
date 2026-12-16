# Pick-ban

The pick-ban feature allows teams to pick maps and ban heroes on the site in a live room. Previously, this was informally handled by the team captains via Overwatch lobby chat, and logged manually in the Discord server.

## Ruleset

The pick-ban rules are similar to those used in official Overwatch tournaments such as the Overwatch Championship Series (OWCS). In short, each map is picked by a team from a map pool (or alternatively a fixed order of maps). Before each map, each team is allowed to ban one hero that neither of the teams can use for that map.

<details>
<summary>
    Click to view the full Dunderligan ruleset.
</summary>
Bans abide the following rules:

- Before the first map, the team with the lower seed begins banning. In the group stage, this is based on the roster's initial seed. In the bracket stage, it's based on the results from the group stage.
- Following the first map, the loser of the previous map gets the first ban. In case of a drawn map, the previous first picker keeps their first pick.
- A team can ban any hero that they haven't banned on a previous map (banning a hero the enemy team has previously banned is permitted). If they go second, they cannot ban a hero from the same role as the first team did.
- The team first to ban may choose to let the other team go before.
- A team may not choose to skip their ban.

Map picks abide these rules:

- The same team that is designated first-ban team picks the map; that is, the team that would ban first if it does not concede. If it concedes the first ban, the map pick still stays with it, so the pick and the ban order may diverge.
- Contrary to hero bans, a team may not choose to concede the pick to the other team.
- The map pool may be constrained in these ways:
  - Only a subset of maps may be allowed.
  - The gamemodes may be constrained to a smaller set.
  - Gamemodes previously picked in the match may be disallowed. Here, the first game may have a fixed gamemode. If a match goes long enough that all gamemodes are used, they are refreshed and all gamemodes become available again.
- In some cases, the map pool is fixed per game in a match. In this case, no map selection should be offered.

The available maps and gamemode restrictions may vary by bracket, group and match round.
</details>

## Configuration

Different matches may have different rules depending on bracket stage or group match round. To properly accomodate this and any future expansions, pick-ban includes a decently flexible configuration system.

Any number of configurations can be created for a given season, along with a season-global default configuration. Each configuration can choose to override any part of the ruleset or leave other parts unchanged from its parent (see `$lib/pick-ban/config.ts`). To apply a configuration to a set of matches (a "scope"), `appliedPickBanConfig` rows are created (except for the season-global which is always applied). Each row specifies a scope (bracket, group and optional round) and a configuration to apply to that scope.

When the final ruleset is resolved for a match, each applicable configuration is merged together, with the more specific scopes overriding the less specific ones.

Any value that isn't overriden by any configuration falls back to the default ruleset defined in `$lib/pick-ban/config.ts`. Note that the default ruleset sets `enabled = false`, meaning a match without any applicable configurations will by default have pick-ban disabled.

In the interface, the override behavior is controlled via a checkbox to the left of each setting. Checking it means the current configuration will override that value, while an unchecked box means to inherit it from parent configurations. This is illustrated in the following screenshots, where the first shows a global configuration and the second shows a scoped one:

<img src="../assets/pick-ban-1.png" alt="Global configuration" />
<img src="../assets/pick-ban-2.png" alt="Scoped configuration" />

## Architecture
