/** `@softistx/alxia-media` alone never loads `@softistx/image`: only `src/image/` names it. */
import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Glob } from 'bun';

const src = join(import.meta.dir, '..');
const dist = join(import.meta.dir, '../../dist');

describe('the image peer stays behind @softistx/alxia-media/image', () => {
	test('no file outside src/image names @softistx/image', async () => {
		const naming: string[] = [];
		for await (const file of new Glob('**/*.ts').scan(src)) {
			if (file.startsWith('image/')) continue;
			const text = await Bun.file(join(src, file)).text();
			if (text.includes('@softistx/image')) naming.push(file);
		}
		expect(naming).toEqual([]);
	});

	test('the core entry imports nothing from src/image', async () => {
		for await (const file of new Glob('*.ts').scan(src)) {
			const text = await Bun.file(join(src, file)).text();
			expect({ file, imports: /from '\.\/image/.test(text) }).toEqual({
				file,
				imports: false,
			});
		}
	});

	// The build's own output: a chunk shared with `/image` must not carry it.
	test.skipIf(!existsSync(dist))(
		'no built file outside dist/image names @softistx/image',
		async () => {
			const naming: string[] = [];
			for await (const file of new Glob('**/*.js').scan(dist)) {
				if (file.startsWith('image/')) continue;
				const text = await Bun.file(join(dist, file)).text();
				if (text.includes('@softistx/image')) naming.push(file);
			}
			expect(naming).toEqual([]);
		},
	);
});
