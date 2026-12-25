import { stripVTControlCharacters } from 'node:util';
import adapter from '@sveltejs/adapter-node';
import { svelteDevtools } from '@sveltejs/vite-devtools-svelte';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { createLogger, defineConfig } from 'vite';

// SvelteKit logs every dev response through Vite's logger, which duplicates our request logs
const logger = createLogger();
const logInfo = logger.info.bind(logger);
const logError = logger.error.bind(logger);
const isResponseLog = (msg: string) => /^\d{3} /.test(stripVTControlCharacters(msg));

logger.info = (msg, options) => {
	if (!isResponseLog(msg)) logInfo(msg, options);
};
logger.error = (msg, options) => {
	if (!isResponseLog(msg)) logError(msg, options);
};

export default defineConfig({
	customLogger: logger,
	devtools: { apply: 'serve' },
	plugins: [
		svelteDevtools(),
		tailwindcss(),
		sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter(),
			experimental: { remoteFunctions: true }
		})
	]
});
