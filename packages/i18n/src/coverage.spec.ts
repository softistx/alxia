import { describe, expect, test } from 'bun:test';
import { assertCoverage, uncovered } from './coverage';

const fr = { a: { errors: { x: 'X' } } };
const en = { a: { errors: { x: 'X', y: 'Y' } } };

describe('coverage', () => {
	test('reports the declared codes the fallback language lacks', () => {
		expect(uncovered(['a.errors.x', 'a.errors.y'], fr)).toEqual(['a.errors.y']);
		expect(uncovered(['a.errors.x', 'a.errors.y'], en)).toEqual([]);
	});
	test('a branch is not a message', () => {
		expect(uncovered(['a.errors'], en)).toEqual(['a.errors']);
	});
	test('assertCoverage throws naming each missing code', () => {
		expect(() =>
			assertCoverage(['a.errors.y', 'a.errors.z'], fr, { language: 'fr' }),
		).toThrow('a.errors.y, a.errors.z');
		expect(() => assertCoverage(['a.errors.x'], fr)).not.toThrow();
	});
	test('onMissing report returns instead of throwing', () => {
		expect(assertCoverage(['a.errors.y'], fr, { onMissing: 'report' })).toEqual(
			['a.errors.y'],
		);
	});
});
