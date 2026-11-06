import type { ResponseSettings } from '@alxia/core';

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
	const cookies = new Bun.CookieMap(ctx.request.headers.get('cookie') ?? '');
	const value = cookies.get(options.name ?? DEVICE_COOKIE);
	if (value === null) return null;
	// Core drops one pair of surrounding double quotes, so a proxy that quotes
	// the value does not make a known device look new.
	const token =
		value.length >= 2 && value.startsWith('"') && value.endsWith('"')
			? value.slice(1, -1)
			: value;
	return token === '' ? null : token;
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
