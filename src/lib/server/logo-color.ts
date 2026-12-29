import sharp from 'sharp';

/** The overlay accent, used when a logo has no usable color of its own. */
export const FALLBACK_LOGO_COLOR = '#ae548d';

const SAMPLE_SIZE = 64;
const HUE_BUCKETS = 24;
const MIN_SATURATION = 0.25;
const MIN_LIGHTNESS = 0.12;
const MAX_LIGHTNESS = 0.9;

type ColorSample = {
	hue: number;
	saturation: number;
	weight: number;
};

/**
 * Picks a representative, overlay-friendly accent color from a logo.
 * Transparent and near-neutral pixels are ignored. Falls back to the overlay accent.
 */
export async function deriveLogoColor(input: Buffer): Promise<string> {
	const { data, info } = await sharp(input)
		.resize(SAMPLE_SIZE, SAMPLE_SIZE, { fit: 'inside', withoutEnlargement: true })
		.toColourspace('srgb')
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });

	const samples: ColorSample[] = [];
	const buckets = Array<number>(HUE_BUCKETS).fill(0);

	for (let i = 0; i < data.length; i += info.channels) {
		const alpha = data[i + 3] / 255;
		if (alpha < 0.5) continue;

		const [hue, saturation, lightness] = rgbToHsl(data[i], data[i + 1], data[i + 2]);

		if (saturation < MIN_SATURATION || lightness < MIN_LIGHTNESS || lightness > MAX_LIGHTNESS) {
			continue;
		}

		const weight = alpha * saturation;
		samples.push({ hue, saturation, weight });

		// Spread each sample into neighboring buckets so a hue sitting on a bucket
		// boundary does not look less dominant than it is.
		const bucket = Math.floor(hue / (360 / HUE_BUCKETS));
		buckets[bucket] += weight;
		buckets[(bucket + 1) % HUE_BUCKETS] += weight * 0.5;
		buckets[(bucket + HUE_BUCKETS - 1) % HUE_BUCKETS] += weight * 0.5;
	}

	if (samples.length === 0) {
		return FALLBACK_LOGO_COLOR;
	}

	const dominantBucket = buckets.indexOf(Math.max(...buckets));
	const dominantHue = (dominantBucket + 0.5) * (360 / HUE_BUCKETS);

	let x = 0;
	let y = 0;
	let weightSum = 0;
	let saturationSum = 0;

	for (const sample of samples) {
		if (hueDistance(sample.hue, dominantHue) > 22.5) continue;

		const angle = (sample.hue * Math.PI) / 180;
		x += Math.cos(angle) * sample.weight;
		y += Math.sin(angle) * sample.weight;
		weightSum += sample.weight;
		saturationSum += sample.saturation * sample.weight;
	}

	if (weightSum === 0) {
		return FALLBACK_LOGO_COLOR;
	}

	const hue = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
	const saturation = clamp(saturationSum / weightSum, 0.45, 0.85);

	return hslToHex(hue, saturation, 0.56);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
	const red = r / 255;
	const green = g / 255;
	const blue = b / 255;

	const max = Math.max(red, green, blue);
	const min = Math.min(red, green, blue);
	const delta = max - min;
	const lightness = (max + min) / 2;

	if (delta === 0) return [0, 0, lightness];

	const saturation = delta / (1 - Math.abs(2 * lightness - 1));

	let hue: number;
	if (max === red) {
		hue = ((green - blue) / delta + (green < blue ? 6 : 0)) * 60;
	} else if (max === green) {
		hue = ((blue - red) / delta + 2) * 60;
	} else {
		hue = ((red - green) / delta + 4) * 60;
	}

	return [hue, saturation, lightness];
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
	const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
	const h = hue / 60;
	const x = chroma * (1 - Math.abs((h % 2) - 1));
	const m = lightness - chroma / 2;

	let rgb: [number, number, number];
	if (h < 1) rgb = [chroma, x, 0];
	else if (h < 2) rgb = [x, chroma, 0];
	else if (h < 3) rgb = [0, chroma, x];
	else if (h < 4) rgb = [0, x, chroma];
	else if (h < 5) rgb = [x, 0, chroma];
	else rgb = [chroma, 0, x];

	return (
		'#' +
		rgb
			.map((channel) =>
				Math.round((channel + m) * 255)
					.toString(16)
					.padStart(2, '0')
			)
			.join('')
	);
}

function hueDistance(a: number, b: number): number {
	const distance = Math.abs(a - b);
	return Math.min(distance, 360 - distance);
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}
