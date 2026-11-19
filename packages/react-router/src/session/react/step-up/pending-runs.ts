import { asksStepUp } from './phase';

export function isThenable(value: unknown): value is PromiseLike<unknown> {
	return (
		typeof value === 'object' &&
		value !== null &&
		typeof (value as { then?: unknown }).then === 'function'
	);
}

/** The one pending run: its request (kept as `last` for the replay hook), its settle and its own promise. */
export function pendingRuns<Request, Outcome>() {
	interface Pending {
		n: number;
		request: Request;
		resolve(o: Outcome | 'cancelled'): void;
		reject(error: unknown): void;
		sent?: PromiseLike<unknown>;
	}
	let pending: Pending | undefined;
	let last: Request | undefined;
	let counter = 0;
	return {
		start(
			request: Request,
			resolve: (o: Outcome | 'cancelled') => void,
			reject: (error: unknown) => void,
		) {
			pending = { n: ++counter, request, resolve, reject };
			last = request;
		},
		current: () => pending?.request,
		/** The pending run's number, to tell it from the one that replaced it. */
		id: () => (pending ? pending.n : 0),
		last: () => last,
		/** Keeps the promise `post` returned for the run `n`, if still pending. */
		sent(n: number, sent: PromiseLike<unknown>) {
			if (pending?.n === n) pending.sent = sent;
		},
		/** Settles the pending run; false when none was pending. */
		settle(outcome: Outcome | 'cancelled') {
			const current = pending;
			pending = undefined;
			current?.resolve(outcome);
			return current !== undefined;
		},
		/** Rejects the pending run with the error of its `post`. */
		reject(error: unknown) {
			const current = pending;
			pending = undefined;
			current?.reject(error);
		},
		/**
		 * Closes the pending run for a new one: it settles with its own
		 * promise's outcome (or error) when `post` returned one, else cancelled.
		 */
		replace() {
			const current = pending;
			pending = undefined;
			if (!current) return;
			const own = current.sent;
			if (!own) return current.resolve('cancelled');
			own.then(
				(value) =>
					current.resolve(
						value === undefined || asksStepUp(value)
							? 'cancelled'
							: (value as Outcome),
					),
				current.reject,
			);
		},
	};
}
