import { describe, expect, test } from 'bun:test';
import { fakeTimers } from './fake-timers';
import {
	createRevalidateScheduler,
	REVALIDATE_DEBOUNCE_MS,
	REVALIDATE_MAX_WAIT_MS,
} from './scheduler';

function setup() {
	const clock = fakeTimers();
	let fired = 0;
	const scheduler = createRevalidateScheduler(clock.timers, () => {
		fired += 1;
	});
	return { clock, scheduler, fired: () => fired };
}

describe('createRevalidateScheduler', () => {
	test('fires once after the quiet window', () => {
		const { clock, scheduler, fired } = setup();
		scheduler.request();
		clock.advance(REVALIDATE_DEBOUNCE_MS - 1);
		expect(fired()).toBe(0);
		clock.advance(1);
		expect(fired()).toBe(1);
		clock.advance(10_000);
		expect(fired()).toBe(1);
	});

	test('a burst is one read, after its last request', () => {
		const { clock, scheduler, fired } = setup();
		scheduler.request();
		clock.advance(200);
		scheduler.request();
		clock.advance(200);
		expect(fired()).toBe(0);
		clock.advance(100);
		expect(fired()).toBe(1);
	});

	test('a steady stream still reads at the maximum wait', () => {
		const { clock, scheduler, fired } = setup();
		for (let at = 0; at < REVALIDATE_MAX_WAIT_MS; at += 100) {
			scheduler.request();
			clock.advance(100);
		}
		expect(fired()).toBe(1);
	});

	test('a new burst after a fire starts a new window', () => {
		const { clock, scheduler, fired } = setup();
		scheduler.request();
		clock.advance(REVALIDATE_DEBOUNCE_MS);
		scheduler.request();
		clock.advance(REVALIDATE_DEBOUNCE_MS);
		expect(fired()).toBe(2);
	});

	test('cancel drops what is pending', () => {
		const { clock, scheduler, fired } = setup();
		scheduler.request();
		scheduler.cancel();
		clock.advance(10_000);
		expect(fired()).toBe(0);
	});
});
