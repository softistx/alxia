/** `@softistx/janus`'s code for a wrong second-factor or step-up code. */
export const INVALID_CODE = 'CODE_INVALID';

/** `@softistx/janus`'s codes for a challenge that is gone: unknown, spent or expired. */
export const CHALLENGE_OVER = [
	'TOKEN_UNKNOWN',
	'TOKEN_SPENT',
	'TOKEN_EXPIRED',
] as const;

/** `@softistx/janus`'s code for a mail the API holds back: a link or a code asked for too often. */
export const MAIL_THROTTLED = 'MAIL_THROTTLED';

/** The code of an API answer for no session, or a dead one. */
export const UNAUTHENTICATED = 'UNAUTHENTICATED';
