import { describe, expect, it } from 'bun:test';
import { stores } from '../../test/harness';
import { invitationMessage } from './message';

describe.each(stores)('invitationMessage on $name', ({ setup }) => {
	it('carries the token and the inviter, and no operator id', async () => {
		const { operators, owner } = await setup();
		const ada = await owner();
		const made = await operators.invite(ada.account, {
			email: 'bob@example.com',
			role: 'admin',
		});
		expect(invitationMessage(made, 'token', ada.operator)).toEqual({
			invitationId: made.id,
			email: made.email,
			role: 'admin',
			token: 'token',
			expiresAt: made.expiresAt,
			inviter: {
				issuer: ada.account.issuer,
				subject: ada.account.subject,
				email: ada.account.email,
				name: 'ada',
			},
		});
	});
});
