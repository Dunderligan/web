import { logger } from '#lib/server/logger.ts';
import redis from '../redis';
import { InMemoryPresenceStore, RedisPresenceStore, type PresenceStore } from './presence-store';

let store: PresenceStore;

if (redis) {
	store = new RedisPresenceStore(redis);
} else {
	logger
		.child({ component: 'pick-ban-presence' })
		.warn(
			'Redis not initialized, using in-memory pick and ban presence. This is only correct with a single app instance.'
		);
	store = new InMemoryPresenceStore();
}

export default store;
