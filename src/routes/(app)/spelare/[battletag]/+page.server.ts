import { db } from '#lib/server/db.ts';
import {
	entityQuery,
	memberQuery,
	nestedDivisionQuery,
	nestedGroupQuery
} from '#lib/server/db/helpers.ts';
import { hiddenGroupFilter } from '#lib/server/db/hidden.ts';
import overwatch from '#lib/server/overwatch.ts';
import { retrieveRosterPlacements } from '#lib/server/standings.js';
import { error } from '@sveltejs/kit';

export const load = async ({ params, locals }) => {
	const battletag = params.battletag.replace('-', '#');

	const player = await db.query.player.findFirst({
		where: {
			battletag
		},
		with: {
			socials: {
				columns: {
					platform: true,
					url: true
				}
			},
			memberships: {
				columns: memberQuery.columns,
				where: {
					roster: {
						group: hiddenGroupFilter(locals.user)
					}
				},
				with: {
					roster: {
						...entityQuery,
						with: {
							group: nestedGroupQuery
						}
					}
				}
			},
			signatureHeroes: {
				columns: {},
				with: {
					hero: true
				}
			},
			aliases: true,
			awards: {
				columns: {
					id: true,
					motivation: true
				},
				with: {
					awardType: true,
					division: nestedDivisionQuery
				}
			}
		}
	});

	if (!player) {
		throw error(404);
	}

	const placements = await retrieveRosterPlacements(player.memberships.map((m) => m.roster.id));

	const memberships = player.memberships.map(({ roster, ...membership }) => {
		if (placements.has(roster.id)) {
			const { finalMatch, ...placement } = placements.get(roster.id)!;
			return {
				...membership,
				roster,
				finalMatch,
				placement
			};
		}

		return {
			...membership,
			roster,
			finalMatch: null,
			placement: null
		};
	});

	const profile = await overwatch.getProfile(battletag, player.overwatchProfileSlug);

	return {
		profile,
		player: {
			...player,
			memberships
		}
	};
};
