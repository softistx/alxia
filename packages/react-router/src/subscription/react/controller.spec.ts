import { describe, expect, test } from 'bun:test';
import { createLiveController, type LiveStatus } from './controller';
import { fakeTimers } from './fake-timers';

type Change = { id: string; version: number };

function setup(options: { dedupe?: boolean; revalidate?: boolean } = {}) {
	const clock = fakeTimers();
	const log = {
		restarts: 0,
		revalidates: 0,
		changes: [] as Change[],
		statuses: [] as LiveStatus[],
	};
	const controller = createLiveController<Change>({
		keyOf: options.dedupe === false ? undefined : (c) => c.id,
		versionOf: options.dedupe === false ? undefined : (c) => c.version,
		restart: () => {
			log.restarts += 1;
		},
		revalidate:
			options.revalidate === false
				? undefined
				: () => {
						log.revalidates += 1;
					},
		onChange: (c) => log.changes.push(c),
		onStatus: (s) => log.statuses.push(s),
		timers: clock.timers,
		random: () => 1,
	});
	return { controller, clock, log };
}

describe('status', () => {
	test('connecting, then live once the stream opens', () => {
		const { controller, log } = setup();
		expect(controller.status).toBe('connecting');
		controller.open();
		expect(controller.status).toBe('live');
		expect(log.statuses).toEqual(['live']);
	});

	test('reconnecting after an end, live again on the next open', () => {
		const { controller, log } = setup();
		controller.open();
		controller.ended(new TypeError('network'));
		expect(controller.status).toBe('reconnecting');
		controller.open();
		expect(log.statuses).toEqual(['live', 'reconnecting', 'live']);
	});
});

describe('reconnect', () => {
	test('restarts after a growing wait, reset by an open', () => {
		const { controller, clock, log } = setup();
		controller.open();
		controller.ended();
		clock.advance(999);
		expect(log.restarts).toBe(0);
		clock.advance(1);
		expect(log.restarts).toBe(1);
		controller.ended();
		clock.advance(1999);
		expect(log.restarts).toBe(1);
		clock.advance(1);
		expect(log.restarts).toBe(2);
		controller.open();
		controller.ended();
		clock.advance(1000);
		expect(log.restarts).toBe(3);
	});

	test('a 429 waits its retryAfter when longer than the backoff', () => {
		const { controller, clock, log } = setup();
		controller.ended({ status: 429, body: { retryAfter: 20 } });
		clock.advance(19_999);
		expect(log.restarts).toBe(0);
		clock.advance(1);
		expect(log.restarts).toBe(1);
	});

	test('two ends in a row schedule one restart', () => {
		const { controller, clock, log } = setup();
		controller.ended();
		controller.ended();
		clock.advance(60_000);
		expect(log.restarts).toBe(1);
	});

	test('a 401 stops and never restarts', () => {
		const { controller, clock, log } = setup();
		controller.open();
		controller.ended({ httpStatus: 401 });
		expect(controller.status).toBe('stopped');
		clock.advance(60_000);
		expect(log.restarts).toBe(0);
	});

	test('a permanent refusal stops', () => {
		const { controller } = setup();
		controller.ended({ httpStatus: 403 });
		expect(controller.status).toBe('stopped');
	});

	test('unauthenticated() stops and cancels a pending retry', () => {
		const { controller, clock, log } = setup();
		controller.ended();
		controller.unauthenticated();
		clock.advance(60_000);
		expect(controller.status).toBe('stopped');
		expect(log.restarts).toBe(0);
	});

	test('retry() after a stop reconnects at once from connecting', () => {
		const { controller, log } = setup();
		controller.ended({ httpStatus: 403 });
		controller.retry();
		expect(controller.status).toBe('connecting');
		expect(log.restarts).toBe(1);
		expect(log.statuses.at(-1)).toBe('connecting');
	});

	test('dispose cancels timers', () => {
		const { controller, clock, log } = setup();
		controller.ended();
		controller.dispose();
		clock.advance(60_000);
		expect(log.restarts).toBe(0);
		expect(clock.pending).toBe(0);
	});
});

describe('events', () => {
	test('delivers a fresh event and drops a stale one', () => {
		const { controller, log } = setup();
		expect(controller.data({ id: 'a', version: 2 })).toBe(true);
		expect(controller.data({ id: 'a', version: 1 })).toBe(false);
		expect(controller.data({ id: 'b', version: 1 })).toBe(true);
		expect(log.changes.map((c) => `${c.id}${c.version}`)).toEqual(['a2', 'b1']);
	});

	test('reconnect-only mode delivers every event', () => {
		const { controller, log } = setup({ dedupe: false });
		controller.data({ id: 'a', version: 2 });
		controller.data({ id: 'a', version: 1 });
		expect(log.changes).toHaveLength(2);
	});

	test('nothing is delivered once stopped', () => {
		const { controller, log } = setup();
		controller.unauthenticated();
		expect(controller.data({ id: 'a', version: 1 })).toBe(false);
		expect(log.changes).toEqual([]);
	});
});

describe('revalidate', () => {
	test('the first open reads nothing, later opens read once, debounced', () => {
		const { controller, clock, log } = setup();
		controller.open();
		clock.advance(5000);
		expect(log.revalidates).toBe(0);
		controller.ended();
		clock.advance(1000);
		controller.open();
		expect(log.revalidates).toBe(0);
		clock.advance(300);
		expect(log.revalidates).toBe(1);
	});

	test('revalidate() requests are debounced into one', () => {
		const { controller, clock, log } = setup();
		controller.revalidate();
		controller.revalidate();
		clock.advance(300);
		expect(log.revalidates).toBe(1);
	});

	test('with no revalidate option, reopen and requests do nothing', () => {
		const { controller, clock } = setup({ revalidate: false });
		controller.open();
		controller.open();
		controller.revalidate();
		expect(clock.pending).toBe(0);
	});

	test('no read once stopped', () => {
		const { controller, clock, log } = setup();
		controller.revalidate();
		controller.unauthenticated();
		controller.revalidate();
		clock.advance(5000);
		expect(log.revalidates).toBe(0);
	});
});
