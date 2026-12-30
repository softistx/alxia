// An app behind the media routes, behind exported functions whose return
// types are inferred: a declaration build must be able to name each one
// through `@softistx/alxia-media` and `@softistx/alxia` alone (TS2883 otherwise).
import { alxia } from '@softistx/alxia';
import {
	defineMediaKind,
	type MediaBucket,
	type MediaScanner,
	mediaRoutes,
} from '@softistx/alxia-media';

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

export function scanned(scanner: MediaScanner) {
	return defineMediaKind<{ viewer: string | null }>({
		name: 'uploads',
		accept: ['image/png'],
		maxBytes: 1024,
		authorizeWrite: ({ viewer }) => viewer !== null,
		authorizeRead: ({ viewer }) => viewer !== null,
		scan: { scanner },
	});
}

export function media(bucket: MediaBucket) {
	return alxia()
		.derive(({ request }) => ({ viewer: request.headers.get('x-viewer') }))
		.plugin(mediaRoutes(kinds(), { bucket }));
}
