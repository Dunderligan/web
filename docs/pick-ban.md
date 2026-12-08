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

The pick-ban system is split into a pure shared rule engine, PostgreSQL persistence, a transactional server service, ephemeral presence, a live snapshot stream, and a background sweeper.

```
Client (Svelte context)
  ├─ commands (ready, decision, report, heartbeat) ──▶ Remote functions
  │                                                      ├─ Presence store (Redis / memory)
  │                                                      └─ PickBanService (DB tx + row lock)
  │                                                             │
  └─ live query subscription ◀── In-process event bus ◀─────────┘ (on commit)

Background sweeper (5s loop) ──▶ auto-create rooms / delete idle rooms / timeout fallbacks
```

### Data flow

1. **Room creation**: A room is created automatically by the sweeper 15 minutes before a scheduled match (or manually by an admin). At creation, the resolved configuration and both teams' seeds are snapshotted onto the `room` row so later config or standings edits cannot alter history.
2. **Presence & ready check**: While a room is `open`, connected team members send periodic heartbeats stored ephemerally in Redis (or in-memory in single-instance setups). Once a connected captain from each team confirms readiness, the room transitions to `in_progress` and opens the first map.
3. **Decisions & reporting**: Captain actions are sent via remote commands, validated against the shared rule engine inside a `SELECT ... FOR UPDATE` transaction with a monotonic version check, and persisted to `room_map`, `room_decision`, and `room_report`. After committing, the server broadcasts the updated room snapshot to connected viewers.
4. **Completion**: When both captains agree on a map result (or an admin resolves a dispute), the room either advances to the next map or closes as `finished` and writes the final score back to the `match` table.

### Key modules

- **Shared rule engine (`src/lib/pick-ban/`)**: Side-effect-free logic shared by server and client for config merging, first-ban order, map/hero eligibility, decision progression, fallback selection, and match win conditions.
- **Database schema (`src/lib/server/db/schema/pick-ban.ts`)**: Catalog (`gamemode`, `map`), configuration (`pick_ban_config`, `applied_pick_ban_config`), and room state (`room`, `room_map`, `room_decision`, `room_report`), enforcing at most one active room per match.
- **Server state & live updates (`src/lib/server/pick-ban/`, `src/lib/remote/pick-ban*.remote.ts`)**: Handles room mutations, Redis/in-memory presence, and SvelteKit `query.live` subscriptions backed by an in-process pub/sub bus (`room-events.ts`) that coalesces snapshots.
- **Background sweeper (`src/lib/server/pick-ban/sweeper.ts`)**: Started in `src/hooks.server.ts`; polls every 5 seconds to auto-create upcoming rooms, remove auto-created rooms left idle for 60 minutes, and apply random eligible fallback decisions on expired deadlines.
- **Client (`src/routes/(app)/pick-ban/[id]/`, `src/lib/state/pick-ban.svelte.ts`)**: SSR loads the initial state and catalogs; the client opens the live subscription, runs local countdown/heartbeat timers, and derives UI state directly from the shared rule engine.
