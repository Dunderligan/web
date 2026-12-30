import { MatchSlot } from '#lib/types.ts';
import {
	type RoomMapState,
	DecisionPoint,
	type RecordedDecision,
	MapOutcome,
	RoomStatus,
	type HeroCatalogEntry
} from './types';

/** Returns the recorded decision for a point, if any. */
export function decisionAt(map: RoomMapState, point: DecisionPoint): RecordedDecision | undefined {
	return map.decisions.find((decision) => decision.point === point);
}

/** Returns the hero id of a recorded ban decision, if the value is a hero ban. */
export function bannedHeroId(decision: RecordedDecision | undefined): string | null {
	if (!decision || !('heroId' in decision.value)) return null;
	return decision.value.heroId;
}

/** Returns the map id of a recorded map pick, if the value is a map pick. */
export function pickedMapId(decision: RecordedDecision | undefined): string | null {
	if (!decision || !('mapId' in decision.value)) return null;
	return decision.value.mapId;
}

/** Returns whether the first-ban team conceded the first ban on a map. */
export function concededFirstBan(map: RoomMapState): boolean {
	const decision = decisionAt(map, DecisionPoint.BAN_ORDER);
	return Boolean(decision && 'concede' in decision.value && decision.value.concede);
}

export function outcomeToSlot(outcome: MapOutcome): MatchSlot | null {
	switch (outcome) {
		case MapOutcome.TEAM_A:
			return MatchSlot.A;
		case MapOutcome.TEAM_B:
			return MatchSlot.B;
		case MapOutcome.DRAW:
			return null;
	}
}

export function slotToOutcome(slot: MatchSlot | null): MapOutcome {
	switch (slot) {
		case MatchSlot.A:
			return MapOutcome.TEAM_A;
		case MatchSlot.B:
			return MapOutcome.TEAM_B;
		case null:
			return MapOutcome.DRAW;
	}
}

export function isClosed(status: RoomStatus): boolean {
	return status === RoomStatus.FINISHED || status === RoomStatus.CANCELLED;
}

export function bannedHeroes(
	map: RoomMapState,
	catalog: readonly HeroCatalogEntry[]
): { hero: HeroCatalogEntry; slot: MatchSlot }[] {
	return [DecisionPoint.FIRST_BAN, DecisionPoint.SECOND_BAN]
		.map((point) => {
			const decision = decisionAt(map, point);
			if (!decision) return null;

			const heroId = bannedHeroId(decision);
			if (!heroId) return null;

			const hero = catalog.find((h) => h.id === heroId);
			if (!hero) return null;

			return {
				hero,
				slot: decision!.slot
			};
		})
		.filter((entry) => entry !== null)
		.toSorted((a, b) => a.slot.localeCompare(b.slot));
}
