import { describe, expect, it } from 'bun:test';
import { OperatorError } from './errors';

describe('OperatorError', () => {
	it('carries its code, status and wait, and says nothing else', () => {
		const error = new OperatorError('INVITE_TOO_SOON', 12);
		expect(error).toMatchObject({
			name: 'OperatorError',
			message: 'INVITE_TOO_SOON',
			code: 'INVITE_TOO_SOON',
			status: 429,
			retryAfter: 12,
		});
		expect(new OperatorError('LAST_OWNER').status).toBe(409);
	});

	it('carries why it forbids, and only then', () => {
		const error = new OperatorError('FORBIDDEN', undefined, 'role');
		expect(error.reason).toBe('role');
		expect(error.message).toBe('FORBIDDEN');
		expect(new OperatorError('LAST_OWNER').reason).toBeUndefined();
	});
});
