import type { Logger } from 'pino';
import type { Session, User } from '#lib/server/db/schema/auth.ts';

declare global {
	namespace App {
		// these are set in hooks.server.ts
		interface Locals {
			session: Session | null;
			user: User | null;
			logger: Logger;
		}

		// these are set in the root layout +page.server.ts
		interface PageData {
			user: User | null;
			commitHash: string | null;
		}
	}
}

export {};
