import { query } from '$app/server';
import { db } from '#lib/server/db.ts';
import { nestedGroupSummaryQuery } from '#lib/server/db/helpers.ts';
import type { RosterWithGroupSummary } from '#lib/types.ts';
import z from 'zod';
import { roleGuard } from './auth.remote';
import { AuthRole } from '#lib/auth-role.ts';

export const queryTeams = query(
	z.object({
		query: z.string(),
		excludeSeasonId: z.uuid().optional(),
		excludeTeamId: z.uuid().optional()
	}),
	async ({ query, excludeSeasonId, excludeTeamId }) => {
		await roleGuard(AuthRole.ADMIN);

		// gather rosters that match the query from any team/season
		const rosters = await db.query.roster.findMany({
			limit: 15,
			where: {
				name: { ilike: `%${query}%` },
				...(excludeSeasonId && {
					group: { division: { season: { NOT: { id: excludeSeasonId } } } }
				}),
				...(excludeTeamId && {
					team: { NOT: { id: excludeTeamId } }
				})
			},
			columns: {
				id: true,
				name: true,
				slug: true
			},
			with: {
				team: {
					columns: {
						id: true
					}
				},
				group: nestedGroupSummaryQuery
			}
		});

		// group the rosters by their team
		const teams = new Map<string, RosterWithGroupSummary[]>();

		for (const { team, ...roster } of rosters) {
			const teamRosters = teams.get(team.id) ?? [];
			teamRosters.push(roster);
			teams.set(team.id, teamRosters);

			// return max 5 unique teams
			if (teams.size >= 5) break;
		}

		return teams;
	}
);
