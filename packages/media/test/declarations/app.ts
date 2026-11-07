// An app behind the media routes, behind exported functions whose return
// types are inferred: a declaration build must be able to name each one
// through `@alxia/media` and `@alxia/core` alone (TS2883 otherwise).
import { alxia } from '@alxia/core';
import { defineMediaKind, type MediaBucket, mediaRoutes } from '@alxia/media';

export function kinds() {
	return [
		defineMediaKind<{ viewer: string | null }>({
			name: 'files',
			accept: ['image/png'],
			maxBytes: 1024,
			authorizeWrite: ({ viewer }) => viewer !== null,
			authorizeRead: ({ viewer }) => viewer !== null,
		}),
	];
}

export function media(bucket: MediaBucket) {
	return alxia()
		.derive(({ request }) => ({ viewer: request.headers.get('x-viewer') }))
		.plugin(mediaRoutes(kinds(), { bucket }));
}
