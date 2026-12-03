import type { TwaShortcut } from '../twa/manifest';

/** Every refusal of the `twa` command: the message says what to change. */
export class TwaCommandError extends Error {
	override readonly name = 'TwaCommandError';
}

/** The app's `twa.config.json`. Paths are relative to the app's root. */
export interface TwaConfig {
	readonly packageId: string;
	readonly host: string;
	/** A web app manifest JSON file; the site's own (`https://<host>/manifest.webmanifest`) when left out. */
	readonly manifest?: string;
	readonly appVersionName: string;
	readonly appVersionCode: number;
	/** Where the Android project and its outputs go: `android` by default. */
	readonly directory: string;
	readonly shortcuts: readonly TwaShortcut[];
	readonly keystore: {
		readonly file: string;
		readonly alias: string;
		readonly storePasswordFile: string;
		readonly keyPasswordFile: string;
	};
	/** Show Android notifications from the site (`false` by default). */
	readonly enableNotifications?: boolean;
	/** The dark theme colour, `#rrggbb`: Bubblewrap's default when left out. */
	readonly themeColorDark?: string;
	/** The `keytool` program: the JDK Bubblewrap downloaded, else the one on the PATH. A leading `~` is expanded. */
	readonly keytool?: string;
}

export const DEFAULT_CONFIG_FILE = 'twa.config.json';

/** Validates the parsed JSON of the config file; throws `TwaCommandError`. */
export function parseTwaConfig(raw: unknown, file: string): TwaConfig {
	const object = asObject(raw, file, file);
	const text = (key: string, from = object, where = file): string => {
		const value = from[key];
		if (typeof value !== 'string' || value.trim() === '') {
			throw new TwaCommandError(
				`${where}: "${key}" must be a non-empty string.`,
			);
		}
		return value;
	};
	const code = object['appVersionCode'];
	if (typeof code !== 'number' || !Number.isInteger(code) || code < 1) {
		throw new TwaCommandError(
			`${file}: "appVersionCode" must be an integer of at least 1.`,
		);
	}
	const enableNotifications = object['enableNotifications'];
	if (
		enableNotifications !== undefined &&
		typeof enableNotifications !== 'boolean'
	) {
		throw new TwaCommandError(
			`${file}: "enableNotifications" must be true or false.`,
		);
	}
	const keystore = asObject(object['keystore'], 'keystore', file);
	const where = `${file}: keystore`;
	const shortcuts = object['shortcuts'] ?? [];
	if (!Array.isArray(shortcuts)) {
		throw new TwaCommandError(`${file}: "shortcuts" must be an array.`);
	}
	return {
		packageId: text('packageId'),
		host: text('host'),
		...(object['manifest'] !== undefined && { manifest: text('manifest') }),
		appVersionName: text('appVersionName'),
		appVersionCode: code,
		directory:
			object['directory'] === undefined ? 'android' : text('directory'),
		shortcuts: shortcuts.map((entry, index) => {
			const shortcut = asObject(entry, `shortcuts[${index}]`, file);
			const at = `${file}: shortcuts[${index}]`;
			return {
				name: text('name', shortcut, at),
				shortName: text('shortName', shortcut, at),
				url: text('url', shortcut, at),
				icon: text('icon', shortcut, at),
			};
		}),
		keystore: {
			file: text('file', keystore, where),
			alias: text('alias', keystore, where),
			storePasswordFile: text('storePasswordFile', keystore, where),
			keyPasswordFile: text('keyPasswordFile', keystore, where),
		},
		...(enableNotifications !== undefined && { enableNotifications }),
		...(object['themeColorDark'] !== undefined && {
			themeColorDark: hex(text('themeColorDark'), file),
		}),
		...(object['keytool'] !== undefined && { keytool: text('keytool') }),
	};
}

function hex(value: string, file: string): string {
	if (!/^#[0-9A-Fa-f]{6}$/.test(value)) {
		throw new TwaCommandError(
			`${file}: "themeColorDark" must be a hex colour such as #121212.`,
		);
	}
	return value;
}

function asObject(
	value: unknown,
	name: string,
	file: string,
): Record<string, unknown> {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		throw new TwaCommandError(`${file}: "${name}" must be an object.`);
	}
	return value as Record<string, unknown>;
}
