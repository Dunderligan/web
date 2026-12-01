#!/usr/bin/env node
/**
 * Downloads Overwatch role and gamemode icons from the OverFast API project and
 * stores them as currentColor SVGs under src/lib/assets/icons.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROLES_URL = 'https://overfast-api.tekrop.fr/roles';
const GAMEMODE_BASE_URL =
	'https://raw.githubusercontent.com/TeKrop/overfast-api/main/static/gamemodes';
const OUTPUT_DIR = path.resolve('src/lib/assets/icons');

/** The gamemode slugs stored in the database, which may differ from OverFast's keys. */
const GAMEMODES = ['control', 'escort', 'hybrid', 'push', 'flashpoint', 'clash'];

const rolesResponse = await fetch(ROLES_URL);
if (!rolesResponse.ok) {
	throw new Error(`Failed to fetch roles: ${rolesResponse.status} ${rolesResponse.statusText}`);
}

const roles = await rolesResponse.json();

await Promise.all([
	...roles.map((role) => download(`${role.key}.svg`, 'roles', role.icon)),
	...GAMEMODES.map((gamemode) =>
		download(`${gamemode}.svg`, 'gamemodes', `${GAMEMODE_BASE_URL}/${gamemode}-icon.svg`)
	)
]);

console.log(`Wrote ${roles.length} role icons and ${GAMEMODES.length} gamemode icons.`);

async function download(filename, directory, url) {
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`Failed to download ${url}: ${response.status} ${response.statusText}`);
	}

	const svg = normalize(await response.text());
	const outputDirectory = path.join(OUTPUT_DIR, directory);

	await mkdir(outputDirectory, { recursive: true });
	await writeFile(path.join(outputDirectory, filename), svg);
	console.log(`${directory}/${filename} <- ${url}`);
}

/** Makes the icon size follow its container and its color follow the current text color. */
function normalize(svg) {
	return (
		svg
			// Only strip the size from the root element, not from shapes such as clip path rects.
			.replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\s(?:width|height)="[^"]*"/g, ''))
			.replace(/fill="(?:white|#fff(?:fff)?)"/gi, 'fill="currentColor"')
			.trim() + '\n'
	);
}
