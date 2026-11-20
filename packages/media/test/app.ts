/** An app over the media routes, with a viewer taken from a header. */
import { alxia } from '@softistx/alxia';
import {
	defineMediaKind,
	type MediaBucket,
	type MediaRoutesOptions,
	mediaRoutes,
} from '../src';

export interface Viewer {
	readonly viewer: string | null;
}

export const KiB = 1024;

export function mediaApp(
	bucket: MediaBucket,
	options: Partial<MediaRoutesOptions> = {},
	spies: { throttled?: string[]; denied?: string[]; bodyUsed?: boolean[] } = {},
) {
	const files = defineMediaKind<Viewer>({
		name: 'files',
		accept: ['image/png', 'application/pdf'],
		maxBytes: 4 * KiB,
		authorizeWrite: ({ viewer }) =>
			['writer', 'owner', 'slow', 'busy'].includes(String(viewer)),
		authorizeRead: ({ viewer }, key) => {
			spies.denied?.push(key);
			return viewer !== null && viewer !== 'blocked';
		},
		authorizeDelete: ({ viewer }) => viewer === 'owner',
		throttle: ({ viewer, request }) => {
			spies.bodyUsed?.push(request.bodyUsed);
			spies.throttled?.push(String(viewer));
			return viewer === 'slow' ? 7 : viewer !== 'busy';
		},
		sizes: ['thumb'],
	});
	const avatars = defineMediaKind<Viewer>({
		name: 'avatars',
		accept: ['image/png'],
		maxBytes: 1 * KiB,
		public: true,
		authorizeWrite: ({ viewer }) => viewer !== null,
	});
	return alxia()
		.derive(({ request }) => ({ viewer: request.headers.get('x-viewer') }))
		.plugin(mediaRoutes([files, avatars], { bucket, ...options }));
}
