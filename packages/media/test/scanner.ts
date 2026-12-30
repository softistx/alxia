/** A scanner with no server: it answers what the spec says, and records. */
import type { MediaScanner, MediaScanVerdict } from '../src';

export interface FakeScript {
	readonly verdict?: MediaScanVerdict;
	/** The call that rejects, as a scanner that is down or breaks does. */
	readonly fail?: 'open' | 'write' | 'end';
	/** How long each write and the verdict take, in ms. */
	readonly writeMs?: number;
	readonly endMs?: number;
}

export interface FakeSession {
	/** Every byte written, in order. */
	readonly bytes: number[];
	ended: boolean;
	aborted: boolean;
}

export interface FakeScanner extends MediaScanner {
	readonly sessions: FakeSession[];
}

const down = (at: string) => new Error(`fake scanner: down at ${at}`);

export function fakeScanner(
	script: FakeScript = {},
	events: string[] = [],
): FakeScanner {
	const sessions: FakeSession[] = [];
	return {
		sessions,
		async open() {
			if (script.fail === 'open') throw down('open');
			const session: FakeSession = {
				bytes: [],
				ended: false,
				aborted: false,
			};
			sessions.push(session);
			return {
				async write(chunk) {
					if (script.writeMs) await Bun.sleep(script.writeMs);
					if (script.fail === 'write') throw down('write');
					session.bytes.push(...chunk);
				},
				async end() {
					if (script.endMs) await Bun.sleep(script.endMs);
					if (script.fail === 'end') throw down('end');
					session.ended = true;
					events.push('verdict');
					return script.verdict ?? { status: 'clean' };
				},
				abort() {
					session.aborted = true;
				},
			};
		},
	};
}
