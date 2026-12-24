import { getRequestEvent, query } from '$app/server';
import search from '#lib/server/search.ts';

import z from 'zod';

export const searchAll = query(
	z.object({
		query: z.string()
	}),
	async ({ query }) => {
		const { locals } = getRequestEvent();

		if (query.trim().length < 3) {
			return {
				results: []
			};
		}

		const items = await Promise.all([
			search.players(query),
			search.rosters(query, locals.user),
			search.seasons(query, locals.user)
		]);

		const results = search.sortItems(items.flat(), query);

		return {
			results
		};
	}
);

export const searchPlayers = query(
	z.object({
		query: z.string()
	}),
	async ({ query }) => {
		if (query.trim().length < 3) {
			return {
				results: []
			};
		}

		const results = await search.players(query);

		return {
			results: search.sortItems(results, query)
		};
	}
);
