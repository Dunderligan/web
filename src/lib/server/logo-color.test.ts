import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { deriveLogoColor, FALLBACK_LOGO_COLOR } from './logo-color.ts';

async function solidLogo(color: string, width = 24, height = 24) {
	return await sharp({ create: { width, height, channels: 4, background: color } })
		.png()
		.toBuffer();
}

function hueDistance(a: number, b: number) {
	const distance = Math.abs(a - b);
	return Math.min(distance, 360 - distance);
}

describe('deriveLogoColor', () => {
	it('derives a readable color from the dominant hue', async () => {
		const red = await solidLogo('#e63946', 24, 12);
		const blue = await solidLogo('#2563eb', 24, 24);
		const logo = await sharp({
			create: { width: 24, height: 36, channels: 4, background: '#ffffff' }
		})
			.composite([
				{ input: blue, top: 0, left: 0 },
				{ input: red, top: 24, left: 0 }
			])
			.png()
			.toBuffer();

		const color = await deriveLogoColor(logo);
		const [hue, saturation, lightness] = hexToHsl(color);

		expect(color).toMatch(/^#[0-9a-f]{6}$/);
		expect(hueDistance(hue, 220)).toBeLessThan(10);
		expect(saturation).toBeGreaterThanOrEqual(0.45);
		expect(saturation).toBeLessThanOrEqual(0.85);
		expect(lightness).toBeCloseTo(0.56, 2);
	});

	it('ignores transparent pixels', async () => {
		const shape = await solidLogo('#16a34a', 8, 8);
		const logo = await sharp({
			create: { width: 32, height: 32, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
		})
			.composite([{ input: shape, top: 12, left: 12 }])
			.png()
			.toBuffer();

		const color = await deriveLogoColor(logo);
		const [hue] = hexToHsl(color);

		expect(hueDistance(hue, 142)).toBeLessThan(10);
	});

	it('handles grayscale image input', async () => {
		const logo = await sharp(await solidLogo('#f59e0b'))
			.greyscale()
			.png()
			.toBuffer();

		expect(await deriveLogoColor(logo)).toBe(FALLBACK_LOGO_COLOR);
	});

	it('falls back to the overlay accent for a monochrome logo', async () => {
		const logo = await sharp({
			create: { width: 24, height: 24, channels: 4, background: '#ffffff' }
		})
			.composite([{ input: await solidLogo('#111111', 12, 24), top: 0, left: 0 }])
			.png()
			.toBuffer();

		expect(await deriveLogoColor(logo)).toBe(FALLBACK_LOGO_COLOR);
	});

	it('is deterministic', async () => {
		const logo = await solidLogo('#f59e0b');

		expect(await deriveLogoColor(logo)).toBe(await deriveLogoColor(logo));
	});
});

function hexToHsl(hex: string): [number, number, number] {
	const value = Number.parseInt(hex.slice(1), 16);
	const r = ((value >> 16) & 255) / 255;
	const g = ((value >> 8) & 255) / 255;
	const b = (value & 255) / 255;

	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const delta = max - min;
	const lightness = (max + min) / 2;

	if (delta === 0) return [0, 0, lightness];

	const saturation = delta / (1 - Math.abs(2 * lightness - 1));
	let hue: number;
	if (max === r) {
		hue = ((g - b) / delta + (g < b ? 6 : 0)) * 60;
	} else if (max === g) {
		hue = ((b - r) / delta + 2) * 60;
	} else {
		hue = ((r - g) / delta + 4) * 60;
	}

	return [hue, saturation, lightness];
}
