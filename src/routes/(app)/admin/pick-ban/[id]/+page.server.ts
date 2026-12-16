import { db } from '#lib/server/db.ts';
import {
	nestedBracketQuery,
	nestedGroupSummaryQuery,
	seasonQuery
} from '#lib/server/db/helpers.ts';
import pickBanService from '#lib/server/pick-ban/index.ts';
import { error } from '@sveltejs/kit';

export const load = async ({ params, depends }) => {
	depends('admin:pick-ban');

	const data = await db.query.pickBanConfig.findFirst({
		where: {
			id: params.id
		},
		with: {
			season: seasonQuery,
			applications: {
				with: {
					bracket: nestedBracketQuery,
					group: nestedGroupSummaryQuery
				}
			}
		}
	});

	if (!data) {
		throw error(404, 'Pick-ban config not found');
	}

	const { applications, season, ...config } = data;

	const [parentConfig, maps, gamemodes] = await Promise.all([
		config.isGlobal ? null : pickBanService.getSeasonGlobalConfig(config.seasonId),
		db.query.map.findMany(),
		db.query.gamemode.findMany()
	]);

	return {
		config,
		applications,
		season,
		parentConfig,
		maps,
		gamemodes
	};
};
