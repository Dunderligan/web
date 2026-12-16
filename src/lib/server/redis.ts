import { REDIS_URL } from '$app/env/private';
import { createClient } from 'redis';

export type RedisClient = ReturnType<typeof createClient>;

async function connectRedis(url: string): Promise<RedisClient> {
	const client = createClient({ url });
	client.on('error', (err) => console.error('Redis client error', err));
	await client.connect();
	return client;
}

/** Shared Redis client, or `null` when `REDIS_URL` is not configured. */
const redis: RedisClient | null = REDIS_URL ? await connectRedis(REDIS_URL) : null;

export default redis;
