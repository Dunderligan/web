import { error } from '@sveltejs/kit';
import session from '#lib/server/session.ts';
import { sequence, type Handle, type ServerInit } from '@sveltejs/kit/hooks';
import { initDb } from '#lib/server/db.ts';
import { isModerator } from '#lib/auth-role.ts';
import apiToken from '#lib/server/api-token.ts';
import pickBanSweeper from '#lib/server/pick-ban/sweeper.ts';

const handleAuth: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	event.locals.session = null;

	const authHeader = event.request.headers.get('Authorization');

	if (authHeader) {
		if (!authHeader.startsWith('Bearer ')) {
			throw error(401, 'Invalid Authorization header');
		}

		const token = authHeader.substring('Bearer '.length);
		const { key, user } = await apiToken.validateToken(token);

		if (!key || !user) {
			throw error(401, 'Invalid API token');
		}

		event.locals.user = user;

		return resolve(event);
	}

	// fallback to session auth
	const sessionToken = event.cookies.get(session.TOKEN_COOKIE_NAME);

	if (!sessionToken) {
		return resolve(event);
	}

	const { session: userSession, user } = await session.validateToken(sessionToken);

	if (userSession) {
		session.setTokenCookie(event.cookies, sessionToken, userSession.expiresAt);
	} else {
		session.deleteTokenCookie(event.cookies);
	}

	event.locals.user = user;
	event.locals.session = userSession;

	return resolve(event);
};

// TODO: make this not hardcoded
const adminPaths = ['/admin'];
const adminExceptions = ['/admin/spelare', '/admin/laganmalan'];

const guardAdminPages: Handle = async ({ event, resolve }) => {
	if (
		!adminPaths.some((path) => event.url.pathname.startsWith(path)) ||
		adminExceptions.some((path) => event.url.pathname.startsWith(path))
	) {
		return resolve(event);
	}

	if (!isModerator(event.locals.user?.role)) {
		throw error(403);
	}

	return resolve(event);
};

const preloadFonts: Handle = async ({ event, resolve }) => {
	return resolve(event, {
		preload: ({ type, path }) => {
			return (type === 'font' && path.endsWith('.woff2')) || type === 'css' || type === 'js';
		}
	});
};

/**
 * Marks SSE responses (live queries) as `no-transform` so reverse proxies and CDNs don't
 * compress them. Compression buffers the stream and prevents events from reaching clients.
 */
const noTransformStreams: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);

	if (!response.headers.get('content-type')?.startsWith('text/event-stream')) {
		return response;
	}

	const headers = new Headers(response.headers);
	headers.set('cache-control', 'private, no-store, no-transform');

	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers
	});
};

export const handle: Handle = sequence(
	handleAuth,
	guardAdminPages,
	preloadFonts,
	noTransformStreams
);

export const init: ServerInit = async () => {
	await initDb();
	void pickBanSweeper.run();
};
