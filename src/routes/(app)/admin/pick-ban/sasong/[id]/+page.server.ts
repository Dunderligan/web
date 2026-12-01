import { db } from '#lib/server/db.ts';
import { error } from '@sveltejs/kit';

export const load = async ({ params }) => {
	const season = await db.query.season.findFirst({
		where: {
			id: params.id
		},
		columns: {
			id: true,
			name: true
		},
		with: {
			pickBanConfigs: {
				columns: {
					id: true,
					name: true,
					isGlobal: true
				},
				orderBy: {
					name: 'asc'
				}
			}
		}
	});

	if (!season) {
		throw error(404, 'Season not found');
	}

	return {
		season
	};
};
