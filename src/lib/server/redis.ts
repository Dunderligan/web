import { REDIS_URL } from '$app/env/private';
import { createClient } from 'redis';
import { logger } from '#lib/server/logger.ts';

export type RedisClient = ReturnType<typeof createClient>;

const log = logger.child({ component: 'redis' });

async function connectRedis(url: string): Promise<RedisClient> {
	const client = createClient({ url });
	client.on('error', (err) => log.error({ err }, 'redis client error'));
	await client.connect();
	return client;
}

/** Shared Redis client, or `null` when `REDIS_URL` is not configured. */
const redis: RedisClient | null = REDIS_URL ? await connectRedis(REDIS_URL) : null;

export default redis;
