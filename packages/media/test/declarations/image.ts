// An image kind behind an exported function whose return type is inferred:
// a declaration build must name it through `@softistx/alxia-media` and
// `@softistx/alxia-media/image` alone, never through `@softistx/image` (TS2883).
import { defineMediaKind } from '@softistx/alxia-media';
import { withImageRendition } from '@softistx/alxia-media/image';

export function logos() {
	return defineMediaKind<{ viewer: string | null }>({
		name: 'logos',
		accept: ['image/png', 'image/jpeg'],
		maxBytes: 2 * 1024 * 1024,
		authorizeWrite: ({ viewer }) => viewer !== null,
		authorizeRead: ({ viewer }) => viewer !== null,
		...withImageRendition({ sizes: [256, 64], format: 'png' }),
	});
}

export const rendition = () => withImageRendition({ sizes: [64] });
