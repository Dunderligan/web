import {
	MatchState,
	type LogicalMatch,
	type MatchRoster,
	type MatchWithoutRosters,
	type ResolvedMatch,
	type ResolvedMatchWithContextSummary
} from '#lib/types.ts';

/**
 * Builds a LogicalMatch with sensible defaults.
 * Defaults to a PLAYED match, so its score counts unless overridden.
 */
export function logicalMatch(partial: Partial<LogicalMatch> = {}): LogicalMatch {
	return {
		teamAScore: 0,
		teamBScore: 0,
		draws: 0,
		state: MatchState.PLAYED,
		rosterAId: null,
		rosterBId: null,
		round: null,
		...partial
	};
}

/** A roster as consumed by the standings calculations. */
export function roster(id: string, resigned = false): { id: string; resigned: boolean } {
	return { id, resigned };
}

export function matchWithoutRosters(
	partial: Partial<MatchWithoutRosters> = {}
): MatchWithoutRosters {
	return {
		id: 'match',
		teamAScore: 0,
		teamBScore: 0,
		draws: 0,
		state: MatchState.SCHEDULED,
		round: null,
		scheduledAt: null,
		playedAt: null,
		vodUrl: null,
		teamANote: null,
		teamBNote: null,
		nextMatchId: null,
		bracketSide: null,
		loserNextMatchId: null,
		nextSlot: null,
		loserSlot: null,
		...partial
	};
}

/** A resolved match (with roster objects). */
export function resolvedMatch(partial: Partial<ResolvedMatch> = {}): ResolvedMatch {
	return {
		...matchWithoutRosters(),
		rosterA: null,
		rosterB: null,
		...partial
	};
}

export function resolvedMatchWithContextSummary(
	partial: Partial<ResolvedMatchWithContextSummary> = {}
): ResolvedMatchWithContextSummary {
	return {
		...resolvedMatch(),
		group: null,
		bracket: null,
		...partial
	};
}

/** A minimal roster object as nested inside a resolved match. */
export function matchRoster(id: string): MatchRoster {
	return { id, name: id, slug: id };
}
