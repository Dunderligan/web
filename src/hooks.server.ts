import { error, isHttpError } from '@sveltejs/kit';
import session from '#lib/server/session.ts';
import {
	sequence,
	type Handle,
	type HandleServerError,
	type ServerInit
} from '@sveltejs/kit/hooks';
import { initDb } from '#lib/server/db.ts';
import { isModerator } from '#lib/auth-role.ts';
import apiToken from '#lib/server/api-token.ts';
import pickBanSweeper from '#lib/server/pick-ban/sweeper.ts';
import { logger } from '#lib/server/logger.ts';

const REQUEST_ID_PATTERN = /^[\w.-]{1,128}$/;

/** Extracts the remote function name from a remote request URL (`/_app/remote/<hash>/<name>/<arg>`). */
function getRemoteFunctionName(event: { request: Request; isRemoteRequest: boolean }) {
	if (!event.isRemoteRequest) return undefined;

	const pathname = new URL(event.request.url).pathname;
	const marker = '/remote/';
	const index = pathname.indexOf(marker);
	if (index === -1) return undefined;

	const [, name] = pathname.slice(index + marker.length).split('/');
	return name ? decodeURIComponent(name) : undefined;
}

const handleLogging: Handle = async ({ event, resolve }) => {
	const incomingRequestId = event.request.headers.get('x-request-id');
	const requestId =
		incomingRequestId && REQUEST_ID_PATTERN.test(incomingRequestId)
			? incomingRequestId
			: crypto.randomUUID();

	const log = logger.child({ requestId });
	event.locals.logger = log;

	const method = event.request.method;
	// Log pathname only: OAuth callbacks carry sensitive code/state in the query string
	const path = event.url.pathname;
	const remote = getRemoteFunctionName(event);
	const start = performance.now();

	try {
		const response = await resolve(event);
		const status = response.status;
		const durationMs = Math.round(performance.now() - start);

		const fields = {
			method,
			path,
			route: event.route.id,
			remote,
			status,
			durationMs,
			userId: event.locals.user?.id,
			role: event.locals.user?.role,
			auth: event.request.headers.has('authorization')
				? 'api-token'
				: event.locals.session
					? 'session'
					: undefined
		};

		if (status >= 500) {
			log.error(fields, 'request completed');
		} else if (status === 404) {
			log.debug(fields, 'request completed');
		} else if (status >= 400) {
			log.warn(fields, 'request completed');
		} else {
			log.info(fields, 'request completed');
		}

		response.headers.set('x-request-id', requestId);

		return response;
	} catch (err) {
		const status = isHttpError(err) ? err.status : 500;
		const durationMs = Math.round(performance.now() - start);

		if (status >= 500) {
			log.error({ err, method, path, remote, status, durationMs }, 'request failed');
		} else {
			log.warn({ method, path, remote, status, durationMs }, 'request failed');
		}

		throw err;
	}
};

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
	handleLogging,
	handleAuth,
	guardAdminPages,
	preloadFonts,
	noTransformStreams
);

export const handleError: HandleServerError = ({ kind, error, event }) => {
	// Expected app/framework errors (and validation errors) are already covered by the request log
	if (kind !== 'unknown') return;

	const log = event.locals.logger;
	log.error(
		{
			err: error,
			method: event.request.method,
			path: event.url.pathname
		},
		'unhandled error'
	);

	return { message: 'Ett oväntat fel uppstod' };
};

export const init: ServerInit = async () => {
	logger.info('starting server');

	try {
		await initDb();
	} catch (err) {
		logger.fatal({ err }, 'failed to initialize database');
		throw err;
	}

	void pickBanSweeper.run();
};
