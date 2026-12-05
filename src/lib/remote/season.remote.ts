import { command, query } from '$app/server';
import { db, schema } from '#lib/server/db.ts';
import { toSlug } from '#lib/util.ts';
import { eq } from 'drizzle-orm';
import z from 'zod';
import { roleGuard } from './auth.remote';
import { AuthRole } from '#lib/auth-role.ts';
import { divisionOrder, entityQuery } from '#lib/server/db/helpers.ts';
import { createDivision } from './division.remote';
import { error } from '@sveltejs/kit';

export const createSeason = command(
	z.object({
		name: z.string(),
		startedAt: z.date(),
		legacyRanks: z.boolean(),
		hidden: z.boolean()
	}),
	async ({ name, startedAt, legacyRanks, hidden }) => {
		await roleGuard(AuthRole.ADMIN);

		const slug = toSlug(name);

		const [season] = await db
			.insert(schema.season)
			.values({
				name,
				slug,
				startedAt,
				legacyRanks,
				hidden
			})
			.returning();

		await createDivision({ name: 'Division 1', seasonId: season.id });

		return { season };
	}
);

export const createRegistration = command(
	z.object({
		openDate: z.date(),
		closeDate: z.date(),
		seasonId: z.uuid()
	}),
	async ({ openDate, closeDate, seasonId }) => {
		await roleGuard(AuthRole.ADMIN);

		const [registration] = await db
			.insert(schema.registration)
			.values({
				openDate,
				closeDate,
				seasonId
			})
			.returning();

		return { registration };
	}
);

export const updateSeason = command(
	z.object({
		id: z.uuid(),
		name: z.string(),
		startedAt: z.date(),
		endedAt: z.date().nullish(),
		legacyRanks: z.boolean(),
		legacySeeding: z.boolean(),
		hidden: z.boolean(),
		spinoff: z.boolean(),
		checkinOpen: z.boolean()
	}),
	async ({ id, name, ...data }) => {
		await roleGuard(AuthRole.ADMIN);

		const slug = toSlug(name);

		await db
			.update(schema.season)
			.set({ name, slug, ...data })
			.where(eq(schema.season.id, id));
	}
);

export const deleteSeason = command(
	z.object({
		id: z.uuidv4()
	}),
	async ({ id }) => {
		await roleGuard(AuthRole.ADMIN);

		await db.delete(schema.season).where(eq(schema.season.id, id));
	}
);

export const getSeasonOutlines = query(async () => {
	await roleGuard(AuthRole.ADMIN);
	const seasons = await fetchSeasonOutline();
	return { seasons };
});

export const getSeasonOutline = query(
	z.object({
		seasonId: z.uuid()
	}),
	async ({ seasonId }) => {
		await roleGuard(AuthRole.ADMIN);

		const [season] = await fetchSeasonOutline(seasonId, 1);

		if (!season) {
			throw error(404, 'Season not found');
		}

		return { season };
	}
);

async function fetchSeasonOutline(id?: string, limit?: number) {
	return await db.query.season.findMany({
		...entityQuery,
		where: { id },
		limit,
		orderBy: {
			name: 'asc'
		},
		with: {
			divisions: {
				...entityQuery,
				orderBy: (t) => divisionOrder(t.name),
				with: {
					groups: {
						...entityQuery,
						orderBy: {
							name: 'asc'
						}
					},
					brackets: {
						orderBy: (t) => divisionOrder(t.name)
					}
				}
			}
		}
	});
}
