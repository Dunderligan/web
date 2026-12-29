import { loadPickBanRoom } from '#lib/server/pick-ban/load.js';

export const load = async ({ params, locals }) => {
	return { pickBan: await loadPickBanRoom(params.id, locals.user) };
};
