import cdn from '#lib/cdn.ts';
import type { SearchItem } from '#lib/types.ts';
import { flattenGroup, compareNullableStrings } from '#lib/util.ts';
import { db } from './db';
import { entityQuery, nestedGroupSummaryQuery } from './db/helpers';
import { hiddenGroupFilter, hiddenSeasonFilter } from './db/hidden';
import type { User } from './db/schema/auth';
import overwatch from './overwatch';

const SEARCH_LIMIT = 10;

async function searchPlayers(query: string): Promise<SearchItem[]> {
	const players = await db.query.player.findMany({
		limit: SEARCH_LIMIT,
		where: {
			OR: [
				{
					battletag: {
						ilike: `%${query}%`
					}
				},
				{
					aliases: {
						name: {
							ilike: `%${query}%`
						}
					}
				}
			]
		},
		columns: {
			id: true,
			battletag: true,
			overwatchProfileSlug: true
		}
	});

	return Promise.all(
		players.map(async (player) => {
			const profile = await overwatch.getProfile(player.battletag, player.overwatchProfileSlug);

			return {
				id: player.id,
				href: `/spelare/${player.battletag.replace('#', '-')}`,
				name: player.battletag,
				type: 'player',
				image: profile.status === 'found' ? profile.profile.avatarUrl : null
			};
		})
	);
}

async function searchRosters(query: string, user: User | null): Promise<SearchItem[]> {
	const rosters = await db.query.roster.findMany({
		limit: SEARCH_LIMIT,
		where: {
			group: hiddenGroupFilter(user),
			name: {
				ilike: `%${query}%`
			}
		},
		columns: entityQuery.columns,
		with: {
			group: nestedGroupSummaryQuery
		}
	});

	return rosters.map((roster) => {
		const { season } = flattenGroup(roster.group);

		return {
			id: roster.id,
			href: `/lag/${roster.slug}/${season.slug}`,
			name: roster.name,
			subtitle: season.name,
			type: 'roster',
			image: cdn.rosterLogoUrl(roster.id, { width: 64 })
		};
	});
}

async function searchSeasons(query: string, user: User | null): Promise<SearchItem[]> {
	const seasons = await db.query.season.findMany({
		limit: SEARCH_LIMIT,
		where: {
			hidden: hiddenSeasonFilter(user),
			name: {
				ilike: `%${query}%`
			}
		},
		columns: entityQuery.columns
	});

	return seasons.map((season) => {
		return {
			id: season.id,
			href: `/stallningar/${season.slug}`,
			name: season.name,
			type: 'season'
		};
	});
}

export function sortSearchItems(items: SearchItem[], query: string): SearchItem[] {
	const lowerQuery = query.toLowerCase();

	return items.sort((a, b) => {
		const aLower = a.name.toLowerCase();
		const bLower = b.name.toLowerCase();

		return (
			longestCommonPrefix(bLower, lowerQuery) - longestCommonPrefix(aLower, lowerQuery) ||
			compareNullableStrings(aLower, bLower) ||
			compareNullableStrings(a.subtitle, b.subtitle)
		);
	});
}

function longestCommonPrefix(a: string, b: string): number {
	const min = Math.min(a.length, b.length);
	let i = 0;
	while (i < min && a[i] === b[i]) {
		i++;
	}
	return i;
}

export default {
	players: searchPlayers,
	rosters: searchRosters,
	seasons: searchSeasons,
	sortItems: sortSearchItems
};
