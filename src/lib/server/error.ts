import { error } from '@sveltejs/kit';
import z from 'zod';

export function parseOr400<T>(fn: () => T): T {
	try {
		return fn();
	} catch (e) {
		if (e instanceof z.ZodError) {
			throw error(
				400,
				e.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join(', ')
			);
		}
		throw e;
	}
}
