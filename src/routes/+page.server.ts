import { fetchTournamentState } from '#lib/server/db/tournament-state.js';
import { listMatches } from '#lib/server/match-list.ts';
import { MatchState } from '#lib/types.ts';

export const load = async ({ locals }) => {
	const [upcoming, latest, tournamentState] = await Promise.all([
		listMatches(locals.user, {
			page: 0,
			pageSize: 5,
			state: [MatchState.SCHEDULED],
			hasDate: true,
			includeEmpty: false
		}),
		listMatches(locals.user, {
			page: 0,
			pageSize: 5,
			state: [MatchState.PLAYED],
			hasDate: true,
			includeEmpty: false
		}),
		fetchTournamentState()
	]);

	return {
		tournamentState,
		matches: {
			upcoming,
			latest
		}
	};
};
