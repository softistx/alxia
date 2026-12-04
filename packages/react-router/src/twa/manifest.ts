import { PACKAGE_NAME_PATTERN } from './patterns';

/** Thrown by `twaManifest` for an input Bubblewrap would refuse or mis-build. */
export class TwaManifestError extends Error {
	override readonly name = 'TwaManifestError';
}

/** The file Bubblewrap reads: `bubblewrap update` and `build` look for it by this name. */
export const TWA_MANIFEST_FILE = 'twa-manifest.json';

/** The icon fields of a web app manifest the generator reads. */
export interface TwaWebIcon {
	readonly src: string;
	readonly sizes: string;
	readonly type?: string;
	/** Space-separated purposes, as in a web manifest (`'any'`, `'maskable'`, `'any maskable'`). */
	readonly purpose?: string;
}

/** The fields of the app's web app manifest (`webAppManifest()`'s result) the generator reads. */
export interface TwaWebManifest {
	readonly name: string;
	readonly short_name?: string;
	readonly start_url?: string;
	readonly scope?: string;
	readonly display?: string;
	readonly theme_color: string;
	readonly background_color: string;
	readonly icons: readonly TwaWebIcon[];
	/** The dark colour scheme some manifests carry; the generator reads its `theme_color`. */
	readonly user_preferences?: {
		readonly color_scheme_dark?: { readonly theme_color?: string };
	};
}

/** A launcher shortcut (long-press on the app icon). Android shows at most four. */
export interface TwaShortcut {
	readonly name: string;
	/** At most 12 characters. */
	readonly shortName: string;
	/** A path of the site, or an absolute URL on it. */
	readonly url: string;
	/** The icon's path on the site (at least 96 px), or an absolute URL. */
	readonly icon: string;
}

export interface TwaManifestOptions {
	readonly manifest: TwaWebManifest;
	/** The Android application id, as given to `assetLinks`. */
	readonly packageId: string;
	/** The site's host, with no scheme and no path, e.g. `app.example.com`. */
	readonly host: string;
	/** The version users see, e.g. `1.4.0`. */
	readonly appVersionName: string;
	/** The integer Google Play orders releases by; each upload needs a higher one. */
	readonly appVersionCode: number;
	/** The keystore and the key's alias (Bubblewrap takes the passwords from its environment). */
	readonly signingKey: { readonly path: string; readonly alias: string };
	readonly shortcuts?: readonly TwaShortcut[];
	/** `false` by default. */
	readonly enableNotifications?: boolean;
	/**
	 * The dark theme colour. It also colours the dark navigation bar and its
	 * divider, and wins over the web manifest's
	 * `user_preferences.color_scheme_dark.theme_color`. Bubblewrap's own
	 * default when both are left out.
	 */
	readonly themeColorDark?: string;
}

/** What Bubblewrap's `TwaManifest.fromFile` reads: its field names, not the web manifest's. */
export interface TwaManifestJson {
	packageId: string;
	host: string;
	name: string;
	launcherName: string;
	display: 'standalone' | 'fullscreen';
	themeColor: string;
	themeColorDark?: string;
	navigationColor: string;
	navigationColorDark?: string;
	navigationDividerColor: string;
	navigationDividerColorDark?: string;
	backgroundColor: string;
	enableNotifications: boolean;
	startUrl: string;
	iconUrl: string;
	maskableIconUrl?: string;
	splashScreenFadeOutDuration: number;
	signingKey: { path: string; alias: string };
	appVersion: string;
	appVersionCode: number;
	shortcuts: {
		name: string;
		shortName: string;
		url: string;
		chosenIconUrl: string;
	}[];
	generatorApp: string;
	fallbackType: 'customtabs';
	fullScopeUrl: string;
	orientation: 'default';
}

const HOST = /^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::\d{1,5})?$/;
const MAX_SHORTCUTS = 4;
const MAX_SHORT_NAME = 12;

/**
 * Bubblewrap's `twa-manifest.json` for an app, from its web app manifest.
 * Pure: it reads nothing and runs nothing. The icon URLs are absolute on
 * `host`, since Bubblewrap downloads them (so the site must be deployed
 * when the project is generated). Throws `TwaManifestError`.
 */
export function twaManifest(options: TwaManifestOptions): TwaManifestJson {
	const { manifest, host } = options;
	if (!PACKAGE_NAME_PATTERN.test(options.packageId)) {
		throw new TwaManifestError(
			`Invalid Android package name "${options.packageId}": expected dot-separated segments such as com.example.app.`,
		);
	}
	if (!HOST.test(host)) {
		throw new TwaManifestError(
			`Invalid host "${host}": expected a host such as app.example.com, with no scheme and no path.`,
		);
	}
	if (!Number.isInteger(options.appVersionCode) || options.appVersionCode < 1) {
		throw new TwaManifestError(
			`Invalid appVersionCode ${options.appVersionCode}: expected an integer of at least 1.`,
		);
	}
	const origin = `https://${host}`;
	const iconUrl = pickIcon(manifest.icons, 'any');
	if (iconUrl === undefined) {
		throw new TwaManifestError(
			'The web manifest has no 512x512 icon for the "any" purpose: add one (an icon with no purpose counts).',
		);
	}
	const maskable = pickIcon(manifest.icons, 'maskable');
	const shortcuts = options.shortcuts ?? [];
	if (shortcuts.length > MAX_SHORTCUTS) {
		throw new TwaManifestError(
			`Too many shortcuts (${shortcuts.length}): Android shows at most ${MAX_SHORTCUTS}.`,
		);
	}
	for (const shortcut of shortcuts) {
		if (shortcut.shortName.length > MAX_SHORT_NAME) {
			throw new TwaManifestError(
				`Shortcut "${shortcut.name}" has a shortName of ${shortcut.shortName.length} characters: at most ${MAX_SHORT_NAME}.`,
			);
		}
	}
	const darkColor =
		options.themeColorDark ??
		manifest.user_preferences?.color_scheme_dark?.theme_color;
	const display =
		manifest.display === 'fullscreen' ? 'fullscreen' : 'standalone';
	return {
		packageId: options.packageId,
		host,
		name: manifest.name,
		launcherName: manifest.short_name ?? manifest.name,
		display,
		themeColor: manifest.theme_color,
		...(options.themeColorDark !== undefined && {
			themeColorDark: options.themeColorDark,
		}),
		navigationColor: manifest.theme_color,
		...(darkColor !== undefined && { navigationColorDark: darkColor }),
		navigationDividerColor: manifest.theme_color,
		...(darkColor !== undefined && { navigationDividerColorDark: darkColor }),
		backgroundColor: manifest.background_color,
		enableNotifications: options.enableNotifications ?? false,
		startUrl: manifest.start_url ?? '/',
		iconUrl: absolute(origin, iconUrl),
		...(maskable !== undefined && {
			maskableIconUrl: absolute(origin, maskable),
		}),
		splashScreenFadeOutDuration: 300,
		signingKey: {
			path: options.signingKey.path,
			alias: options.signingKey.alias,
		},
		appVersion: options.appVersionName,
		appVersionCode: options.appVersionCode,
		shortcuts: shortcuts.map((shortcut) => ({
			name: shortcut.name,
			shortName: shortcut.shortName,
			url: absolute(origin, shortcut.url),
			chosenIconUrl: absolute(origin, shortcut.icon),
		})),
		generatorApp: '@softistx/alxia-react-router',
		fallbackType: 'customtabs',
		fullScopeUrl: absolute(origin, manifest.scope ?? '/'),
		orientation: 'default',
	};
}

/** The src of the 512 px icon for `purpose` (an icon with no purpose is `any`). */
function pickIcon(
	icons: readonly TwaWebIcon[],
	purpose: 'any' | 'maskable',
): string | undefined {
	return icons.find((icon) => {
		const purposes = (icon.purpose ?? 'any').split(/\s+/);
		return (
			purposes.includes(purpose) && icon.sizes.split(/\s+/).includes('512x512')
		);
	})?.src;
}

function absolute(origin: string, value: string): string {
	return new URL(value, `${origin}/`).toString();
}
