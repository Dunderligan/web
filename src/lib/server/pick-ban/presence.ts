import redis from '../redis';
import { InMemoryPresenceStore, RedisPresenceStore, type PresenceStore } from './presence-store';

let store: PresenceStore;

if (redis) {
	store = new RedisPresenceStore(redis);
} else {
	console.warn(
		'Redis not initialized, using in-memory pick and ban presence. This is only correct with a single app instance.'
	);
	store = new InMemoryPresenceStore();
}

export default store;
