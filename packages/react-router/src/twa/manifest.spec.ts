import { describe, expect, test } from 'bun:test';
import {
	TwaManifestError,
	type TwaManifestOptions,
	twaManifest,
} from './manifest';

const options: TwaManifestOptions = {
	manifest: {
		name: 'Example App',
		short_name: 'Example',
		start_url: '/home',
		scope: '/',
		display: 'standalone',
		theme_color: '#6750a4',
		background_color: '#fffbfe',
		icons: [
			{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
			{ src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
			{
				src: '/maskable-icon-512x512.png',
				sizes: '512x512',
				type: 'image/png',
				purpose: 'maskable',
			},
		],
	},
	packageId: 'com.example.app',
	host: 'app.example.com',
	appVersionName: '1.2.0',
	appVersionCode: 12,
	signingKey: { path: '/keys/upload.keystore', alias: 'upload' },
};

const rejects = (override: Partial<TwaManifestOptions>) =>
	expect(() => twaManifest({ ...options, ...override }));

describe('twaManifest', () => {
	test('maps the web manifest to Bubblewrap field names', () => {
		expect(twaManifest(options)).toEqual({
			packageId: 'com.example.app',
			host: 'app.example.com',
			name: 'Example App',
			launcherName: 'Example',
			display: 'standalone',
			themeColor: '#6750a4',
			navigationColor: '#6750a4',
			backgroundColor: '#fffbfe',
			enableNotifications: false,
			startUrl: '/home',
			iconUrl: 'https://app.example.com/pwa-512x512.png',
			maskableIconUrl: 'https://app.example.com/maskable-icon-512x512.png',
			splashScreenFadeOutDuration: 300,
			signingKey: { path: '/keys/upload.keystore', alias: 'upload' },
			appVersion: '1.2.0',
			appVersionCode: 12,
			shortcuts: [],
			generatorApp: '@softistx/alxia-react-router',
			fallbackType: 'customtabs',
			fullScopeUrl: 'https://app.example.com/',
			orientation: 'default',
		});
	});

	test('falls back to name and "/" and leaves the maskable icon out when there is none', () => {
		const result = twaManifest({
			...options,
			manifest: {
				name: 'Example App',
				theme_color: '#000000',
				background_color: '#ffffff',
				icons: [{ src: '/i.png', sizes: '512x512' }],
			},
		});
		expect(result.launcherName).toBe('Example App');
		expect(result.startUrl).toBe('/');
		expect(result).not.toHaveProperty('maskableIconUrl');
	});

	test('picks an icon declaring several purposes and sizes', () => {
		const result = twaManifest({
			...options,
			manifest: {
				...options.manifest,
				icons: [
					{
						src: '/both.png',
						sizes: '192x192 512x512',
						purpose: 'any maskable',
					},
				],
			},
		});
		expect(result.iconUrl).toBe('https://app.example.com/both.png');
		expect(result.maskableIconUrl).toBe('https://app.example.com/both.png');
	});

	test('absolutises shortcuts on the host and passes the dark colour through', () => {
		const result = twaManifest({
			...options,
			themeColorDark: '#1c1b1f',
			shortcuts: [
				{
					name: 'New report',
					shortName: 'New',
					url: '/reports/new',
					icon: '/s.png',
				},
			],
		});
		expect(result.themeColorDark).toBe('#1c1b1f');
		expect(result.shortcuts).toEqual([
			{
				name: 'New report',
				shortName: 'New',
				url: 'https://app.example.com/reports/new',
				chosenIconUrl: 'https://app.example.com/s.png',
			},
		]);
	});

	test('maps fullscreen and treats every other display as standalone', () => {
		const display = (value: string) =>
			twaManifest({
				...options,
				manifest: { ...options.manifest, display: value },
			}).display;
		expect(display('fullscreen')).toBe('fullscreen');
		expect(display('minimal-ui')).toBe('standalone');
	});

	test('refuses what Bubblewrap or Android would refuse', () => {
		rejects({ packageId: 'app' }).toThrow(TwaManifestError);
		rejects({ packageId: 'app' }).toThrow('Invalid Android package name "app"');
		rejects({ host: 'https://app.example.com' }).toThrow('Invalid host');
		rejects({ host: 'app.example.com/path' }).toThrow('Invalid host');
		rejects({ appVersionCode: 0 }).toThrow('Invalid appVersionCode 0');
		rejects({ appVersionCode: 1.5 }).toThrow('Invalid appVersionCode');
		rejects({
			manifest: {
				...options.manifest,
				icons: options.manifest.icons.slice(0, 1),
			},
		}).toThrow('no 512x512 icon');
		rejects({
			shortcuts: Array.from({ length: 5 }, () => ({
				name: 'a',
				shortName: 'a',
				url: '/',
				icon: '/i.png',
			})),
		}).toThrow('at most 4');
		rejects({
			shortcuts: [
				{ name: 'a', shortName: 'x'.repeat(13), url: '/', icon: '/i.png' },
			],
		}).toThrow('at most 12');
	});
});
