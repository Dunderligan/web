#!/usr/bin/env node
/**
 * Downloads map loading screen screenshots from the Overwatch Wiki and stores them
 * as webp files under static/maps, named after the map slugs in the database.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const MAPS_URL = 'https://overwatch.weirdgloop.org/w/Maps';
const WIKI_BASE_URL = 'https://overwatch.weirdgloop.org';
const OUTPUT_DIR = path.resolve('static/maps');

/** The map slugs seeded into the database, mapped to their Overwatch Wiki titles. */
const MAPS = [
	{ slug: 'antarctic-peninsula', name: 'Antarctic Peninsula' },
	{ slug: 'busan', name: 'Busan' },
	{ slug: 'ilios', name: 'Ilios' },
	{ slug: 'lijiang-tower', name: 'Lijiang Tower' },
	{ slug: 'nepal', name: 'Nepal' },
	{ slug: 'oasis', name: 'Oasis' },
	{ slug: 'samoa', name: 'Samoa' },
	{ slug: 'circuit-royal', name: 'Circuit Royal' },
	{ slug: 'dorado', name: 'Dorado' },
	{ slug: 'havana', name: 'Havana' },
	{ slug: 'junkertown', name: 'Junkertown' },
	{ slug: 'rialto', name: 'Rialto' },
	{ slug: 'route-66', name: 'Route 66' },
	{ slug: 'shambali-monastery', name: 'Shambali Monastery' },
	{ slug: 'watchpoint-gibraltar', name: 'Watchpoint: Gibraltar' },
	{ slug: 'watchpoint-grimsvotn', name: 'Grímsvötn' },
	{ slug: 'aatlis', name: 'Aatlis' },
	{ slug: 'new-junk-city', name: 'New Junk City' },
	{ slug: 'suravasa', name: 'Suravasa' },
	{ slug: 'blizzard-world', name: 'Blizzard World' },
	{ slug: 'eichenwalde', name: 'Eichenwalde' },
	{ slug: 'hollywood', name: 'Hollywood' },
	{ slug: 'kings-row', name: "King's Row" },
	{ slug: 'midtown', name: 'Midtown' },
	{ slug: 'neon-junction', name: 'Neon Junction' },
	{ slug: 'numbani', name: 'Numbani' },
	{ slug: 'paraiso', name: 'Paraíso' },
	{ slug: 'colosseo', name: 'Colosseo' },
	{ slug: 'esperanca', name: 'Esperança' },
	{ slug: 'new-queen-street', name: 'New Queen Street' },
	{ slug: 'runasapi', name: 'Runasapi' },
	{ slug: 'hanaoka', name: 'Hanaoka' },
	{ slug: 'throne-of-anubis', name: 'Throne of Anubis' }
];

/** Request wiki thumbnails directly so we don't download multi-megabyte originals. */
const THUMB_WIDTH = 1000;

/** All map images are stored at the same maximum size, without cropping or upscaling. */
const MAX_WIDTH = 1000;
const MAX_HEIGHT = 563;

const response = await fetch(MAPS_URL);
if (!response.ok) {
	throw new Error(`Failed to fetch the map page: ${response.status} ${response.statusText}`);
}

const wikiFiles = parseMapFiles(await response.text());
await mkdir(OUTPUT_DIR, { recursive: true });

for (const { slug, name } of MAPS) {
	const file = wikiFiles.get(name);

	if (!file) {
		throw new Error(`No image found on the wiki page for "${name}" (${slug})`);
	}

	const source = await downloadImage(
		`${WIKI_BASE_URL}/images/thumb/${file}/${THUMB_WIDTH}px-${file}`,
		`${WIKI_BASE_URL}/images/${file}`
	);
	const webp = await sharp(source)
		.resize({ width: MAX_WIDTH, height: MAX_HEIGHT, fit: 'inside', withoutEnlargement: true })
		.webp({ quality: 82, effort: 6 })
		.toBuffer();
	const target = path.join(OUTPUT_DIR, `${slug}.webp`);

	await writeFile(target, webp);
	console.log(`${slug}.webp <- ${decodeURIComponent(file)}`);
}

console.log(`Wrote ${MAPS.length} map images to ${OUTPUT_DIR}`);

/** Extracts the first image file referenced for each map name in the page's galleries. */
function parseMapFiles(html) {
	const files = new Map();
	const galleryBoxes = html.matchAll(/<li class="gallerybox"[\s\S]*?<\/li>/g);

	for (const [box] of galleryBoxes) {
		const name = box.match(/<img alt="([^"]*)"/)?.[1];
		const file = box.match(/<a href="\/w\/File:([^"]+)"/)?.[1];

		if (!name || !file) continue;

		const decodedName = decodeHtmlEntities(name);
		if (!files.has(decodedName)) {
			files.set(decodedName, file);
		}
	}

	return files;
}

function decodeHtmlEntities(value) {
	return value
		.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
		.replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
		.replaceAll('&amp;', '&')
		.replaceAll('&lt;', '<')
		.replaceAll('&gt;', '>')
		.replaceAll('&quot;', '"');
}

async function downloadImage(...urls) {
	let lastStatus = '';

	for (const url of urls) {
		const imageResponse = await fetch(url);
		if (imageResponse.ok) {
			return Buffer.from(await imageResponse.arrayBuffer());
		}

		lastStatus = `${imageResponse.status} ${imageResponse.statusText}`;
	}

	throw new Error(`Failed to download ${urls[0]}: ${lastStatus}`);
}
