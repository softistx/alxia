import { describe, expect, test } from 'bun:test';
import {
	createUpdateNotice,
	type ResumeTarget,
	sessionStore,
	UPDATE_LATER_KEY,
	UPDATE_RESUME_DELAY_MS,
} from './update-notice';

/** A page whose visibility the spec drives, and a clock it moves. */
function setup() {
	const listeners = new Set<() => void>();
	const page: ResumeTarget & { visibilityState: string } = {
		visibilityState: 'hidden',
		addEventListener: (_type, listener) => void listeners.add(listener),
		removeEventListener: (_type, listener) => void listeners.delete(listener),
	};
	let time = 1_000;
	const notice = createUpdateNotice(undefined, undefined, {
		now: () => time,
		target: () => page,
	});
	return {
		notice,
		listeners,
		advance: (ms: number) => {
			time += ms;
		},
		resume: () => {
			page.visibilityState = 'visible';
			for (const listener of [...listeners]) listener();
			page.visibilityState = 'hidden';
		},
	};
}

describe('createUpdateNotice', () => {
	test('nothing to say until a new version waits', () => {
		const { notice } = setup();
		expect(notice.current()).toBeUndefined();
		let reloaded = 0;
		notice.offer(() => {
			reloaded += 1;
		});
		notice.current()?.reload();
		expect(reloaded).toBe(1);
	});

	test('Later hides the version on offer and tells the listeners', () => {
		const { notice } = setup();
		let changes = 0;
		notice.subscribe(() => {
			changes += 1;
		});
		notice.offer(() => {});
		notice.current()?.later();
		expect(notice.current()).toBeUndefined();
		expect(changes).toBe(2);
	});

	test('Later, then a new offer: shown', () => {
		const { notice } = setup();
		notice.offer(() => {});
		notice.current()?.later();
		notice.offer(() => {});
		expect(notice.current()).toBeDefined();
	});

	test('Later, then the same offer again: hidden', () => {
		const { notice } = setup();
		const apply = () => {};
		notice.offer(apply);
		notice.current()?.later();
		notice.offer(apply);
		expect(notice.current()).toBeUndefined();
	});

	test('Later, then a resume after 30 minutes: shown', () => {
		const { notice, advance, resume } = setup();
		notice.offer(() => {});
		notice.current()?.later();
		advance(UPDATE_RESUME_DELAY_MS);
		resume();
		expect(notice.current()).toBeDefined();
	});

	test('Later, then a resume before 30 minutes: hidden', () => {
		const { notice, advance, resume } = setup();
		notice.offer(() => {});
		notice.current()?.later();
		advance(UPDATE_RESUME_DELAY_MS - 1);
		resume();
		expect(notice.current()).toBeUndefined();
	});

	test('stops listening once the notice shows again', () => {
		const { notice, listeners, advance, resume } = setup();
		notice.offer(() => {});
		notice.current()?.later();
		expect(listeners.size).toBe(1);
		advance(UPDATE_RESUME_DELAY_MS);
		resume();
		expect(listeners.size).toBe(0);
	});

	test('without a page (the server), Later still hides it', () => {
		const notice = createUpdateNotice(undefined, undefined, {
			target: () => undefined,
		});
		notice.offer(() => {});
		notice.current()?.later();
		expect(notice.current()).toBeUndefined();
	});

	test('the same notice until it changes, as useSyncExternalStore needs', () => {
		const { notice } = setup();
		notice.offer(() => {});
		expect(notice.current()).toBe(notice.current());
	});
});

describe('deprecated storage exports', () => {
	test('stay exported', () => {
		expect(UPDATE_LATER_KEY).toBe('alxia.update-later');
		expect(typeof sessionStorage === 'undefined').toBe(
			sessionStore() === undefined,
		);
	});
});
