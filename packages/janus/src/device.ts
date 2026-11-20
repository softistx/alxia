import type { ResponseSettings } from '@softistx/alxia';

/** `@softistx/janus-hono`'s name for it, so a device remembered by one is by the other. */
export const DEVICE_COOKIE = 'janus-device';

const MAX_AGE = 400 * 24 * 60 * 60;

export interface DeviceCookieOptions {
	readonly name?: string;
	readonly domain?: string;
	readonly path?: string;
	readonly sameSite?: 'lax' | 'strict' | 'none';
	readonly secure?: boolean;
	/** Seconds. Four hundred days, the most a browser keeps, by default. */
	readonly maxAge?: number;
}

/** The device token the request carries, for `signIn(…, { device })`: `null` when none. */
export function deviceOf(
	ctx: { readonly request: Request },
	options: Pick<DeviceCookieOptions, 'name'> = {},
): string | null {
	const name = options.name ?? DEVICE_COOKIE;
	// Parsed like core's `deviceFromCookieHeader`: the raw pair, one matched
	// pair of double quotes dropped, then percent escapes decoded (a malformed
	// escape leaves the value as it came).
	for (const part of (ctx.request.headers.get('cookie') ?? '').split(';')) {
		const pair = part.trim();
		const eq = pair.indexOf('=');
		if (eq === -1 || pair.slice(0, eq).trim() !== name) continue;
		let value = pair.slice(eq + 1).trim();
		if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
			value = value.slice(1, -1);
		}
		try {
			value = decodeURIComponent(value);
		} catch {
			// keep the raw value
		}
		return value === '' ? null : value;
	}
	return null;
}

/** Sets the device cookie, or sets it again so it lasts another `maxAge`. */
export function sendDevice(
	ctx: { readonly set: ResponseSettings },
	token: string,
	options: DeviceCookieOptions = {},
): void {
	ctx.set.cookies.set(options.name ?? DEVICE_COOKIE, token, {
		httpOnly: true,
		path: options.path ?? '/',
		sameSite: options.sameSite ?? 'lax',
		secure: options.secure ?? true,
		maxAge: options.maxAge ?? MAX_AGE,
		...(options.domain === undefined ? {} : { domain: options.domain }),
	});
}
