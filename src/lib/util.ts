import slugify from 'slugify';
import {
	type NestedDivision,
	type NestedGroup,
	Role,
	type SeasonState,
	SocialPlatform,
	SubmissionStatus
} from './types';

/** Returns a readable version of a SocialPlatform. */
export function formatSocialPlatform(platform: SocialPlatform) {
	switch (platform) {
		case SocialPlatform.TWITTER:
			return 'Twitter';
		case SocialPlatform.YOUTUBE:
			return 'Youtube';
		case SocialPlatform.DISCORD:
			return 'Discord';
		case SocialPlatform.TWITCH:
			return 'Twitch';
		case SocialPlatform.TIKTOK:
			return 'TikTok';
		case SocialPlatform.BLUESKY:
			return 'Bluesky';
	}
}

export function socialMediaPlatformDomains(platform: SocialPlatform) {
	switch (platform) {
		case SocialPlatform.TWITTER:
			return ['twitter.com', 'x.com'];
		case SocialPlatform.YOUTUBE:
			return ['youtube.com', 'youtu.be'];
		case SocialPlatform.DISCORD:
			return []; // special case
		case SocialPlatform.TWITCH:
			return ['twitch.tv'];
		case SocialPlatform.TIKTOK:
			return ['tiktok.com'];
		case SocialPlatform.BLUESKY:
			return ['bsky.app'];
	}
}

/** Flattens a nested division. ({ division: { season } } -> { division, season }) */
export function flattenDivision<S, D>(
	nestedDivision: NestedDivision<S, D>
): { season: S; division: D } {
	const { season, ...division } = nestedDivision;

	// cast to D since TS can't infer that the rest operator gives us a D
	return { season, division: division as D };
}

/** Flattens a nested group. (`{ group: { division: { season } } } -> { group, division, season }`) */
export function flattenGroup<S, D, G>(
	nestedGroup: NestedGroup<S, D, G>
): { season: S; division: D; group: G } {
	const { division: nestedDivision, ...group } = nestedGroup;
	const { season, division } = flattenDivision(nestedDivision);

	// see above for why we need to cast
	return { season, division, group: group as G };
}

/** Converts a string to a URL-friendly slug. */
export function toSlug(str: string) {
	return slugify(str, {
		lower: true,
		locale: 'sv-SE'
	});
}

export function capitalize(str: string) {
	if (!str) return str;
	return str.charAt(0).toUpperCase() + str.slice(1);
}

/** Aggregate a number of groups into single collections of rosters and matches. */
export function aggregateGroups<R, M>(groups: { rosters: R[]; matches: M[] }[]) {
	return {
		rosters: groups.flatMap((group) => group.rosters),
		matches: groups.flatMap((group) => group.matches)
	};
}

/** Maps an empty string to `undefined`, otherwise returns the string. */
export function mapEmptyToUndefined(str: string) {
	if (str.length === 0) return undefined;
	return str;
}

export function getSeasonState({
	startedAt,
	endedAt
}: {
	startedAt: Date;
	endedAt?: Date | null;
}): SeasonState {
	const now = new Date();
	if (startedAt && now < startedAt) {
		return 'upcoming';
	}
	if (endedAt && now > endedAt) {
		return 'ended';
	}
	return 'ongoing';
}

function isWithinWeek(a: Date, b: Date) {
	const diff = a.getTime() - b.getTime();
	if (diff < 0) return false; // a is before b
	return diff <= 7 * 24 * 60 * 60 * 1000; // 7 days
}

/** Formats a date in a readable way, without time. */
export function formatDate(date: Date, extra?: Intl.DateTimeFormatOptions): string {
	const isCurrentYear = date.getFullYear() === new Date().getFullYear();

	return date.toLocaleDateString('sv-SE', {
		day: 'numeric',
		month: 'long',
		// only show year if not current year
		year: isCurrentYear ? undefined : 'numeric',
		...extra
	});
}

/** Formats a date in a concise, readable way, without time. */
export function formatDateShort(date: Date, extra?: Intl.DateTimeFormatOptions): string {
	const isThisWeek = isWithinWeek(date, new Date());

	return formatDate(date, {
		...(isThisWeek
			? { day: undefined, month: undefined, weekday: 'long' }
			: { day: 'numeric', month: 'short' }),
		...extra
	});
}

/** Formats a date in a readable way, with time. */
export function formatDateTime(date: Date, extra?: Intl.DateTimeFormatOptions): string {
	return formatDate(date, {
		hour: '2-digit',
		minute: '2-digit',
		...extra
	});
}

/** Formats a date in a concise, readable way, with time. */
export function formatDateTimeShort(date: Date, extra?: Intl.DateTimeFormatOptions): string {
	return formatDateShort(date, {
		hour: '2-digit',
		minute: '2-digit',
		...extra
	});
}

export function formatTime(date: Date, extra?: Intl.DateTimeFormatOptions): string {
	return date.toLocaleTimeString('sv-SE', {
		hour: '2-digit',
		minute: '2-digit',
		...extra
	});
}

/** Shortens a team name to a string of 3 characters. */
export function shortenTeamName(name: string) {
	const words = name.replace(/[():]/g, '').toUpperCase().split(' ');
	if (words.length === 1) return words[0].slice(0, 3);
	if (words.length === 2) return words[0].slice(0, 2) + words[1][0];
	return words
		.slice(0, 3)
		.map((word) => word[0])
		.join('');
}

export function paramsToObject(params: URLSearchParams, arrayKeys: string[] = []) {
	const out: Record<string, string | string[]> = {};
	for (const key of new Set(params.keys())) {
		out[key] = arrayKeys.includes(key) ? params.getAll(key) : params.get(key)!;
	}
	return out;
}

export function compareRoles(a: Role, b: Role): number {
	const order = [Role.TANK, Role.DAMAGE, Role.SUPPORT, Role.FLEX, Role.COACH, Role.MANAGER];

	const aIndex = order.indexOf(a);
	const bIndex = order.indexOf(b);

	return aIndex - bIndex;
}

export function compareNullable<T>(
	a: T | null,
	b: T | null,
	cmp: (a: T, b: T) => number = compare
): number {
	if (a === null && b === null) return 0;
	if (a === null) return -1;
	if (b === null) return 1;
	return cmp(a, b);
}

export function compare<T>(a: T, b: T): number {
	if (a < b) return -1;
	if (a > b) return 1;
	return 0;
}

export function compareNullableStrings(a?: string | null, b?: string | null): number {
	return compareNullable(a ?? null, b ?? null, (x, y) => x.localeCompare(y));
}

export const HERO_ROLES = [Role.DAMAGE, Role.TANK, Role.SUPPORT];
export const PLAYER_ROLES = [...HERO_ROLES, Role.FLEX];
export const ORGANIZATION_ROLES = [Role.COACH, Role.MANAGER];

export function isHeroRole(role: Role): boolean {
	return HERO_ROLES.includes(role);
}

export function isPlayerRole(role: Role): boolean {
	return PLAYER_ROLES.includes(role);
}

export function isOrganizationRole(role: Role): boolean {
	return ORGANIZATION_ROLES.includes(role);
}

export function formatSubmissionStatus(status: SubmissionStatus): string {
	switch (status) {
		case SubmissionStatus.PENDING:
			return 'Väntar';
		case SubmissionStatus.APPROVED:
			return 'Godkänd';
		case SubmissionStatus.REJECTED:
			return 'Nekad';
	}
}

export function average(values: number[]): number {
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function formatRole(role: Role): string {
	switch (role) {
		case Role.TANK:
			return 'Tank';
		case Role.DAMAGE:
			return 'DPS';
		case Role.SUPPORT:
			return 'Support';
		case Role.FLEX:
			return 'Flex';
		case Role.COACH:
			return 'Coach';
		case Role.MANAGER:
			return 'Manager';
	}
}

export function extractErrorMessage(error: unknown): string {
	if (error instanceof Error) {
		return error.message;
	}
	if (
		error &&
		typeof error === 'object' &&
		'body' in error &&
		typeof error.body === 'object' &&
		error.body &&
		'message' in error.body
	) {
		return String(error.body.message);
	}
	return String(error);
}
