import { describe, expect, test } from 'bun:test';
import { hostsToAdd, parseHosts, wantedHosts } from './hosts';
import { alxia } from './index';

describe('parseHosts', () => {
	test('splits on commas, trims and drops empty entries', () => {
		expect(parseHosts(' a.com, .b.com ,, ')).toEqual(['a.com', '.b.com']);
	});
	test('unset or empty gives none', () => {
		expect(parseHosts(undefined)).toEqual([]);
		expect(parseHosts('')).toEqual([]);
	});
});

describe('wantedHosts', () => {
	test('joins the option and the variable once each', () => {
		expect(wantedHosts(['a.com'], 'a.com,b.com')).toEqual(['a.com', 'b.com']);
	});
});

describe('hostsToAdd', () => {
	test('nothing wanted changes nothing', () => {
		expect(hostsToAdd(['x.com'], [])).toBeUndefined();
		expect(hostsToAdd(undefined, [])).toBeUndefined();
	});
	test('adds to an app list without repeating its hosts', () => {
		expect(hostsToAdd(['x.com'], ['x.com', 'y.com'])).toEqual(['y.com']);
	});
	test('adds when the app set none', () => {
		expect(hostsToAdd(undefined, ['y.com'])).toEqual(['y.com']);
	});
	test('keeps true: adds nothing', () => {
		expect(hostsToAdd(true, ['y.com'])).toBeUndefined();
	});
	test('adds nothing when all are already allowed', () => {
		expect(hostsToAdd(['y.com'], ['y.com'])).toBeUndefined();
	});
});

describe('alxia() config hook', () => {
	type Hook = (
		config: object,
		env: { command: string },
	) => {
		server?: { allowedHosts?: string[] };
		preview?: { allowedHosts?: string[] };
	};
	const run = (config: object, option?: string[]) => {
		const hook = alxia(option === undefined ? {} : { allowedHosts: option })
			.config as unknown as Hook;
		return hook.call({ meta: {} }, config, { command: 'serve' });
	};

	test('adds the option and DEV_ALLOWED_HOSTS to server and preview', () => {
		process.env['DEV_ALLOWED_HOSTS'] = ' env.com ,';
		try {
			const out = run({}, ['opt.com']);
			expect(out.server?.allowedHosts).toEqual(['opt.com', 'env.com']);
			expect(out.preview?.allowedHosts).toEqual(['opt.com', 'env.com']);
		} finally {
			delete process.env['DEV_ALLOWED_HOSTS'];
		}
	});
	test('unset changes nothing', () => {
		delete process.env['DEV_ALLOWED_HOSTS'];
		const out = run({ server: { allowedHosts: ['x.com'] } });
		expect(out.server).toBeUndefined();
		expect(out.preview).toBeUndefined();
	});
	test('preview inheriting the server list keeps its hosts', () => {
		const out = run({ server: { allowedHosts: ['x.com'] } }, ['y.com']);
		expect(out.preview?.allowedHosts).toEqual(['x.com', 'y.com']);
	});
});
