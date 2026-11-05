import { describe, expect, test } from 'bun:test';
import type {
	JanusErrorCode,
	SignInResult,
	StepUpByApp,
	StepUpByEmail,
} from '@softistx/janus';
import { CHALLENGE_OVER, INVALID_CODE, MAIL_THROTTLED } from './codes';
import type { SignInStatus, StepUpVia } from './model';
import { STEP_UP_OVER, STEP_UP_REQUIRED } from './step-up-codes';

// The names this subpath speaks are `@softistx/janus`'s. The assertions below are
// checked by `tsc` (the package's `typecheck` runs over the specs): a janus
// that renames a status or a `via` stops compiling here.
type Equal<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
		? true
		: false;
const same = <T extends true>(_: T) => undefined;

same<Equal<SignInStatus, SignInResult<never>['status']>>(true);
same<Equal<StepUpVia, StepUpByEmail<never>['via'] | StepUpByApp<never>['via']>>(
	true,
);

// `MAIL_THROTTLED` came after @softistx/janus 0.17.1 (as @nxgt/janus): a janus
// without it, as the floor of `@alxia/janus`'s peer range once was, is
// let through here, so this one code is checked by the lock's janus alone.
type Code =
	| JanusErrorCode
	| ('MAIL_THROTTLED' extends JanusErrorCode ? never : 'MAIL_THROTTLED');

const codes: readonly Code[] = [
	INVALID_CODE,
	...CHALLENGE_OVER,
	...STEP_UP_OVER,
	STEP_UP_REQUIRED,
	MAIL_THROTTLED,
] as const;

describe('@softistx/janus’s names', () => {
	test('the sign-in statuses and the step-up ways are janus’s', () => {
		const statuses: SignInStatus[] = ['signedIn', 'secondFactor'];
		const ways: StepUpVia[] = ['email', 'secondFactor'];
		expect(statuses).toEqual(['signedIn', 'secondFactor']);
		expect(ways).toEqual(['email', 'secondFactor']);
	});

	test('the default codes are janus’s error codes', () => {
		expect([...new Set(codes)]).toEqual([
			'CODE_INVALID',
			'TOKEN_UNKNOWN',
			'TOKEN_SPENT',
			'TOKEN_EXPIRED',
			'TOKEN_STALE',
			'SECOND_FACTOR_ACTIVE',
			'SECOND_FACTOR_NOT_ENROLLED',
			'STEP_UP_REQUIRED',
			'MAIL_THROTTLED',
		]);
	});
});
