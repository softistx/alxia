import { describe, expect, test } from 'bun:test';
import { picture } from '../../test/image';
import { withImageRendition } from '.';

const file = async (width: number, height: number) => ({
	key: 'k' as never,
	contentType: 'image/png',
	bytes: await picture(width, height),
	request: new Request('http://x/'),
});

describe('rendition dimensions', () => {
	test('squares and full carry their pixel size', async () => {
		const made = withImageRendition({
			sizes: [32],
			full: { fit: 'inside', maxSide: 80 },
		});
		const out = await made.renditions.make(await file(200, 100));
		expect(
			out.map(({ size, width, height }) => ({ size, width, height })),
		).toEqual([
			{ size: '32', width: 32, height: 32 },
			{ size: 'full', width: 80, height: 40 },
		]);
	});

	test('an inside size carries its fitted size', async () => {
		const made = withImageRendition({ sizes: [50], fit: 'inside' });
		const [one] = await made.renditions.make(await file(200, 100));
		expect([one?.width, one?.height]).toEqual([50, 25]);
	});
});
