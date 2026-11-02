import { describe, expect, test } from 'bun:test';
import { createSignInThrottle } from './throttle';

const clock = (start = Date.parse('2026-11-02T08:00:00.000Z')) => {
	let at = start;
	return {
		now: () => at,
		tick: (ms: number) => {
			at += ms;
		},
	};
};
const make = (extra: Record<string, unknown> = {}) => {
	const time = clock();
	const throttle = createSignInThrottle({
		max: 3,
		windowMs: 60_000,
		now: time.now,
		...extra,
	});
	return { throttle, time };
};

describe('per key', () => {
	test('allows until max failures, then says how many seconds to wait', () => {
		const { throttle, time } = make();
		expect(throttle.wait('a@x.test')).toBe(0);
		throttle.fail('a@x.test');
		time.tick(1_000);
		throttle.fail('a@x.test');
		time.tick(1_000);
		expect(throttle.wait('a@x.test')).toBe(0);
		throttle.fail('a@x.test');
		// the oldest failure leaves the window 58 s from now
		expect(throttle.wait('a@x.test')).toBe(58);
		time.tick(500);
		expect(throttle.wait('a@x.test')).toBe(58); // 57.5 rounded up
	});

	test('the wait ends when the oldest failure leaves the window', () => {
		const { throttle, time } = make();
		for (let i = 0; i < 3; i++) throttle.fail('k');
		expect(throttle.wait('k')).toBe(60);
		time.tick(60_000);
		expect(throttle.wait('k')).toBe(0);
	});

	test('keys do not affect each other', () => {
		const { throttle } = make();
		for (let i = 0; i < 3; i++) throttle.fail('a');
		expect(throttle.wait('a')).toBeGreaterThan(0);
		expect(throttle.wait('b')).toBe(0);
	});

	test('clear forgets the key', () => {
		const { throttle } = make();
		for (let i = 0; i < 3; i++) throttle.fail('a');
		throttle.clear('a');
		expect(throttle.wait('a')).toBe(0);
	});

	test('failures while blocked do not extend the wait past max recorded', () => {
		const { throttle } = make();
		for (let i = 0; i < 10; i++) throttle.fail('a');
		expect(throttle.wait('a')).toBe(60);
	});
});

describe('maxKeys', () => {
	test('drops the oldest key past the bound', () => {
		const { throttle } = make({ maxKeys: 2 });
		for (let i = 0; i < 3; i++) throttle.fail('first');
		throttle.fail('second');
		throttle.fail('third');
		expect(throttle.size).toBe(2);
		expect(throttle.wait('first')).toBe(0);
	});

	test('a key that fails again is the newest', () => {
		const { throttle } = make({ maxKeys: 2 });
		for (let i = 0; i < 3; i++) throttle.fail('first');
		throttle.fail('second');
		throttle.fail('first');
		throttle.fail('third'); // drops second
		expect(throttle.wait('first')).toBeGreaterThan(0);
		expect(throttle.size).toBe(2);
	});

	test('a key whose failures all expired is forgotten on the next wait', () => {
		const { throttle, time } = make();
		throttle.fail('a');
		time.tick(61_000);
		expect(throttle.wait('a')).toBe(0);
		expect(throttle.size).toBe(0);
	});
});

describe('global bucket', () => {
	test('delays every key once globalMax failures landed, then frees itself', () => {
		const { throttle, time } = make({ globalMax: 4, globalWindowMs: 10_000 });
		for (const key of ['a', 'b', 'c', 'd']) throttle.fail(key);
		expect(throttle.wait('never-seen')).toBe(10);
		time.tick(4_000);
		expect(throttle.wait('never-seen')).toBe(6);
		time.tick(6_000);
		expect(throttle.wait('never-seen')).toBe(0);
	});

	test('a key wait longer than the global delay wins', () => {
		const { throttle } = make({ globalMax: 3, globalWindowMs: 10_000 });
		for (let i = 0; i < 3; i++) throttle.fail('a');
		expect(throttle.wait('a')).toBe(60);
	});

	test('clear does not lift the global delay', () => {
		const { throttle } = make({ globalMax: 2, globalWindowMs: 10_000 });
		throttle.fail('a');
		throttle.fail('b');
		throttle.clear('a');
		expect(throttle.wait('a')).toBe(10);
	});
});

describe('global bucket in delay mode', () => {
	const delayed = (extra: Record<string, unknown> = {}) =>
		make({
			globalMode: 'delay',
			globalMax: 4,
			globalWindowMs: 10_000,
			maxDelayMs: 4_000,
			...extra,
		});

	test('wait answers per key only, however many failures landed', () => {
		const { throttle } = delayed();
		for (let i = 0; i < 12; i++) throttle.fail(`k${i}`);
		expect(throttle.wait('never-seen')).toBe(0);
		for (let i = 0; i < 3; i++) throttle.fail('a');
		expect(throttle.wait('a')).toBe(60);
	});

	test('globalDelay is 0 until globalMax failures landed', () => {
		const { throttle } = delayed();
		expect(throttle.globalDelay()).toBe(0);
		for (const key of ['a', 'b', 'c']) throttle.fail(key);
		expect(throttle.globalDelay()).toBe(0);
	});

	test('the delay grows with the excess and stops at maxDelayMs', () => {
		const { throttle } = delayed();
		const seen: number[] = [];
		for (let i = 0; i < 10; i++) {
			throttle.fail(`k${i}`);
			seen.push(throttle.globalDelay());
		}
		expect(seen).toEqual([0, 0, 0, 1000, 2000, 3000, 4000, 4000, 4000, 4000]);
	});

	test('the delay shrinks as failures leave the window', () => {
		const { throttle, time } = delayed();
		for (let i = 0; i < 6; i++) throttle.fail(`k${i}`);
		expect(throttle.globalDelay()).toBe(3000);
		time.tick(10_000);
		expect(throttle.globalDelay()).toBe(0);
	});

	test('clear does not lift the delay', () => {
		const { throttle } = delayed();
		for (let i = 0; i < 4; i++) throttle.fail('a');
		throttle.clear('a');
		expect(throttle.globalDelay()).toBe(1000);
	});

	test('maxDelayMs defaults to 3 seconds', () => {
		const { throttle } = delayed({ maxDelayMs: undefined, globalMax: 1 });
		for (let i = 0; i < 5; i++) throttle.fail(`k${i}`);
		expect(throttle.globalDelay()).toBe(3000);
	});

	test('the default mode refuses and has no delay', () => {
		const { throttle } = make({ globalMax: 2, globalWindowMs: 10_000 });
		throttle.fail('a');
		throttle.fail('b');
		expect(throttle.wait('c')).toBe(10);
		expect(throttle.globalDelay()).toBe(0);
	});
});

describe('verify', () => {
	const deferred = () => {
		let release!: (value: string) => void;
		const promise = new Promise<string>((resolve) => {
			release = resolve;
		});
		return { promise, release };
	};

	test('runs the task and returns its value', async () => {
		const { throttle } = make();
		expect(await throttle.verify(async () => 'ok')).toEqual({
			busy: false,
			value: 'ok',
		});
	});

	test('runs at most maxConcurrentVerifies at once and queues the next', async () => {
		const { throttle } = make({
			maxConcurrentVerifies: 2,
			maxQueuedVerifies: 2,
		});
		let running = 0;
		let peak = 0;
		const gates = [deferred(), deferred(), deferred()];
		const runs = gates.map((gate) =>
			throttle.verify(async () => {
				running++;
				peak = Math.max(peak, running);
				const value = await gate.promise;
				running--;
				return value;
			}),
		);
		await Promise.resolve();
		expect(running).toBe(2);
		gates[0]?.release('a');
		gates[1]?.release('b');
		gates[2]?.release('c');
		const answers = await Promise.all(runs);
		expect(peak).toBe(2);
		expect(answers.map((a) => !a.busy && a.value)).toEqual(['a', 'b', 'c']);
	});

	test('refuses past the wait queue without running the task', async () => {
		const { throttle } = make({
			maxConcurrentVerifies: 1,
			maxQueuedVerifies: 1,
		});
		const gate = deferred();
		const first = throttle.verify(() => gate.promise);
		const second = throttle.verify(async () => 'queued');
		let ran = false;
		const third = await throttle.verify(async () => {
			ran = true;
			return 'x';
		});
		expect(third).toEqual({ busy: true });
		expect(ran).toBe(false);
		gate.release('first');
		expect((await first).busy).toBe(false);
		expect(await second).toEqual({ busy: false, value: 'queued' });
	});

	test('a failing task frees its slot and rejects its caller', async () => {
		const { throttle } = make({
			maxConcurrentVerifies: 1,
			maxQueuedVerifies: 1,
		});
		await expect(
			throttle.verify(async () => {
				throw new Error('argon2 failed');
			}),
		).rejects.toThrow('argon2 failed');
		expect(await throttle.verify(async () => 1)).toEqual({
			busy: false,
			value: 1,
		});
	});
});

describe('options', () => {
	test.each([
		{ max: 0 },
		{ windowMs: 1.5 },
		{ maxKeys: -1 },
		{ globalMax: 0 },
		{ globalWindowMs: 0 },
		{ maxConcurrentVerifies: 0 },
		{ maxQueuedVerifies: -1 },
		{ maxDelayMs: 0 },
	])('refuses %o', (bad) => {
		expect(() => createSignInThrottle(bad)).toThrow(
			/createSignInThrottle\(\): \w+ must be a positive integer/,
		);
	});

	test('refuses an unknown globalMode', () => {
		expect(() =>
			createSignInThrottle({ globalMode: 'slow' as 'delay' }),
		).toThrow(
			/createSignInThrottle\(\): globalMode must be 'refuse' or 'delay'/,
		);
	});

	test('maxQueuedVerifies: 0 is allowed (no queue)', async () => {
		const throttle = createSignInThrottle({
			maxConcurrentVerifies: 1,
			maxQueuedVerifies: 0,
		});
		const hold = new Promise<void>(() => {});
		void throttle.verify(() => hold);
		expect(await throttle.verify(async () => 1)).toEqual({ busy: true });
	});

	test('defaults work with the real clock', () => {
		const throttle = createSignInThrottle();
		expect(throttle.wait('a')).toBe(0);
		throttle.fail('a');
		throttle.clear('a');
		expect(throttle.size).toBe(0);
	});
});
