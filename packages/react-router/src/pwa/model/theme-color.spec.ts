import { describe, expect, test } from 'bun:test';
import { themeColorHex, themeColors } from './theme-color';

describe('themeColorHex', () => {
	test('converts oklch to hex', () => {
		expect(themeColorHex('oklch(0.46 0.1135 276.35)')).toBe('#485096');
		expect(themeColorHex('oklch(1 0 0)')).toBe('#ffffff');
		expect(themeColorHex('oklch(0 0 0)')).toBe('#000000');
		expect(themeColorHex('oklch(100% 0 0)')).toBe('#ffffff');
	});

	test('normalises hex', () => {
		expect(themeColorHex('#ABC')).toBe('#aabbcc');
		expect(themeColorHex(' #14151D ')).toBe('#14151d');
	});

	test('clamps out-of-gamut channels', () => {
		expect(themeColorHex('oklch(0.7 0.4 150)')).toMatch(/^#[0-9a-f]{6}$/);
	});

	test('throws on another form', () => {
		expect(() => themeColorHex('var(--primary)')).toThrow('themeColorHex');
	});

	test('themeColors keeps the keys', () => {
		expect(themeColors({ primary: 'oklch(1 0 0)', dark: '#000' })).toEqual({
			primary: '#ffffff',
			dark: '#000000',
		});
	});
});
