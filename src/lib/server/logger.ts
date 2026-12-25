import { createRequire } from 'node:module';
import pino, { type DestinationStream } from 'pino';
import { dev } from '$app/env';
import { LOG_LEVEL, SOURCE_COMMIT } from '$app/env/private';

const level = LOG_LEVEL ?? (dev ? 'debug' : 'info');

const redactPaths = [
	'authorization',
	'cookie',
	'token',
	'secret',
	'password',
	'apiKey',
	'*.authorization',
	'*.cookie',
	'*.token',
	'*.secret',
	'*.password',
	'*.apiKey',
	'req.headers.authorization',
	'req.headers.cookie'
];

function createDevStream(): DestinationStream {
	// Resolve pino-pretty ourselves: pino's transport target resolution fails under Vite's SSR module runner
	const pinoPretty = createRequire(import.meta.url)('pino-pretty') as (options: {
		colorize: boolean;
		translateTime: string;
		ignore: string;
	}) => DestinationStream;

	return pinoPretty({
		colorize: true,
		translateTime: 'SYS:standard',
		ignore: 'pid,hostname,service,commit'
	});
}

/**
 * Root server logger. Writes structured JSON to stdout so Docker and Coolify capture it.
 * In development, output is pretty-printed instead.
 */
export const logger = pino(
	{
		level,
		base: {
			service: 'dunderligan',
			commit: SOURCE_COMMIT
		},
		timestamp: pino.stdTimeFunctions.isoTime,
		redact: {
			paths: redactPaths,
			censor: '[redacted]'
		}
	},
	dev ? createDevStream() : undefined
);
