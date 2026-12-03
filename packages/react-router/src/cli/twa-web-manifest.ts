/** The web app manifest `twaManifest` reads: from a file, or from the deployed site. */

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { MANIFEST_PATH } from '../pwa/model/manifest';
import type { TwaWebManifest } from '../twa/manifest';
import { TwaCommandError, type TwaConfig } from './twa-config';

export type Fetch = (url: string) => Promise<Response>;

/** The config's file when `manifest` is set, else `https://<host>/manifest.webmanifest`. */
export async function loadWebManifest(
	root: string,
	config: TwaConfig,
	fetcher: Fetch,
): Promise<TwaWebManifest> {
	if (config.manifest !== undefined) {
		const file = resolve(root, config.manifest);
		let text: string;
		try {
			text = await readFile(file, 'utf8');
		} catch {
			throw new TwaCommandError(`The web manifest ${file} does not exist.`);
		}
		return validate(parse(text, file), file);
	}
	const url = `https://${config.host}${MANIFEST_PATH}`;
	let response: Response;
	try {
		response = await fetcher(url);
	} catch {
		throw new TwaCommandError(
			`Could not fetch the web manifest ${url}. Deploy the site first, or set "manifest" to a JSON file.`,
		);
	}
	if (response.status !== 200) {
		throw new TwaCommandError(
			`The web manifest ${url} answered ${response.status}, not 200. Deploy the site first, or set "manifest" to a JSON file.`,
		);
	}
	return validate(parse(await response.text(), url), url);
}

function parse(text: string, where: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		throw new TwaCommandError(`The web manifest ${where} is not valid JSON.`);
	}
}

const REQUIRED = ['name', 'theme_color', 'background_color'] as const;
const OPTIONAL = ['short_name', 'start_url', 'scope', 'display'] as const;

/** Checks the fields `twaManifest` reads; names the missing one. */
function validate(value: unknown, where: string): TwaWebManifest {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		throw new TwaCommandError(
			`The web manifest ${where} must be a JSON object.`,
		);
	}
	const manifest = value as Record<string, unknown>;
	for (const key of REQUIRED) {
		if (typeof manifest[key] !== 'string' || manifest[key] === '') {
			throw new TwaCommandError(
				`The web manifest ${where}: "${key}" must be a non-empty string.`,
			);
		}
	}
	for (const key of OPTIONAL) {
		if (manifest[key] !== undefined && typeof manifest[key] !== 'string') {
			throw new TwaCommandError(
				`The web manifest ${where}: "${key}" must be a string.`,
			);
		}
	}
	const icons = manifest['icons'];
	if (!Array.isArray(icons)) {
		throw new TwaCommandError(
			`The web manifest ${where}: "icons" must be an array.`,
		);
	}
	icons.forEach((icon: unknown, index) => {
		const entry = icon as Record<string, unknown> | null;
		if (
			typeof entry !== 'object' ||
			entry === null ||
			typeof entry['src'] !== 'string' ||
			typeof entry['sizes'] !== 'string' ||
			(entry['purpose'] !== undefined && typeof entry['purpose'] !== 'string')
		) {
			throw new TwaCommandError(
				`The web manifest ${where}: "icons[${index}]" needs a string "src" and "sizes".`,
			);
		}
	});
	return manifest as unknown as TwaWebManifest;
}
